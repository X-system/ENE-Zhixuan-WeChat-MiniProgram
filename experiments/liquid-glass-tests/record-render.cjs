// Record the real production renderer's commands for Mesa replay.
const fs = require('node:fs'), path = require('node:path')
const {createCanvas, loadImage} = require('@napi-rs/canvas')
const {makeFakeGl} = require('./lifecycle.test.cjs')
const {createRenderer} = require('../liquid-glass-miniprogram/lib/renderer')
const {buildNavContent} = require('../liquid-glass-miniprogram/lib/nav-content')
async function main() {
  const gl = makeFakeGl(), textures = {}, attachments = {}, calls = [], bindings = {}
  let unit = 0, fbo = null, viewport, scissor = null, scissoring = false
  const uniforms = {}
  gl.TEXTURE1 = 0x84c1
  gl.activeTexture = n => { unit = n - gl.TEXTURE0 }
  gl.bindTexture = (_, t) => { bindings[unit] = t && t.id }
  gl.texImage2D = (...a) => { textures[bindings[unit]] = {width:a[3],height:a[4],data:a[8] ? Buffer.from(a[8]).toString('base64') : null} }
  gl.bindFramebuffer = (_, v) => { fbo = v && v.id }
  gl.framebufferTexture2D = (_, __, ___, t) => { attachments[fbo] = t.id }
  gl.viewport = (...v) => { viewport = v }
  gl.scissor = (...v) => { scissor = v }
  gl.enable = v => { if(v === gl.SCISSOR_TEST) scissoring = true }
  gl.disable = v => { if(v === gl.SCISSOR_TEST) scissoring = false }
  for(const name of ['uniform1i','uniform1f','uniform2f','uniform4f']) gl[name] = (n,...v) => { uniforms[n] = v.length === 1 ? v[0] : v }
  gl.drawArrays = () => calls.push({fbo,viewport,scissor:scissoring ? scissor : null,uniforms:{...uniforms},bindings:{...bindings}})
  const renderer = createRenderer({getContext:()=>gl},{width:375,height:650,dpr:3})
  const scene = await loadImage(path.join(__dirname,'artifacts/scenes/photo.png'))
  const c=createCanvas(scene.width,scene.height),ctx=c.getContext('2d');ctx.drawImage(scene,0,0)
  const meta=JSON.parse(fs.readFileSync(path.join(__dirname,'artifacts/scenes/photo.json')))
  renderer.setBackdrop({...meta,width:scene.width,height:scene.height,data:new Uint8Array(ctx.getImageData(0,0,scene.width,scene.height).data)})
  const icons=['home','machines','cart','profile'],images={}
  for(const icon of icons) for(const state of ['idle','active']) images[icon+'-'+state]=await loadImage(path.join(__dirname,'../liquid-glass-miniprogram/assets',icon+'-'+state+'.png'))
  renderer.setNavContent(buildNavContent(createCanvas(1,1),343,icons.map((icon,i)=>({icon,label:['Home','Products','Cart','Me'][i]})),1,images,3))
  const frames=[]
  for(const [name,state] of Object.entries({rest:{lift:0,active:1},held:{lift:1,active:1},drag:{lift:1,active:1.5,lensX:187.5,tailLag:40},edge:{lift:1,active:3},leftRest:{lift:0,active:0},rightRest:{lift:0,active:3},squash:{lift:0,active:0,squash:1},plain:{plain:true,lift:0,active:1}})) {
    calls.length=0;renderer.render({navY:528,...state});frames.push({name,calls:structuredClone(calls)})
  }
  for (const lift of [0.00001, .1, .25, .5, .75, .9, .99999]) {
    calls.length=0;renderer.render({navY:528,active:1,lift});frames.push({name:'transition-'+lift,calls:structuredClone(calls)})
  }
  fs.writeFileSync(path.join(__dirname,'artifacts/render-trace.json'),JSON.stringify({textures,attachments,frames}))
  renderer.dispose()
}
main().catch(e=>{console.error(e);process.exit(1)})
