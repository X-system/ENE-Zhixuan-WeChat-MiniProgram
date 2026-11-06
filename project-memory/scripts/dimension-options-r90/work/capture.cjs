const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../../../..')),out=path.resolve(process.argv[3]||path.join(__dirname,'frames'));fs.mkdirSync(out,{recursive:true});
(async()=>{
 const r=await require(path.join(root,'project-memory/scripts/ui/cad-harness.cjs'))(),o=r.model.createOptions(),render=r.load('utils/machine-3d.js');
 const scene=o.sceneFactory(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const n of scene.nodes)if(n.sourcePartIds){const v=o.meshes[n.mesh];for(let i=0;i<v.length;i+=6)for(let k=0;k<3;k++){const x=v[i+k]+n.pos[k];lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);}}
 let serial=0,activeTex=0,buffer,blend,depth,writeDepth,uniforms={},calls=[],bg,shaders={},textures={},bindings={};
 const gl={VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,MAX_RENDERBUFFER_SIZE:34024,TEXTURE0:33984,TEXTURE1:33985,BLEND:3042,DEPTH_TEST:2929,
 getShaderParameter:()=>true,getProgramParameter:()=>true,getParameter:()=>4096,getExtension:()=>null,
 createShader:type=>({type}),shaderSource:(s,src)=>shaders[s.type]=src,createProgram:()=>++serial,getAttribLocation:(_,name)=>name,getUniformLocation:(_,name)=>name,
 createBuffer:()=>++serial,bindBuffer:(_,b)=>buffer=b,bufferData:(_,data)=>fs.writeFileSync(path.join(out,'cad-'+buffer+'.bin'),Buffer.from(data.buffer,data.byteOffset,data.byteLength)),
 createTexture:()=>++serial,activeTexture:n=>activeTex=n-33984,bindTexture:(_,n)=>bindings[activeTex]=n,
 texImage2D:(...args)=>textures[bindings[activeTex]]=args.at(-1)?.uri||null,
 clearColor:(...c)=>bg=c,clear:()=>calls=[],enable:n=>{if(n===3042)blend=true;if(n===2929)depth=true},disable:n=>{if(n===3042)blend=false;if(n===2929)depth=false},depthMask:n=>writeDepth=n,
 uniformMatrix4fv:(k,_,v)=>uniforms[k]=[...v],uniform1f:(k,v)=>uniforms[k]=v,uniform1i:(k,v)=>uniforms[k]=v,uniform3fv:(k,v)=>uniforms[k]=[...v],uniform4fv:(k,v)=>uniforms[k]=[...v],
 drawArrays:(_,first,count)=>calls.push({buffer,first,count,blend,depth,writeDepth,uniforms:{...uniforms},bindings:{...bindings}})};
 for(const k of ['compileShader','attachShader','linkProgram','texParameteri','pixelStorei','generateMipmap','texParameterf','viewport','depthFunc','useProgram','enableVertexAttribArray','vertexAttribPointer','blendFuncSeparate','deleteTexture','deleteBuffer','deleteShader','deleteProgram'])gl[k]=()=>{};
 let camera;
 o.sceneFactory=()=>({...scene,info:{...scene.info,view:camera.view,minHeight:camera.minHeight,camera}});
 const uri=p=>'data:image/'+(p.endsWith('jpg')?'jpeg':'png')+';base64,'+fs.readFileSync(path.join(root,p.replace(/^\//,''))).toString('base64');
 const renderer=render.createMachineRenderer({getContext:()=>gl},{...o,width:3200,height:2400,dpr:1,antialias:false,consumeMeshes:false,adaptivePan:true,freeView:true,transparent:true,background:[1,1,1],
 environmentTexture:uri(o.environmentTexture),textureSources:{details:uri('/assets/technical-native/ene-detail-atlas.png'),...Object.fromEntries(Object.entries(o.textureSources).map(([k,v])=>[k,uri(v)]))},
 createImage:()=>({width:1024,height:1024,set src(v){this.uri=v;queueMicrotask(()=>this.onload?.())}})});
 const configs={main:{yaw:.5,pitch:.24,center:[.1,.7,0],view:13.5,minHeight:6.3},side:{yaw:0,pitch:0,center:[.12,.7,0],view:13.5,minHeight:6.3},end:{yaw:Math.PI/2,pitch:0,center:[.1,.7,0],view:6.3,minHeight:5},top:{yaw:0,pitch:1.4,center:[.1,.7,0],view:13.5,minHeight:6.3},platform:{yaw:.62,pitch:.39,center:[.1,.7,0],view:14,minHeight:6.3}};
 const meta={lo,hi,cameras:{}};
 for(const [key,cam]of Object.entries(configs)){
  camera=cam;renderer.draw('review',0,'EA',{});await new Promise(queueMicrotask);renderer.draw('review',0,'EA',{});
  if(key==='top'){const vp=[2/13.5,0,0,0,0,0,-2/59.9,0,0,-2/10.125,0,0,-.2/13.5,0,(24-60.1)/59.9,1];for(const call of calls){call.uniforms.uVP=vp;call.uniforms.uEye=[.1,12,0];}}
  fs.writeFileSync(path.join(out,'cad-'+key+'.json'),JSON.stringify({width:3200,height:2400,bg,shaders,textures,calls}));
  const vp=calls.find(c=>c.uniforms.uVP).uniforms.uVP;
  meta.cameras[key]={camera:cam,vp,hull:Array.from({length:8},(_,i)=>[0,1,2].map(k=>(i&(1<<k)?hi:lo)[k])).map(p=>({...renderer.projectPoint(p),world:p}))};
 }
 fs.writeFileSync(path.join(out,'projection.json'),JSON.stringify(meta,null,2));renderer.dispose();console.log(JSON.stringify({lo,hi,views:Object.keys(configs),renderOrigin:'Exact accepted shared R89 CAD; no geometry or mobile source changes'}));
})().catch(e=>{console.error(e);process.exitCode=1});
