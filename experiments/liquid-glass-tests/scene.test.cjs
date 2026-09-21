'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

if (!process.env.NODE_PATH && process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES) {
  process.env.NODE_PATH = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES
  require('node:module').Module._initPaths()
}

const { createCanvas, loadImage } = require('@napi-rs/canvas')
const { buildScene, SCENE_HEIGHT } = require('../liquid-glass-miniprogram/lib/scene.js')

const root = path.resolve(__dirname, '../..')
const photoPath = path.join(root, 'experiments/liquid-glass-miniprogram/assets/factory.jpg')
const outputDir = path.join(__dirname, 'artifacts', 'scenes')

async function main() {
  fs.mkdirSync(outputDir, { recursive: true })
  const image = await loadImage(photoPath)
  const modes = ['photo', 'grid', 'ice']
  for (const mode of modes) {
    const canvas = createCanvas(1, 1)
    const scene = buildScene(canvas, 375, image, mode)
    assert.equal(scene.logicalWidth, 375)
    assert.equal(scene.logicalHeight, SCENE_HEIGHT)
    assert.equal(scene.data.length, scene.width * scene.height * 4)
    assert.ok(scene.width >= 375 && scene.height >= SCENE_HEIGHT)
    for (let index = 3; index < scene.data.length; index += 4) {
      assert.equal(scene.data[index], 255, `${mode}: scene alpha must be fully opaque`)
    }
    fs.writeFileSync(path.join(outputDir, `${mode}.png`), canvas.toBuffer('image/png'))
    fs.writeFileSync(path.join(outputDir, `${mode}.json`), JSON.stringify({
      width: scene.width,
      height: scene.height,
      logicalWidth: scene.logicalWidth,
      logicalHeight: scene.logicalHeight
    }, null, 2) + '\n')
  }
  console.log(`PASS actual buildScene fixtures: ${outputDir}`)
}

main().catch(error => {
  console.error(error && error.stack ? error.stack : error)
  process.exitCode = 1
})
