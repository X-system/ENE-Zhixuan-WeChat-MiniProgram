// Replay the production renderer and its production scene through Mesa EGL.
const fs=require('node:fs'),path=require('node:path')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const {createRenderer,VERTEX_SHADER,FRAGMENT_SHADER}=require('../../../utils/liquid-renderer')
const {background}=require('../../../utils/liquid-scene')
async function main(){
 const dir=process.argv[2]||'/tmp/ene-optical-check';fs.mkdirSync(dir,{recursive:true})
 const actions=[],uniforms={},units={},fbos={};let serial=1,unit=0,fbo=null,viewport,scissor=null,scissorOn=false
 const gl={};['VERTEX_SHADER','FRAGMENT_SHADER','COMPILE_STATUS','LINK_STATUS','HIGH_FLOAT','ARRAY_BUFFER','STATIC_DRAW','FLOAT','TEXTURE_2D','TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER','LINEAR','TEXTURE_WRAP_S','TEXTURE_WRAP_T','CLAMP_TO_EDGE','RGBA','UNSIGNED_BYTE','FRAMEBUFFER','COLOR_ATTACHMENT0','FRAMEBUFFER_COMPLETE','BLEND','MAX_TEXTURE_SIZE','TRIANGLES','SCISSOR_TEST'].forEach((k,i)=>gl[k]=i+100)
 gl.TEXTURE0=1000;gl.NO_ERROR=0
 ;['createShader','createProgram','createBuffer','createTexture','createFramebuffer'].forEach(k=>gl[k]=()=>serial++)
 ;['shaderSource','compileShader','attachShader','linkProgram','deleteShader','bindBuffer','bufferData','texParameteri','useProgram','enableVertexAttribArray','vertexAttribPointer','deleteBuffer','deleteProgram','deleteTexture','deleteFramebuffer','clearColor'].forEach(k=>gl[k]=()=>{})
 gl.enable=k=>{if(k===gl.SCISSOR_TEST)scissorOn=true};gl.disable=k=>{if(k===gl.SCISSOR_TEST)scissorOn=false};gl.scissor=(...v)=>scissor=v
 gl.getShaderParameter=gl.getProgramParameter=()=>true;gl.getShaderPrecisionFormat=()=>({precision:23});gl.isContextLost=()=>false;gl.getError=()=>0;gl.getParameter=()=>8192
 gl.getAttribLocation=()=>0;gl.getUniformLocation=(_,name)=>name
 ;['uniform1i','uniform1f','uniform2f','uniform4f'].forEach(k=>gl[k]=(name,...v)=>{uniforms[name]=v.length===1?v[0]:v})
 gl.activeTexture=v=>{unit=v-gl.TEXTURE0};gl.bindTexture=(_,id)=>{units[unit]=id}
 gl.bindFramebuffer=(_,id)=>{fbo=id};gl.framebufferTexture2D=(_,__,___,id)=>{fbos[fbo]=id};gl.checkFramebufferStatus=()=>gl.FRAMEBUFFER_COMPLETE
 gl.texImage2D=(_,__,___,w,h,____,_____,______,data)=>actions.push({kind:'texture',id:units[unit],w,h,data:data?Buffer.from(data).toString('base64'):null})
 gl.viewport=(...v)=>{viewport=v};gl.drawArrays=()=>actions.push({kind:'draw',target:fbo?fbos[fbo]:null,viewport,scissor:scissorOn?scissor:null,units:{...units},uniforms:{...uniforms}})
 gl.readPixels=(x,y,w,h,format,type,data)=>data.fill(255)
 const canvas={getContext:()=>gl,addEventListener(){},removeEventListener(){}}
 const renderer=createRenderer(canvas,{width:1,height:1,dpr:1})
 const photo=await loadImage(path.resolve(__dirname,'../../../assets/images/company-ea-overview.jpg'))
 const controls={nav:[345,75,38,4],button:[180,52,26,0],card:[345,150,22,0],sheet:[345,360,28,0]}
 for(const scene of ['ice','grid','photo'])for(const [kind,[cw,ch,radius,count]] of Object.entries(controls)){
  const w=cw+40,h=ch+40,dpr=3,c=createCanvas(w*dpr,h*dpr),ctx=c.getContext('2d');ctx.scale(dpr,dpr)
  if(scene==='photo')ctx.drawImage(photo,0,0,w,h)
  else if(scene==='ice'){ctx.translate(0,-350);background(ctx,375,812)}
  else{ctx.fillStyle='#e0edf9';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#387fab';ctx.lineWidth=1;for(let x=0;x<w;x+=12){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let y=0;y<h;y+=12){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}}
  renderer.resize(w,h,dpr)
  renderer.setBackdrop({width:c.width,height:c.height,logicalWidth:w,logicalHeight:h,data:new Uint8Array(ctx.getImageData(0,0,c.width,c.height).data)})
  const modes=kind==='nav'?['0','1','2','3','moving','pressed','plain']:['0','plain']
  for(const mode of modes){
   const state={padding:20,radius,count,active:mode==='moving'?1.5:mode==='pressed'?0:Number(mode)||0,press:mode==='pressed'?1:0,refraction:1.15,blur:kind==='sheet'?2.1:1,tint:.14,plain:mode==='plain'}
   if(!renderer.render(state))throw Error('render unavailable')
   const mask=renderer.readSurface(20,radius)
   if(mask.width!==cw*dpr||mask.height!==ch*dpr||mask.data[3]!==0||mask.data[(Math.floor(mask.height/2)*mask.width+Math.floor(mask.width/2))*4+3]!==255)throw Error('surface crop/alpha mismatch')
   actions.push({kind:'capture',name:[scene,kind,mode].join('-'),w:w*dpr,h:h*dpr})
  }
 }
 renderer.dispose()
 fs.writeFileSync(path.join(dir,'gl-calls.json'),JSON.stringify({vertex:VERTEX_SHADER,fragment:FRAGMENT_SHADER,actions}))
 console.log('Production renderer: 3 scenes, 4 controls, native DPR 3; crop and alpha passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
