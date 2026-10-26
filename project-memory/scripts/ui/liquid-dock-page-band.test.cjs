const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {paintPageBand, visibleRect, BAND_HEIGHT} = require('../../../components/liquid-dock/page-band')

const calls = []
const ctx = {
  fillStyle: '', font: '', textAlign: '', textBaseline: '',
  scale(x,y) {calls.push(['scale',x,y])},
  fillRect(x,y,w,h) {calls.push(['surface',this.fillStyle,x,y,w,h])},
  clearRect() {calls.push(['clear'])},
  beginPath() {}, rect() {}, clip() {}, save() {}, restore() {},
  drawImage(image,x,y,w,h) {calls.push(['image',image.id,x,y,w,h])},
  fillText(value,x,y,maxWidth) {calls.push(['text',value,this.fillStyle,x,y,maxWidth])},
  getImageData(x,y,w,h) {calls.push(['snapshot']);return {data:new Uint8ClampedArray(w*h*4)}}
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
assert.equal(source.textMask.data.byteLength,750*256*4)
assert.notEqual(source.data.buffer,source.textMask.data.buffer,'page text cannot mutate the main backdrop')
assert(calls.findIndex(x=>x[0]==='snapshot')<calls.findIndex(x=>x[0]==='text'),'main backdrop is frozen before approximate glyphs')
assert(calls.findIndex(x=>x[0]==='clear')<calls.findIndex(x=>x[0]==='text'),'text is drawn into a transparent mask only')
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
assert(!shader.includes('glassInk'),'an already composited icon must not be stamped a second time')
assert(!shader.includes('towardCenter'),'the lifted lens must not enlarge a second glyph silhouette')
assert.match(host,/tab === 0 \? '\.pane-active \.series-page-current \.glass-refract-source' : '\.pane-active \.glass-refract-source'/,'only the active series and host pane are sampled')
assert.match(host,/selectAll\(selector\)/,'the current-pane selector reaches native measurement')
assert.match(host,/setPageBand\(items,/,'measured scene reaches the dock')
assert.match(markup,/class="r6-section-title glass-refract-source" data-glass-text=/)
assert.match(markup,/class="glass-refract-source" data-glass-image="{{scene.image}}"/)
assert.match(markup,/class="r6-hero-image glass-refract-source" data-glass-image="{{scene.hero}}" data-glass-mode="aspectFill"[^>]*src="{{scene.hero}}"/,'the same measured EA/MA scene is sampled as the visible image')
const {series}=require('../../../utils/showroom')
assert.equal(series.find(item=>item.id==='EA').hero,'/assets/r6/hero-ea-native.jpg')
assert.equal(series.find(item=>item.id==='MA').hero,'/assets/r6/hero-ma-native.jpg')
console.log('PASS dock page band: measured viewport layers, image/text alignment, live scene and contrast-gated chromatic lens')
