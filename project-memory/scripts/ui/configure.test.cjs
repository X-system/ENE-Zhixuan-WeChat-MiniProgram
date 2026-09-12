const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const path = require('path');
const root = path.resolve(__dirname, '../../..');
const source = fs.readFileSync(path.join(root, 'pages/configure/index.js'), 'utf8');
const { machines, industries } = require(path.join(root, 'utils/data.js'));

function setup({ draft, cart = [], machine = machines[1], query = {} } = {}) {
  let definition, time = 0, id = 0;
  const jobs = new Map(), events = [];
  const storage = { 'ene-cart': JSON.parse(JSON.stringify(cart)) };
  if (draft) storage['ene-config-draft'] = JSON.parse(JSON.stringify(draft));
  const app = { globalData: { selectedMachine: machine, layout: {} } };
  const layout = { headerTop: 58, contentTop: 114, headerHeight: 32 };
  const wx = {
    getStorageSync: key => storage[key],
    setStorageSync: (key, value) => { storage[key] = JSON.parse(JSON.stringify(value)); },
    removeStorageSync: key => { delete storage[key]; },
    pageScrollTo: options => { events.push(['scroll', options.scrollTop, options.duration]); options.complete && options.complete(); },
    navigateBack: () => events.push(['back']),
    reLaunch: () => events.push(['home']),
    showToast: options => events.push(['toast', options.title])
  };
  vm.runInNewContext(source, {
    Page: value => { definition = value; }, wx, getApp: () => app,
    require: name => name.endsWith('/data') ? require(path.join(root, 'utils/data.js')) : name.endsWith('/layout') ? { getLayout: () => layout } : { tap() {}, success() {} },
    setTimeout: (fn, delay) => { jobs.set(++id, { time: time + delay, fn }); return id; },
    clearTimeout: key => jobs.delete(key)
  });
  const page = { ...definition, data: JSON.parse(JSON.stringify(definition.data)), setData(value) { Object.assign(this.data, value); } };
  page.onLoad(query);
  function advance(ms) {
    const until = time + ms;
    for (;;) {
      const next = [...jobs].filter(([, job]) => job.time <= until).sort((a, b) => a[1].time - b[1].time)[0];
      if (!next) break;
      time = next[1].time; jobs.delete(next[0]); next[1].fn();
    }
    time = until;
  }
  return { page, storage, advance, events, jobs, app };
}

let passed = 0;
function check(name, body) { body(); passed++; console.log('PASS', name); }

check('all sixteen machines expose eleven specification cards', () => {
  assert.equal(machines.length, 16);
  for (const machine of machines) {
    const { page } = setup({ machine });
    assert.equal(page.data.machine.specs.length, 11);
    assert.equal(page.data.screws.length, page.data.shots.length);
  }
});
check('draft restores summary labels/count and recomputes industry candidates', () => {
  const machine = machines[1], index = 2;
  const selected = { [industries[index][2][0]]: true, [industries[index][2][1]]: true };
  const { page } = setup({ machine, draft: { machineId: machine.id, step: 3, screwIndex: 1, industryIndex: index, selected, materials: [{ code: 'STALE' }], other: '测试' } });
  assert.equal(page.data.step, 3);
  assert.equal(page.data.selectedCount, 2);
  assert.equal(page.data.selectedLabels, Object.keys(selected).join('、'));
  assert.equal(page.data.previousIndustryIndex, index);
  assert.deepEqual(page.data.materials.map(x => x.code), industries[index][2]);
});
check('cart confirmation stays cleared after hide and unload; double add is ignored', () => {
  const { page, storage } = setup();
  page.setData({ step: 3, selected: { ABS: true }, other: '' });
  page.saveDraft();
  page.addCart(); page.addCart(); page.onHide(); page.onUnload();
  assert.equal(storage['ene-cart'].length, 1);
  assert.equal(storage['ene-cart'][0].quantity, 1);
  assert.equal(storage['ene-config-draft'], undefined);
});
check('editing existing item retains quantity and merges only matching final key', () => {
  const machine = machines[1];
  const item = { key: 'old-key', machine, screw: machine.screws[1][0], application: industries[1][0], materials: [industries[1][2][0]], other: '原料', quantity: 4 };
  const { page, storage } = setup({ machine, cart: [item], query: { editKey: 'old-key' } });
  assert.equal(page.data.screwIndex, 1);
  assert.equal(page.data.industryIndex, 1);
  page.setData({ step: 3 }); page.addCart(); page.onUnload();
  assert.equal(storage['ene-cart'].length, 1);
  assert.equal(storage['ene-cart'][0].quantity, 4);
  assert.equal(storage['ene-config-draft'], undefined);
});
check('rapid step tap advances once; scroll resets while content is hidden', () => {
  const { page, advance, events } = setup();
  page.next(); page.next();
  assert.equal(page.data.step, 0);
  assert.equal(page.data.stepLeaving, true);
  advance(149); assert.equal(page.data.step, 0);
  advance(1); assert.equal(page.data.step, 1);
  assert.equal(page.data.stepLeaving, false);
  assert.deepEqual(events[0], ['scroll', 0, 0]);
  page.next(); assert.equal(page.data.step, 1);
  advance(320); page.back(); advance(150);
  assert.equal(page.data.step, 0);
  assert.equal(page.data.direction, 'back');
});
check('latest screw highlight is not cancelled by an older selection timer', () => {
  const { page, advance, jobs } = setup();
  page.chooseScrew({ currentTarget: { dataset: { index: 1 } } }); advance(24);
  assert.equal(page.data.screwPulse, true);
  advance(300); page.chooseScrew({ currentTarget: { dataset: { index: 2 } } }); advance(24);
  assert.equal(page.data.screwIndex, 2);
  advance(260); assert.equal(page.data.screwPulse, true);
  page.onUnload(); assert.equal(jobs.size, 0);
});
check('material validation blocks empty selection but permits other material', () => {
  const { page, events, advance } = setup();
  page.setData({ step: 2 }); page.next();
  assert.equal(events[0][0], 'toast');
  assert.equal(page.data.step, 2);
  page.setData({ other: '其他试样' }); page.next(); advance(150);
  assert.equal(page.data.step, 3);
});
check('header and dock have no transformed root ancestor or fake route-preview binding', () => {
  const wxml = fs.readFileSync(path.join(root, 'pages/configure/index.wxml'), 'utf8');
  const rootTag = wxml.split('\n')[0];
  assert.ok(!rootTag.includes('route-page'));
  assert.ok(wxml.includes('class="header-backdrop"'));
  assert.ok(!wxml.includes('catalog-morph'));
  assert.ok(!wxml.includes('option-arrive'));
});
check('editing and cancelling a cart item preserve a separate unfinished draft', () => {
  const draft = { machineId: machines[1].id, step: 2, selected: { ABS: true } };
  const item = { key: 'edit-test', machine: machines[0], screw: machines[0].screws[0][0], application: industries[0][0], materials: ['PP'], quantity: 2 };
  const { page, storage } = setup({ draft, cart: [item], query: { editKey: item.key } });
  page.onHide(); page.onUnload();
  assert.deepEqual(storage['ene-config-draft'], draft);
});
check('saving cart edits preserves unfinished draft and original quantity', () => {
  const draft = { machineId: machines[1].id, step: 2, selected: { ABS: true } };
  const item = { key: 'edit-test', machine: machines[0], screw: machines[0].screws[0][0], application: industries[0][0], materials: ['PP'], quantity: 2 };
  const { page, storage } = setup({ draft, cart: [item], query: { editKey: item.key } });
  page.addCart(); page.onHide();
  assert.deepEqual(storage['ene-config-draft'], draft);
  assert.equal(storage['ene-cart'].length, 1);
  assert.equal(storage['ene-cart'][0].quantity, 2);
});
console.log(`${passed} configure checks passed`);
