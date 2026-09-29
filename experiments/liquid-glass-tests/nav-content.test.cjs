'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path')
const {createCanvas, loadImage} = require('@napi-rs/canvas')
const {buildNavContent} = require('../liquid-glass-miniprogram/lib/nav-content')
async function main() {
  const icons = ['home','machines','cart','profile'], images = {}
  for (const icon of icons) for (const state of ['idle','active']) {
    const name = icon + '-' + state
    images[name] = await loadImage(path.join(__dirname,'../liquid-glass-miniprogram/assets',name+'.png'))
    assert.equal(images[name].width, images[name].height, 'preserve square viewBox')
  }
  const canvas = createCanvas(1,1)
  // English fixture labels avoid dependence on the CI runner's Chinese fonts.
  const tabs = icons.map((icon,i)=>({icon,label:['Home','Products','Cart','Me'][i]}))
  const pixels = buildNavContent(canvas, 343, tabs, 1, images, 3)
  assert.equal(pixels.width, 1029)
  assert.equal(pixels.height, 384)
  assert.equal(pixels.data[3], 0, 'surface padding must remain transparent')
  assert.ok(pixels.data.some((v,i)=>i%4===3 && v>0), 'icons and labels must be present')
  const dir = path.join(__dirname,'artifacts');fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(path.join(dir,'nav-content.png'),canvas.toBuffer('image/png'))
  console.log('PASS navigation texture, official icon aspect ratios and alpha')
}
main().catch(e=>{console.error(e);process.exit(1)})

