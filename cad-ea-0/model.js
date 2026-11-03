const {unzlibSync}=require('./inflate');
const shaders=require('./decal-uv').shader(require('./cad-shader'));
const appearance=require('./appearance');
const assembly=require('./assembly');
const camera={yaw:-.5472522561051277,pitch:-.025008629396140545,distance:19.0192929767447,center:[-.826668554361139,1.740241863375821,0],focal:1763.140418905666};
let pending;
function decode(data){
 if(String.fromCharCode(...data.subarray(0,4))!=='ENE3')throw Error('Invalid CAD data');let view=new DataView(data.buffer,data.byteOffset,data.byteLength);const len=view.getUint32(4,true);let text='';for(let p=8;p<8+len;p+=4096)text+=String.fromCharCode(...data.subarray(p,Math.min(p+4096,8+len)));const header=JSON.parse(text),start=8+len;
 if(header.version!==2||header.vertexStride!==11||header.primitiveCount!==1130)throw Error('Unsupported CAD data');const streams={};
 for(const b of header.batches){const offset=start+b.offset,v=new Uint8Array(b.vertexBytes);for(let c=0;c<11;c++)for(let i=0;i<b.vertices;i++)v[i*11+c]=data[offset+c*b.vertices+i];const dv=new DataView(v.buffer);for(const c of [0,2,4,6,8]){let acc=0;for(let i=0;i<b.vertices;i++){const p=i*11+c;acc=(acc+dv.getUint16(p,true))&65535;dv.setUint16(p,acc,true)}}const indices=new Uint32Array(b.triangles*3);let index=0;for(let i=0;i<indices.length;i++){let zz=0;for(let c=0;c<4;c++)zz|=data[offset+b.vertexBytes+c*indices.length+i]<<(c*8);index+=(zz>>>1)^-(zz&1);if(index<0||index>=b.vertices)throw Error('CAD index outside vertex range');indices[i]=index}streams[b.key]={vertices:v,view:dv,indices,b};}
 data=null;view=null;
 function build(groups){groups=assembly.groups(groups);const meshes={},nodes=[];
  const selectedIds=groups.every(g=>g.ids)?new Set(groups.flatMap(g=>g.ids)):null;
  for(const b of header.batches){const selectedParts=header.primitives.filter(p=>!selectedIds||selectedIds.has(p.id)),triangleCount=selectedParts.reduce((sum,p)=>sum+p.chunks.filter(c=>c[0]===b.key).reduce((n,c)=>n+c[2],0),0);if(!triangleCount)continue;const stream=streams[b.key],v=stream.view,sparse=triangleCount<b.triangles*.10,values=sparse?null:new Float32Array(b.vertices*6);for(let i=0;values&&i<b.vertices;i++){const p=i*11,j=i*6;for(let k=0;k<3;k++)values[j+k]=b.min[k]+v.getUint16(p+k*2,true)/65535*b.span[k];let x=v.getInt16(p+6,true)/32767,y=v.getInt16(p+8,true)/32767,z=1-Math.abs(x)-Math.abs(y);if(z<0){const old=x;x=(1-Math.abs(y))*(x>=0?1:-1);y=(1-Math.abs(old))*(y>=0?1:-1)}const scale=v.getUint8(p+10)/255/Math.hypot(x,y,z);values[j+3]=x*scale;values[j+4]=y*scale;values[j+5]=z*scale}
   for(const group of groups){const selected=group.ids&&new Set(group.ids),ranges=[],partIds=[];for(const part of header.primitives){if(selected&&!selected.has(part.id))continue;for(const c of part.chunks)if(c[0]===b.key&&c[2]){ranges.push([c[1]*3,c[2]*3]);partIds.push(part.id)}}const count=ranges.reduce((s,r)=>s+r[1],0);if(!count)continue;const vertices=new Float32Array(count*6),pivot=group.pivot||[0,0,0];let out=0;for(const [first,n]of ranges)for(let i=first;i<first+n;i++){const index=stream.indices[i],j=index*6;if(values){for(let k=0;k<6;k++)vertices[out++]=values[j+k]-(k<3?pivot[k]:0)}else{const p=index*11;for(let k=0;k<3;k++)vertices[out++]=Math.fround(b.min[k]+v.getUint16(p+k*2,true)/65535*b.span[k])-pivot[k];let x=v.getInt16(p+6,true)/32767,y=v.getInt16(p+8,true)/32767,z=1-Math.abs(x)-Math.abs(y);if(z<0){const old=x;x=(1-Math.abs(y))*(x>=0?1:-1);y=(1-Math.abs(old))*(y>=0?1:-1)}const scale=v.getUint8(p+10)/255/Math.hypot(x,y,z);vertices[out++]=x*scale;vertices[out++]=y*scale;vertices[out++]=z*scale}}const key='cad-'+group.key+'-'+b.key;meshes[key]=vertices;const node={mesh:key,tag:group.tag||group.key,finish:group.finish,sourcePartIds:partIds,pistonExtension:group.pistonExtension,pos:pivot.map((v,i)=>v+(group.assemblyOffset?group.assemblyOffset[i]:0)),scale:[1,1,1],rot:[0,0,0],color:b.color.slice(),material:b.material,roughness:b.roughness,opacity:b.opacity,texture:b.texture,unlit:b.unlit};
    if(b.key==='hmi'){const xmin=-(2.0264968872070312-2.41271966991411)*2,ymin=(.9595000147819519+.08)*2-1.2,us=(352/1024)/(.2599937915802002*2),vs=(704/1024)/(.4699999690055847*2);node.uv=[-(xmin+.5)*us,1-704/1024-(ymin+.5)*vs,us,vs]}
    if(b.key==='logo'){const xmin=-(4.920000076293945-2.41271966991411)*2,ymin=(1.362106204032898+.08)*2-1.2,us=1/(.4000000953674316*2),vs=1/(.1828913688659668*2);node.uv=[-(xmin+.5)*us,-(ymin+.5)*vs,us,vs]}
    if(b.key==='hmi')node.detailWarp=1;
    appearance.finishMaterial(node);assembly.finishMesh(node,vertices);appearance.finishMesh(node,vertices);nodes.push(node);
   }
  }
  return {meshes,nodes};
 }
 function createOptions(){const {meshes,nodes}=build(appearance.groups(header)),extra=appearance.additions();Object.assign(meshes,extra.meshes);nodes.push(...extra.nodes);const photoShaders=appearance.shader(shaders);
 const scene={nodes,pins:[],phase:0,progress:0,info:{title:'ENE CAD整机',view:12,parts:[],phases:['整机结构']}};
 return {environmentTexture:"/cad-ea-0/studio-env.jpg",textureSources:{logo:"/cad-ea-0/ene-mark.png",finish:"/cad-ea-0/ene-cad-finish.png"},meshes,consumeMeshes:true,sceneFactory:()=>scene,photoCamera:camera,stageProjection(width,height,series,zoom=1){const f=camera.focal*Math.max(width/900,height/1200)*zoom,near=8,far=40;return new Float32Array([2*f/width,0,0,0,0,2*f/height,0,0,0,0,-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0])},cadStats:{partCount:header.partCount,primitiveCount:header.primitiveCount,triangles:header.batches.reduce((s,b)=>s+b.triangles,0),sourceStepSHA256:header.sourceStepSHA256},vertexSource:photoShaders.vert,fragmentSource:photoShaders.frag};
 }
 return {createOptions,header,build,createTechnicalOptions:(kind,series,context)=>require("./technical").createTechnicalOptions({build,header,shaders},kind,series,context)};
}
function load(onProgress=()=>{}){if(!pending)pending=require('./native-data').read(onProgress).then(data=>new Promise(resolve=>setTimeout(()=>{onProgress({stage:'decode',progress:90});resolve(data)},0))).then(data=>decode(unzlibSync(data))).then(model=>{onProgress({stage:'mesh',progress:100});return model}).catch(e=>{pending=null;throw e});return pending}
module.exports={load};
