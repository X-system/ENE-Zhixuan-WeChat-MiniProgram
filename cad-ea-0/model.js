const {unzlibSync}=require('./inflate');
const shaders=require('./cad-shader');
const camera={yaw:-.5472522561051277,pitch:-.025008629396140545,distance:19.0192929767447,center:[-.826668554361139,1.740241863375821,0],focal:1763.140418905666};
let pending;
function base64(s){const lookup=new Uint8Array(128),chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';for(let i=0;i<64;i++)lookup[chars.charCodeAt(i)]=i;const out=new Uint8Array(s.length*3/4-(s.endsWith('==')?2:s.endsWith('=')?1:0));let o=0;for(let i=0;i<s.length;i+=4){const n=(lookup[s.charCodeAt(i)]<<18)|(lookup[s.charCodeAt(i+1)]<<12)|(lookup[s.charCodeAt(i+2)]<<6)|lookup[s.charCodeAt(i+3)];out[o++]=n>>16;if(o<out.length)out[o++]=n>>8;if(o<out.length)out[o++]=n}return out}
function decode(data){if(String.fromCharCode(...data.subarray(0,4))!=='ENE3')throw Error('Invalid CAD data');const view=new DataView(data.buffer,data.byteOffset,data.byteLength),len=view.getUint32(4,true);let text='';for(let p=8;p<8+len;p+=4096)text+=String.fromCharCode(...data.subarray(p,Math.min(p+4096,8+len)));const header=JSON.parse(text),start=8+len;
 if(header.version!==1||header.vertexStride!==11||header.primitiveCount!==1130)throw Error('Unsupported CAD data');
 function createOptions(){const meshes={},nodes=[];for(const b of header.batches){const values=new Float32Array(b.vertices*6),offset=start+b.offset;
  for(let i=0;i<b.vertices;i++){const p=offset+i*11,j=i*6;for(let k=0;k<3;k++)values[j+k]=b.min[k]+view.getUint16(p+k*2,true)/65535*b.span[k];let x=view.getInt16(p+6,true)/32767,y=view.getInt16(p+8,true)/32767,z=1-Math.abs(x)-Math.abs(y);if(z<0){const old=x;x=(1-Math.abs(y))*(x>=0?1:-1);y=(1-Math.abs(old))*(y>=0?1:-1)}const scale=view.getUint8(p+10)/255/Math.hypot(x,y,z);values[j+3]=x*scale;values[j+4]=y*scale;values[j+5]=z*scale}
  const vertices=new Float32Array(b.triangles*18);let index=0;for(let i=0;i<b.triangles*3;i++){const zz=view.getUint32(offset+b.vertexBytes+i*4,true);index+=(zz>>>1)^-(zz&1);if(index<0||index>=b.vertices)throw Error('CAD index outside vertex range');const j=index*6,k=i*6;for(let n=0;n<6;n++)vertices[k+n]=values[j+n]}
  const key='cad-'+b.key;meshes[key]=vertices;const node={mesh:key,pos:[0,0,0],scale:[1,1,1],rot:[0,0,0],color:b.color,material:b.material,roughness:b.roughness,opacity:b.opacity,texture:b.texture,unlit:b.unlit};
  if(b.key==='hmi'){const xmin=-(2.0264968872070312-2.41271966991411)*2,ymin=(.9595000147819519+.08)*2-1.2,us=(352/1024)/(.2599937915802002*2),vs=(704/1024)/(.4699999690055847*2);node.uv=[-(xmin+.5)*us,1-704/1024-(ymin+.5)*vs,us,vs]}
  if(b.key==='logo'){const xmin=-(4.920000076293945-2.41271966991411)*2,ymin=(1.362106204032898+.08)*2-1.2,us=1/(.4000000953674316*2),vs=1/(.1828913688659668*2);node.uv=[-(xmin+.5)*us,-(ymin+.5)*vs,us,vs]}
  nodes.push(node);
 }
 const x=-(4.65-2.41271966991411)*2,z=(.45-.0675)*2;for(const [y,length,r,color] of [[1.69,.09,.022,[.73,.75,.78]],[1.775,.04,.029,[.04,.72,.18]],[1.819,.04,.029,[1,.64,.015]],[1.863,.04,.029,[.88,.025,.015]]])nodes.push({mesh:'cylinder',pos:[x,(y+.08)*2-1.2,z],scale:[length*2,r*2,r*2],rot:[0,0,Math.PI/2],color,material:'paint',roughness:.25,emission:y>1.7?.05:0});
 const at=(x,y,z)=>[-(z-2.41271966991411)*2,(y+.08)*2-1.2,(x-.0675)*2];
 nodes.push({mesh:'box',pos:at(.562,.40,.22),scale:[.14,.15,.012],rot:[0,0,0],color:[1,.78,.015],material:'paint',roughness:.35});
 nodes.push({mesh:'cylinder',pos:at(.575,.40,.22),scale:[.045,.05,.05],rot:[0,-Math.PI/2,0],color:[.88,.015,.01],material:'paint',roughness:.3});
 nodes.push({mesh:'box',pos:at(.590,.40,.22),scale:[.025,.09,.02],rot:[0,0,-.5],color:[.14,.025,.025],material:'paint'});
 for(const z of [1.82,1.04])nodes.push({mesh:'panel',pos:at(.562,.59,z),scale:[.22,.105,1],rot:[0,0,0],color:[1,1,1],texture:'details',uv:[.5,1-476/1024,320/1024,156/1024],unlit:1,decal:true});
 const scene={nodes,pins:[],phase:0,progress:0,info:{title:'ENE CAD整机',view:12,parts:[],phases:['整机结构']}};
 return {meshes,consumeMeshes:true,sceneFactory:()=>scene,photoCamera:camera,stageProjection(width,height,series,zoom=1){const f=camera.focal*Math.max(width/900,height/1200)*zoom,near=8,far=40;return new Float32Array([2*f/width,0,0,0,0,2*f/height,0,0,0,0,-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0])},cadStats:{partCount:header.partCount,primitiveCount:header.primitiveCount,triangles:header.batches.reduce((s,b)=>s+b.triangles,0),sourceStepSHA256:header.sourceStepSHA256},vertexSource:shaders.vert,fragmentSource:shaders.frag};
 }
 return {createOptions,header};
}
function load(){if(!pending)pending=Promise.all([Promise.resolve(require('./data.js')),require.async('../cad-ea-1/data.js'),require.async('../cad-ea-2/data.js'),require.async('../cad-ea-3/data.js'),require.async('../cad-ea-4/data.js'),require.async('../cad-ea-5/data.js'),require.async('../cad-ea-6/data.js')]).then(parts=>decode(unzlibSync(base64(parts.join(''))))).catch(e=>{pending=null;throw e});return pending}
module.exports={load};
