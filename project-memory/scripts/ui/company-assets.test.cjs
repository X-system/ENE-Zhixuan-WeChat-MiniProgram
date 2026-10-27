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

// The rebuilt showroom resolves imagery through its data module; no hardcoded
// white-background photo or retired homepage markup is required.
const { series, parts, modelsFor, applications } = require(path.join(root, 'utils/showroom'))
assert.deepStrictEqual(series.map(item => item.id), ['EA', 'MA', 'FE', 'INDUSTRY'])
for (const id of ['EA', 'MA']) {
  const models = modelsFor(id)
  assert.strictEqual(models.length, machines.filter(machine => machine.series === id).length)
  for (const model of models) {
    const original = machines.find(machine => machine.id === model.id)
    assert.strictEqual(model.image, original.image)
    assert.strictEqual(model.screwRange, original.screws[0][0] + '–' + original.screws.at(-1)[0])
    assert.ok(!/undefined|NaN/.test(model.screwRange + model.forceValue))
    assert.deepStrictEqual(model.specs, original.specs)
  }
}
assert.strictEqual(modelsFor('FE').length, 0, 'do not invent an electric catalog')
assert.strictEqual(modelsFor('invalid').length, 0)
for (const item of [...series, ...parts, ...applications]) {
  for (const key of ['hero', 'image', 'feature']) {
    if (!item[key]) continue
    assert.ok(item[key].startsWith('/assets/'), 'runtime assets should remain local until the HTTPS pipeline is ready')
    assert.ok(fs.existsSync(path.join(root, item[key].slice(1))), 'missing showroom image: ' + item[key])
  }
}
const configureJs = fs.readFileSync(path.join(root, 'pages/configure/index.js'), 'utf8')
assert.match(configureJs, /gallery:m\.gallery\|\|/)
console.log('company/showroom assets: all 16 original machine identities/specs, mapped series/parts and honest empty electric catalog verified')
