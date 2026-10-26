const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const path = require('path');
const root = path.resolve(__dirname, '../../..');
const source = fs.readFileSync(path.join(root, 'pages/configure/index.js'), 'utf8');
const { machines, industries } = require(path.join(root, 'utils/data.js'));

function setup({ draft, cart = [], machine = machines[1], query = {}, viewport = { width:375,height:780,safeBottom:22,contentTop:114 } } = {}) {
  let definition, time = 0, id = 0;
  const jobs = new Map(), events = [];
  const storage = { 'ene-cart': JSON.parse(JSON.stringify(cart)) };
  if (draft) storage['ene-config-draft'] = JSON.parse(JSON.stringify(draft));
  const app = { globalData: { selectedMachine: machine, layout: {} } };
  const layout = { headerTop: 58, contentTop: viewport.contentTop, headerHeight: 32, windowWidth: viewport.width };
  const wx = {
    getWindowInfo: () => ({ windowWidth:viewport.width,windowHeight:viewport.height,screenHeight:viewport.height,safeArea:{bottom:viewport.height-viewport.safeBottom} }),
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
    require: name => /\/(data|spec-details|screw-guide|configure-guide|glass)$/.test(name) ? require(path.join(root, 'utils', name.split('/').pop()+'.js')) : name.endsWith('/layout') ? { getLayout: () => layout } : { tap() {}, success() {} },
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
  return { page, storage, advance, events, jobs, app, wx };
}

let passed=0;
function check(name,body){body();passed++;console.log('PASS',name)}
const ev=index=>({currentTarget:{dataset:{index}}});
const jump=(t,step)=>{t.page.changeStep(step);t.advance(500)};
const statuses=t=>Array.from(t.page.data.progress,p=>p.status);
check('new selection starts with full device overview and three genuine pending choices',()=>{
 for(const machine of machines){const t=setup({machine,query:{fromCatalog:'1'}});assert.equal(t.page.data.step,0);assert.deepEqual(Array.from(t.page.data.steps),['设备参数','螺杆','行业','材料','确认']);assert.deepEqual(statuses(t),['pending','pending','pending']);assert.equal(t.page.data.machine.specs.length,11)}
});
check('five pages confirm gray to blue to green without treating default values as chosen',()=>{
 const t=setup();t.page.next();t.page.next();t.advance(500);assert.equal(t.page.data.step,1);assert.deepEqual(statuses(t),['active','pending','pending']);
 t.page.chooseScrew(ev(1));const screw=t.page.data.screwIndex;t.page.next();t.advance(500);assert.equal(t.page.data.step,2);assert.deepEqual(statuses(t),['done','active','pending']);assert.equal(t.page.data.screwIndex,screw);
 t.page.chooseIndustry(ev(1));t.page.next();t.advance(500);assert.equal(t.page.data.step,3);assert.deepEqual(statuses(t),['done','done','active']);
 t.page.toggle({currentTarget:{dataset:{code:t.page.data.materials[0].code}}});t.page.next();t.advance(500);assert.equal(t.page.data.step,4);assert.deepEqual(statuses(t),['done','done','done']);assert.equal(t.storage['ene-cart'].length,0);
 t.page.next();assert.equal(t.storage['ene-cart'].length,1);assert.equal(t.page.data.successOpen,true);
});
check('empty materials block both advance and final save; valid custom materials are retained',()=>{
 const t=setup();jump(t,3);t.page.next();assert.equal(t.page.data.step,3);assert.equal(t.events.at(-1)[0],'toast');
 t.page.other({detail:{value:'特殊树脂'}});t.page.next();t.advance(500);assert.equal(t.page.data.step,4);t.page.addCart();assert.equal(t.storage['ene-cart'][0].other,'特殊树脂');
 const empty=setup();jump(empty,4);empty.page.addCart();assert.equal(empty.storage['ene-cart'].length,0);
});
check('old four-step drafts migrate to five-step locations without losing selected options',()=>{
 const m=machines[1],i=2,selected={[industries[i][2][0]]:true};
 for(let step=0;step<4;step++){const t=setup({draft:{machineId:m.id,step,screwIndex:1,industryIndex:i,selected,other:'自填'}});assert.equal(t.page.data.step,step+1);assert.equal(t.page.data.screwIndex,1);assert.equal(t.page.data.industryIndex,i);assert.equal(t.page.data.selectedCount,1);assert.equal(t.page.data.other,'自填');t.page.saveDraft();assert.equal(t.storage['ene-config-draft'].flowVersion,2)}
});
check('schema2 drafts restore exact step and new catalog starts overview independently',()=>{
 const machine=machines[0],draft={machineId:machine.id,flowVersion:2,step:2,screwIndex:1,industryIndex:1,completed:[true,false,false],selected:{}};
 const t=setup({machine,draft});assert.equal(t.page.data.step,2);assert.deepEqual(statuses(t),['done','active','pending']);
 const fresh=setup({machine,draft,query:{fromCatalog:'1'}});assert.equal(fresh.page.data.step,0);assert.equal(fresh.page.data.screwIndex,0);
});
check('invalid draft indexes and foreign material codes cannot leak into display or save',()=>{
 const machine=machines[0],t=setup({machine,draft:{machineId:machine.id,flowVersion:2,step:99,screwIndex:-8,industryIndex:99,completed:'not an array',selected:{FAKE:true},other:12}});
 assert.equal(t.page.data.step,4);assert.equal(t.page.data.screwIndex,0);assert.equal(t.page.data.industryIndex,industries.length-1);assert.equal(t.page.data.selectedCount,0);assert.equal(t.page.data.other,'12');assert.deepEqual(Array.from(t.page.data.completed),[false,false,false]);
});
check('all 176 technical detail values come from the selected model and close preserves configuration',()=>{
 for(const machine of machines){const t=setup({machine});for(const spec of machine.specs){t.page.onTechnicalSpec({detail:{id:spec[2]}});assert.equal(t.page.data.specDetail.id,spec[2]);assert.equal(t.page.data.specDetail.value,spec[1]);assert.equal(t.page.data.specDetail.series,machine.series);t.page.next();assert.equal(t.page.data.step,0);t.page.closeSpec()}}
});
check('completed choices show read-only details before explicit bottom reconfiguration',()=>{
 const t=setup();jump(t,4);t.page.setData({selected:{PC:true},selectedLabels:'PC',selectedCount:1,selectedCodes:['PC']});
 for(const [kind,target] of [['screw',1],['industry',2],['material',3]]){jump(t,4);const before=t.page.data.screwIndex;t.page.openChoice({currentTarget:{dataset:{kind}}});assert.equal(t.page.data.step,4);assert.equal(t.page.data.specDetail.configurable,true);assert.equal(t.page.data.specDetail.editStep,target);t.page.reconfigure({detail:{step:99}});assert.equal(t.page.data.step,4);t.page.reconfigure({detail:{step:target}});t.advance(500);assert.equal(t.page.data.step,target);assert.equal(t.page.data.screwIndex,before)}
});
check('selected screw and industry are passed to their own 3D scene for every model',()=>{
 for(const machine of machines){const t=setup({machine});for(let i=0;i<machine.screws.length;i++){t.page.setData({screwIndex:i});t.page.openChoice({currentTarget:{dataset:{kind:'screw'}}});assert.equal(t.page.data.specDetail.diameter,machine.screws[i][0]);assert.equal(t.page.data.specDetail.id,'screw')}
 for(let i=0;i<6;i++){t.page.setData({industryIndex:i});t.page.openChoice({currentTarget:{dataset:{kind:'industry'}}});assert.equal(t.page.data.specDetail.industryIndex,i);assert.equal(t.page.data.specDetail.value,industries[i][0])}
 for(const width of [320,393,430,900]){const cols=machine.screws.length>3?2:3,inset=width<=350?48:64,expected=(Math.min(760,width)-inset-8*(cols-1))/cols;assert.ok(Math.abs(t.page.screwCardSize({windowWidth:width},machine.screws.length)-expected)<.01)}
 }
});
check('returning to screw retains industry/materials, changing industry clears only materials',()=>{
 const t=setup();jump(t,3);const code=t.page.data.materials[0].code;t.page.toggle({currentTarget:{dataset:{code}}});t.page.setData({completed:[true,true,true]});jump(t,1);t.page.chooseScrew(ev(1));assert.equal(t.page.data.selected[code],true);t.page.confirmCurrent();jump(t,2);t.page.chooseIndustry(ev(1));assert.equal(t.page.data.selectedCount,0);assert.equal(t.page.data.completed[0],true);assert.equal(t.page.data.completed[2],false);assert.equal(t.page.data.materials[0].code,industries[1][2][0]);
});
check('screw focus replays without changing base image and stale timers cannot erase latest focus',()=>{
 const t=setup();jump(t,1);t.page.chooseScrew(ev(1));t.advance(24);assert.equal(t.page.data.screwPulse,true);t.advance(300);t.page.chooseScrew(ev(2));t.advance(24);t.advance(260);assert.equal(t.page.data.screwIndex,2);assert.equal(t.page.data.screwPulse,true);t.page.focusScrew();assert.equal(t.page.data.screwIndex,2);
});
check('screw guide follows exact photograph aspect and geometry callbacks cannot outlive the page',()=>{
 const t=setup();jump(t,1);let callback;t.wx.createSelectorQuery=()=>({in(){return this},select(s){assert.equal(s,'.screw-stage');return this},boundingClientRect(fn){callback=fn;return this},exec(){}});t.page.measureScrew();const old=t.page.data.guideStyle;t.page.onHide();callback({width:500,height:200});assert.equal(t.page.data.guideStyle,old);
 const {guideStyle}=require(path.join(root,'utils/screw-guide'));for(const w of [256,296,329,366,700]){const s=guideStyle(w,w*9/16);assert.ok(s.includes('width:'));assert.ok(!s.includes('NaN'))}
});
check('hidden and unloaded pages cancel transitions, highlights and delayed state writes',()=>{
 const t=setup();t.page.next();t.page.onHide();const step=t.page.data.step;t.advance(1000);assert.equal(t.page.data.step,step);assert.equal(t.page.data.pageVisible,false);assert.equal(t.page._stepChanging,false);assert.equal(t.jobs.size,0);t.page.onShow();t.page.next();t.advance(500);assert.equal(t.page.data.step,1);t.page.onUnload();t.advance(2000);assert.equal(t.jobs.size,0);
});
check('choice handlers reject invalid events, hidden pages and events for another step',()=>{
 const t=setup();t.page.chooseScrew(ev(1));t.page.chooseIndustry(ev(1));t.page.toggle({currentTarget:{dataset:{code:'PC'}}});assert.equal(t.page.data.screwIndex,0);assert.equal(t.page.data.industryIndex,0);assert.equal(t.page.data.selectedCount,0);
 jump(t,1);for(const v of [-1,999,1.5,'bad'])t.page.chooseScrew(ev(v));assert.equal(t.page.data.screwIndex,0);jump(t,2);for(const v of [-1,999,1.5,'bad'])t.page.chooseIndustry(ev(v));assert.equal(t.page.data.industryIndex,0);
 jump(t,3);t.page.toggle({currentTarget:{dataset:{code:'FAKE'}}});assert.equal(t.page.data.selectedCount,0);
});
check('material search preserves multi-select while expanding and filtering candidate list',()=>{
 const t=setup();jump(t,3);assert.equal(t.page.data.visibleMaterials.length,6);t.page.toggleAllMaterials();assert.equal(t.page.data.visibleMaterials.length,20);const code=t.page.data.materials[10].code;t.page.toggle({currentTarget:{dataset:{code}}});t.page.searchMaterials({detail:{value:code.toLowerCase()}});assert.ok(t.page.data.visibleMaterials.some(x=>x.code===code));t.page.clearMaterialSearch();t.page.toggleAllMaterials();assert.equal(t.page.data.selected[code],true);assert.equal(t.page.data.visibleMaterials.length,6);
});
check('cart saves remain idempotent and a successful new selection cannot resurrect its draft',()=>{
 const t=setup();jump(t,3);t.page.other({detail:{value:'示例'}});t.page.next();t.advance(500);t.page.saveDraft();t.page.addCart();t.page.addCart();t.page.onHide();t.page.onUnload();assert.equal(t.storage['ene-cart'].length,1);assert.equal(t.storage['ene-cart'][0].quantity,1);assert.equal(t.storage['ene-config-draft'],undefined);
});
check('editing preserves quantity, original draft and stable merge semantics',()=>{
 const machine=machines[0],draft={machineId:machines[1].id,step:2},item={key:'old',machine,screw:machine.screws[1][0],application:industries[1][0],materials:[industries[1][2][0]],quantity:4};
 const t=setup({draft,cart:[item],query:{editKey:'old'}});assert.equal(t.page.data.step,4);assert.equal(t.page.data.screwIndex,1);t.page.addCart();t.page.onHide();assert.deepEqual(t.storage['ene-config-draft'],draft);assert.equal(t.storage['ene-cart'].length,1);assert.equal(t.storage['ene-cart'][0].quantity,4);
});
check('back from 3D closes it first; reduced motion pauses geometry, completion returns to wishlist',()=>{
 const t=setup();t.storage['ene-reduced-motion']=true;t.page.onShow();t.page.openSpec({currentTarget:{dataset:{spec:'clamp'}}});assert.equal(t.page.data.demoPaused,true);t.page.toggleDemo();assert.equal(t.page.data.demoPaused,true);t.page.back();assert.equal(t.page.data.specDetail,null);assert.equal(t.page.data.step,0);let url;t.wx.reLaunch=o=>{url=o.url;o.fail()};t.page.setData({successOpen:true});t.page.finishSuccess();t.advance(1);assert.equal(url,'/pages/home/index?tab=2');assert.equal(t.page.data.leaving,false);
});
check('page layout has no full-width action background, nested industry scroll or configuration navigation',()=>{
 const w=fs.readFileSync(path.join(root,'pages/configure/index.wxml'),'utf8'),css=fs.readFileSync(path.join(root,'pages/configure/index.wxss'),'utf8');assert.ok(!w.includes('liquid-dock'));assert.equal((w.match(/<technical-grid\b/g)||[]).length,1);assert.ok(!w.includes('applicationWorkspaceHeight'));assert.ok(w.includes('mode="aspectFit"'));assert.ok(w.includes('重新选配')||fs.readFileSync(path.join(root,'components/spec-detail/index.wxml'),'utf8').includes('重新选配'));assert.match(css,/\.r6-action-area\{[^}]*background:transparent/);assert.match(css,/\.selection-label\{[^}]*font-size:15px/);assert.match(css,/\.selection-value\{[^}]*25px/);
});
console.log(passed+' five-page configuration flow, migration, detail and persistence scenarios passed.');

