import fs from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
import {Matrix3,Matrix4,Vector3} from 'three';
await MeshoptDecoder.ready;await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]),parts=[];const fd=fs.openSync('r75-cad/parts.bin','w');let offset=0,sourceTriangles=0,mobileTriangles=0;
function save(a){const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),r={offset,bytes:b.length};fs.writeSync(fd,b);offset+=b.length;return r}
for(const node of doc.getRoot().listNodes()){
 const mesh=node.getMesh();if(!mesh)continue;let anc=[],p=node;while(p){anc.unshift(p.getName());p=p.getParentNode()}
 const matrix=new Matrix4().fromArray(node.getWorldMatrix()),normalMatrix=new Matrix3().getNormalMatrix(matrix);let primitive=0;
 for(const prim of mesh.listPrimitives()){
  const a=prim.getAttribute('POSITION'),na=prim.getAttribute('NORMAL'),n=a.getCount(),pos=new Float32Array(n*3),norm=new Float32Array(n*3),v=new Vector3(),el=[];
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let j=0;j<n;j++){a.getElement(j,el);v.fromArray(el).applyMatrix4(matrix);pos.set(v.toArray(),j*3);for(let k=0;k<3;k++){min[k]=Math.min(min[k],pos[j*3+k]);max[k]=Math.max(max[k],pos[j*3+k])}na.getElement(j,el);v.fromArray(el).applyNormalMatrix(normalMatrix);norm.set(v.toArray(),j*3)}
  const original=new Uint32Array(prim.getIndices().getArray());let map=new Map(),remap=new Uint32Array(n),weld=[];
  for(let j=0;j<n;j++){const key=pos[j*3]+','+pos[j*3+1]+','+pos[j*3+2];let id=map.get(key);if(id===undefined){id=weld.length/3;map.set(key,id);weld.push(pos[j*3],pos[j*3+1],pos[j*3+2])}remap[j]=id}
  const wp=new Float32Array(weld),wi=original.map(i=>remap[i]),text=node.getName(),exterior=/(固定门|封板|箱|玻璃|料斗|钣金|外罩|电脑|商标|铭牌|面板)/.test(text),error=exterior?.00012:.0006;
  const [lod,actualError]=MeshoptSimplifier.simplify(wi,wp,3,Math.max(3,Math.floor(wi.length*.02/3)*3),error,['ErrorAbsolute']);
  const sourceMesh=parts.length;parts.push({sourceMesh,name:node.getName(),ancestors:anc,primitive:primitive++,bounds:{min,max},exterior,targetErrorMm:error*1000,actualErrorMm:actualError*1000,pos:save(pos),norm:save(norm),indices:save(original),weld:save(wp),lod:save(lod)});
  sourceTriangles+=original.length/3;mobileTriangles+=lod.length/3;
 }
 if(parts.length%100===0)console.log(parts.length,mobileTriangles);
}
fs.closeSync(fd);fs.writeFileSync('r75-cad/parts.json',JSON.stringify(parts));console.log(JSON.stringify({parts:parts.length,sourceTriangles,mobileTriangles,bytes:offset}));
