const assert = require('assert')
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../../..')
const { machines, productAssets } = require(path.join(root, 'utils/data'))

assert.strictEqual(machines.length, 16, 'machine catalog size changed')

for (const series of ['EA', 'MA']) {
  const gallery = Object.values(productAssets[series])
  assert.strictEqual(gallery.length, 4, `${series} gallery must have four views`)
  assert.strictEqual(new Set(gallery).size, 4, `${series} gallery contains duplicate views`)
  for (const publicPath of gallery) {
    assert.ok(publicPath.startsWith(`/assets/images/company-${series.toLowerCase()}-`), `${series} gallery crossed series: ${publicPath}`)
    const file = path.join(root, publicPath.slice(1))
    assert.ok(fs.existsSync(file), `missing runtime image: ${publicPath}`)
    assert.ok(fs.statSync(file).size <= 250 * 1024, `runtime image too large: ${publicPath}`)
  }
}

for (const machine of machines) {
  assert.ok(['EA', 'MA'].includes(machine.series), `unknown series: ${machine.id}`)
  assert.strictEqual(machine.image, productAssets[machine.series].overview, `${machine.id} overview mismatch`)
  assert.deepStrictEqual(machine.gallery, Object.values(productAssets[machine.series]), `${machine.id} gallery mismatch`)
}

const homeJs = fs.readFileSync(path.join(root, 'pages/home/index.js'), 'utf8')
const homeWxml = fs.readFileSync(path.join(root, 'pages/home/index.wxml'), 'utf8')
const configureJs = fs.readFileSync(path.join(root, 'pages/configure/index.js'), 'utf8')
assert.match(homeJs, /company-ea-overview\.jpg/)
assert.match(homeJs, /company-ma-overview\.jpg/)
assert.match(homeWxml, /company-ea-overview\.jpg/)
assert.match(homeWxml, /company-ma-overview\.jpg/)
assert.match(configureJs, /gallery:m\.gallery\|\|/)

console.log('company assets: 16 machines, 2 series and 8 runtime images verified')

