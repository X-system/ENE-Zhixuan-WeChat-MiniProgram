const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {paintPageBand, visibleRect, BAND_HEIGHT} = require('../../../components/liquid-dock/page-band')

const calls = []
const ctx = {
  fillStyle: '', font: '', textAlign: '', textBaseline: '',
  scale(x,y) {calls.push(['scale',x,y])},
  fillRect(x,y,w,h) {calls.push(['surface',this.fillStyle,x,y,w,h])},
  beginPath() {}, rect() {}, clip() {}, save() {}, restore() {},
  drawImage(image,x,y,w,h) {calls.push(['image',image.id,x,y,w,h])},
  fillText(value,x,y,maxWidth) {calls.push(['text',value,this.fillStyle,x,y,maxWidth])},
  getImageData(x,y,w,h) {return {data:new Uint8ClampedArray(w*h*4)}}
}
const canvas = {getContext:()=>ctx}
const image = {id:'machine',width:240,height:120}
const source = paintPageBand(canvas,375,2,600,'#f1f2f2',[
  {left:0,top:600,width:375,height:128,surface:'#ffffff'},
  {left:10,top:625,width:180,height:80,surface:'#f4f5f3'},
  {left:20,top:630,width:100,height:60,image:'/machine.png',mode:'aspectFit'},
  {left:22,top:642,width:110,height:25,text:'ENE',color:'#142a27',fontSize:'22px',fontWeight:'650'},
  {left:30,top:850,width:50,height:30,text:'not visible'}
],src=>src==='/machine.png'?image:null)
assert.deepEqual([source.width,source.height,source.logicalWidth,source.logicalHeight],[750,256,375,128])
assert.equal(source.data.byteLength,750*256*4)
assert.equal(BAND_HEIGHT,128)
assert.equal(visibleRect({left:20,top:605,width:50,height:30},600,375).y,5)
assert.equal(visibleRect({left:20,top:850,width:50,height:30},600,375),null)
assert.deepEqual(calls.filter(row=>row[0]==='surface').map(row=>row.slice(1)),[
  ['#f1f2f2',0,0,375,128],['#ffffff',0,0,375,128],['#f4f5f3',10,25,180,80]
])
assert.equal(calls.filter(row=>row[0]==='image').length,1)
assert.deepEqual(calls.filter(row=>row[0]==='text').map(row=>row.slice(1,3)),[['ENE','#142a27']])

const root=path.resolve(__dirname,'../../..')
const shader=fs.readFileSync(path.join(root,'components/liquid-dock/renderer.js'),'utf8')
const host=fs.readFileSync(path.join(root,'pages/home/index.js'),'utf8')
const markup=fs.readFileSync(path.join(root,'pages/home/index.wxml'),'utf8')
assert.match(shader,/vec3 clearSample = texture2D\(u_input, refractedUv\)\.rgb/,'raised lens samples nav ink and page scene')
assert.match(shader,/sceneContrast = smoothstep\([^;]+length\(outward - inward\)\)/,'dispersion depends on actual contrast')
assert.match(shader,/vec3\(outward\.r, clearSample\.g, inward\.b\)/,'red and blue are optically separated')
assert.match(host,/selectAll\('\.pane-active \.glass-refract-source'\)/,'only active host pane is sampled')
assert.match(host,/setPageBand\(items,tab===0\?'#f1f2f2':'#ffffff'\)/,'measured scene reaches the dock')
assert.match(markup,/class="section-title glass-refract-source" data-glass-text="核心结构"/)
assert.match(markup,/class="model-visual glass-refract-source" data-glass-image="{{currentSeries.image}}"/)
assert.match(markup,/class="campaign-photo glass-refract-source" data-glass-image="{{currentSeries.hero}}"/)
console.log('PASS dock page band: measured viewport layers, image/text alignment, live scene and contrast-gated chromatic lens')
