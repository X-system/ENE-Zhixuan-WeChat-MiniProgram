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

let passed = 0;
function check(name, body) { body(); passed++; console.log('PASS', name); }
function guideBox(style,width,height){return Object.fromEntries(style.split(';').map(pair=>{const [key,value]=pair.split(':');return [key,parseFloat(value)*(key==='left'||key==='width'?width:height)/100]}))}

check('every model parameter opens its own current value and closing preserves the selection',()=>{
 for(const machine of machines){const {page}=setup({machine});page.setData({step:3,screwIndex:1,selected:{PC:true}});
 for(const spec of machine.specs){page.openSpec({currentTarget:{dataset:{spec:spec[2]}}});assert.equal(page.data.specDetail.id,spec[2]);assert.equal(page.data.specDetail.value,spec[1]);assert.ok(page.data.specDetail.meaning.length>10);page.next();assert.equal(page.data.successOpen,false);page.toggleDemo();assert.equal(page.data.demoPaused,true);page.back();assert.equal(page.data.specDetail,null);assert.equal(page.data.step,3);assert.equal(page.data.screwIndex,1);assert.equal(page.data.selected.PC,true)}
 }
});
check('invalid parameter and page hide cannot leave a running detail demo',()=>{const {page}=setup();page.openSpec({currentTarget:{dataset:{spec:'invalid'}}});assert.equal(page.data.specDetail,null);page.openSpec({currentTarget:{dataset:{spec:'clamp'}}});page.onHide();assert.equal(page.data.specDetail,null);assert.equal(page.data.demoPaused,true)});
check('screw endpoint follows the actual exposed-screw image crop at phone and tablet sizes',()=>{
 const {guideStyle}=require(path.join(root,'utils/screw-guide.js'));
 for(const viewport of [320,375,393,430,768,1024]){const w=viewport-24,h=w*9/16;const values=guideBox(guideStyle(w,h),w,h);const scale=Math.max(w/1000,h/563);assert.ok(Math.abs(values.left+values.width-((w-1000*scale)/2+625*scale))<.001);assert.ok(Math.abs(values.top+values.height-((h-563*scale)/2+305*scale))<.001);assert.ok(values.width>0&&values.height>0);assert.ok(Math.abs(values.left-w*229/702)<.001)}
 assert.equal(guideStyle(0,0),'');assert.equal(guideStyle(Infinity,100),'');
});
check('page measurement connects the visible specification label to the exposed screw',()=>{
 const {page,wx}=setup();
 for(const viewport of [320,375,393,430,768,1024]){
  const width=viewport-24, height=width*9/16;
  page.data.layout.windowWidth=viewport;
  wx.createSelectorQuery=()=>({in(){return this},select(selector){assert.equal(selector,'.screw-stage');return this},boundingClientRect(callback){callback({width,height});return this},exec(){}});
  page.onReady();
  const line=guideBox(page.data.guideStyle,width,height);
  const scale=Math.max(width/1000,height/563);
  assert.ok(Math.abs(line.left-width*(33+196)/702)<.001,'line must begin at the label right edge');
  assert.ok(Math.abs(line.top-height*(116+78/2)/(702*9/16))<.001,'line must begin at label mid-height');
  assert.ok(Math.abs(line.left+line.width-((width-1000*scale)/2+625*scale))<.001);
  assert.ok(Math.abs(line.top+line.height-((height-563*scale)/2+305*scale))<.001);
  assert.ok(line.width>0&&line.height>0);
 }
 const oldStyle=page.data.guideStyle;
 page.setData({step:1});page.measureScrew();assert.equal(page.data.guideStyle,oldStyle);
});
check('the first-paint guide also aligns when a wide short screen caps the complete photograph',()=>{
 const {page}=setup();const width=296,height=width*9/16,line=guideBox(page.data.guideStyle,width,height),scale=Math.max(width/1000,height/563);
 assert.ok(Math.abs(line.left+line.width-625*scale)<.001);
 assert.ok(Math.abs(line.top+line.height-((height-563*scale)/2+305*scale))<.001);
 assert.ok(Math.abs(line.left-width*(.04700855+.27920228))<.001);
});
check('first paint has a guide and the template binds real cutaway layers to the live selection',()=>{
 const {page}=setup();assert.ok(page.data.guideStyle.includes('width:'));
 const wxml=fs.readFileSync(path.join(root,'pages/configure/index.wxml'),'utf8');
 assert.match(wxml,/<view class="r6-screw-showcase screw-stage" bindtap="focusScrew"/);
 assert.match(wxml,/class="r6-screw-cutout {{screwPulse\?'is-focusing':''}}" src="\/assets\/images\/config-screw.jpg"/);
 assert.match(wxml,/class="r6-screw-guide {{screwPulse\?'is-focusing':''}}" style="{{guideStyle}}"/);
 assert.match(wxml,/class="r6-screw-label[\s\S]*?Ø {{screws\[screwIndex\]}}/);
 assert.ok(!wxml.includes('/assets/r6/barrel.jpg'),'barrel exterior must not replace the exposed-screw focus image');
});
check('stale or unavailable geometry cannot overwrite a visible guide after the page hides',()=>{
 const {page,wx}=setup();let measured;
 wx.createSelectorQuery=()=>({in(){return this},select(){return this},boundingClientRect(callback){measured=callback;return this},exec(){}});
 const original=page.data.guideStyle;page.measureScrew();page.onHide();measured({width:300,height:200});assert.equal(page.data.guideStyle,original);
 wx.createSelectorQuery=()=>{throw Error('unavailable')};page.measureScrew();assert.equal(page.data.guideStyle,original);
});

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
check('screw focus can replay without changing selection and hidden/reduced-motion pages keep it static',()=>{
 const {page,advance,jobs}=setup();page.focusScrew();advance(24);assert.equal(page.data.screwPulse,true);assert.equal(page.data.screwIndex,0);
 page.onHide();page.chooseScrew({currentTarget:{dataset:{index:1}}});advance(1000);assert.equal(page.data.screwIndex,0);assert.equal(page.data.screwPulse,false);assert.equal(jobs.size,0);
 page.onShow();page.setData({reducedMotion:true});page.chooseScrew({currentTarget:{dataset:{index:1}}});assert.equal(page.data.screwIndex,1);advance(1000);assert.equal(page.data.screwPulse,false);assert.equal(jobs.size,0);
 for(const index of ['bad',1.5,-1,100]){page.chooseScrew({currentTarget:{dataset:{index}}});assert.equal(page.data.screwIndex,1)}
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
  assert.match(wxml,/class="r6-header[ "]/, 'rebuilt fixed header must remain outside animated step content');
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
check('material search keeps multi-selection across collapsed and full catalog',()=>{
 const {page}=setup();assert.equal(page.data.visibleMaterials.length,6);assert.equal(page.data.materials.length,20);
 page.toggleAllMaterials();assert.equal(page.data.visibleMaterials.length,20);
 const candidate=page.data.materials[10];page.toggle({currentTarget:{dataset:{code:candidate.code}}});
 page.searchMaterials({detail:{value:candidate.code.toLowerCase()}});assert.ok(page.data.visibleMaterials.some(x=>x.code===candidate.code));
 page.clearMaterialSearch();page.toggleAllMaterials();assert.equal(page.data.visibleMaterials.length,6);assert.equal(page.data.selected[candidate.code],true);
 page.searchMaterials({detail:{value:'不存在材料'}});assert.equal(page.data.visibleMaterials.length,0);
});
check('stepper revisits only completed steps and keeps current selections',()=>{
 const {page,advance}=setup();page.setData({step:3,screwIndex:1,selected:{PC:true}});
 page.goStep({currentTarget:{dataset:{step:1}}});advance(500);assert.equal(page.data.step,1);assert.equal(page.data.screwIndex,1);assert.equal(page.data.selected.PC,true);
 page.goStep({currentTarget:{dataset:{step:3}}});advance(500);assert.equal(page.data.step,1);
});
check('reduced motion pauses parameter demo and completion always opens wishlist',()=>{
 const {page,storage,wx,advance}=setup();storage['ene-reduced-motion']=true;page.onShow();
 page.openSpec({currentTarget:{dataset:{spec:'clamp'}}});assert.equal(page.data.demoPaused,true);page.closeSpec();
 let target;wx.reLaunch=options=>{target=options.url;options.fail()};page.setData({successOpen:true});page.finishSuccess();advance(1);
 assert.equal(target,'/pages/home/index?tab=2');assert.equal(page.data.leaving,false);assert.equal(page.data.successOpen,true);
});
check('application viewport keeps the whole photo and a readable complete card row above the action area',()=>{
 const wxml=fs.readFileSync(path.join(root,'pages/configure/index.wxml'),'utf8');
 assert.match(wxml,/class="r6-application-image current[^"]*"[^>]*mode="aspectFit"/);
 assert.ok(!wxml.includes('application-hero'),'application must not inherit the overlapping generic hero stage');
 for(const [width,height] of [[320,640],[360,640],[393,640],[393,852],[430,932],[768,640]]){
  for(const safeBottom of [0,22,34]){
   const {page}=setup({viewport:{width,height,safeBottom,contentTop:96}}),d=page.data;
   const available=height-96-d.applicationBottom;
   assert.equal(d.applicationBottom,158+safeBottom);
   assert.equal(d.applicationWorkspaceHeight,Math.max(334,available));
   assert.ok(d.applicationPhotoHeight>=92);
   assert.ok(d.applicationPhotoHeight<=(width-28)*9/16,'photo frame uses aspectFit to keep the entire landscape source');
   assert.ok(d.applicationChoicesHeight>=100,'one full 100px card row must remain readable on short screens');
   assert.equal(d.applicationPhotoHeight+d.applicationChoicesHeight+142,d.applicationWorkspaceHeight);
  }
 }
 const css=fs.readFileSync(path.join(root,'pages/configure/index.wxss'),'utf8');
 assert.match(css,/\.r6-application-scroll \.r6-industry-name\{[^}]*font-size:16px/,'industry labels are readable text, not compressed captions');
 assert.match(css,/\.r6-config \.r6-application-scroll \.r6-industry\{height:100px;min-height:100px/,'the choice target is substantially larger than the retired 52px row');
});
check('application photo budget adapts on resize without discarding the chosen screw or industry',()=>{
 const viewport={width:393,height:852,safeBottom:22,contentTop:96},{page}=setup({viewport});
 page.setData({step:1,screwIndex:1,industryIndex:3,selected:{PC:true}});
 const largePhoto=page.data.applicationPhotoHeight;
 viewport.width=320;viewport.height=640;page.onResize();
 assert.ok(page.data.applicationPhotoHeight<largePhoto);
 assert.equal(page.data.applicationPhotoHeight+page.data.applicationChoicesHeight+142,page.data.applicationWorkspaceHeight);
 assert.equal(page.data.screwIndex,1);assert.equal(page.data.industryIndex,3);assert.equal(page.data.selected.PC,true);
});
check('industry-only scrolling preserves the photo and technical cards stay in their own page section',()=>{
 const {page,events,advance}=setup();page.setData({step:1});const h=page.data.applicationPhotoHeight;
 page.onIndustryScroll({detail:{scrollTop:290}});
 assert.equal(page.data.applicationPhotoHeight,h);assert.equal(page._industryScrollTop,290);
 assert.equal(events.filter(event=>event[0]==='scroll').length,0);
 page.changeStep(2);advance(500);page.changeStep(1);advance(500);
 assert.equal(page.data.industryScrollTop,290);assert.equal(page.data.applicationPhotoHeight,h);
 const wxml=fs.readFileSync(path.join(root,'pages/configure/index.wxml'),'utf8');
 const scroller=wxml.match(/<scroll-view class="r6-application-scroll"[\s\S]*?<\/scroll-view>/)[0];
 assert.ok(scroller.includes('wx:for="{{industries}}"'));
 assert.ok(!scroller.includes('machine.specs')&&!scroller.includes('technical-grid'),'technical cards cannot be hidden in the industry choice scroller');
 assert.match(wxml,/<view id="technical-parameters" class="r6-parameters-section">[\s\S]*?<technical-grid specs="{{machine.specs}}"/);
 assert.ok(!wxml.includes('technicalOpen')&&!wxml.includes('toggleTechnical'),'all steps must expose their parameter grid without a disclosure control');
 assert.equal(page.toggleTechnical,undefined);
 page.onTechnicalSpec({detail:{id:'spacing'}});
 assert.equal(page.data.specDetail.id,'spacing');assert.equal(page.data.specDetail.value,page.data.machine.specs.find(s=>s[2]==='spacing')[1]);
 page.onTechnicalSpec({detail:{id:'invalid'}});assert.equal(page.data.specDetail.id,'spacing');
 page.closeSpec();assert.equal(page.data.industryIndex,0);assert.equal(page.data.screwIndex,0);
});
check('industry switching retains the viewport and rejects invalid selection while updating real material candidates',()=>{
 const {page,advance}=setup();page.setData({step:1,screwIndex:1,selected:{PC:true}});page.onIndustryScroll({detail:{scrollTop:90}});
 const geometry=[page.data.applicationPhotoHeight,page.data.applicationChoicesHeight];
 page.chooseIndustry({currentTarget:{dataset:{index:1}}});advance(16);
 page.chooseIndustry({currentTarget:{dataset:{index:2}}});advance(32);
 assert.equal(page.data.industryIndex,2);assert.equal(page.data.previousIndustryIndex,1);assert.equal(page.data.industryMotion,true);
 assert.equal(page._industryScrollTop,90);assert.equal(page.data.screwIndex,1);assert.equal(Object.keys(page.data.selected).length,0);
 assert.deepEqual(page.data.materials.map(x=>x.code),industries[2][2]);
 assert.deepEqual([page.data.applicationPhotoHeight,page.data.applicationChoicesHeight],geometry);
 for(const index of [NaN,1.5,-1,100])page.chooseIndustry({currentTarget:{dataset:{index}}});
 assert.equal(page.data.industryIndex,2);
});
check('hidden and reduced-motion application pages cannot leave a delayed crossfade running',()=>{
 const {page,advance,jobs}=setup();page.setData({step:1});page.chooseIndustry({currentTarget:{dataset:{index:1}}});
 page.onHide();advance(100);assert.equal(page.data.industryMotion,true);assert.equal(jobs.size,0);
 page.onShow();page.setData({reducedMotion:true});page.chooseIndustry({currentTarget:{dataset:{index:2}}});
 assert.equal(page.data.industryMotion,true);assert.equal(page.data.industryIndex,2);
 advance(100);assert.equal(jobs.size,0);
});
check('native success scroll lock follows visibility, survives a failed return and preserves the saved page position',()=>{
 const wxml=fs.readFileSync(path.join(root,'pages/configure/index.wxml'),'utf8');
 const expression=wxml.match(/^<page-meta page-style="{{([\s\S]*?)}}"\/>/)[1];
 const pageStyle=data=>vm.runInNewContext(expression,data);
 const {page,wx,advance,events}=setup();
 page.onPageScroll({scrollTop:173});assert.equal(page._pageScrollTop,173);assert.equal(pageStyle(page.data),'');
 page.setData({step:3,selected:{PC:true}});page.addCart();assert.equal(pageStyle(page.data),'overflow:hidden;');
 page.onPageScroll({scrollTop:999});assert.equal(page._pageScrollTop,173,'swiping a modal cannot update the background page position');
 wx.reLaunch=options=>options.fail();page.finishSuccess();advance(160);
 assert.equal(page.data.successOpen,true);assert.equal(pageStyle(page.data),'overflow:hidden;');
 page.onHide();assert.equal(pageStyle(page.data),'');page.onShow();assert.equal(pageStyle(page.data),'overflow:hidden;');
 assert.equal(events.filter(event=>event[0]==='scroll').length,0,'lock toggles must not jump/reset the page');
 page.onUnload();assert.equal(pageStyle(page.data),'');
 assert.match(wxml,/class="r6-success-mask" catchtouchmove="stop"/,'gestures over the card must bubble into the outer modal touch guard');
});
check('application body remains scrollable to its always-open parameters and real modal locks release correctly',()=>{
 const {page}=setup();const wxml=fs.readFileSync(path.join(root,'pages/configure/index.wxml'),'utf8');
 const expression=wxml.match(/^<page-meta page-style="{{([\s\S]*?)}}"\/>/)[1];
 page.setData({step:1});assert.equal(vm.runInNewContext(expression,page.data),'','normal page scrolling must reach the independent technical chapter');
 assert.match(wxml,/<scroll-view class="r6-application-scroll"[^>]*scroll-y="{{!successOpen && !specDetail}}"/);
 page.openSpec({currentTarget:{dataset:{spec:'clamp'}}});assert.equal(vm.runInNewContext(expression,page.data),'overflow:hidden;');
 page.closeSpec();assert.equal(vm.runInNewContext(expression,page.data),'');
 page.openScrewHelp();assert.equal(vm.runInNewContext(expression,page.data),'overflow:hidden;');
 page.closeScrewHelp();assert.equal(vm.runInNewContext(expression,page.data),'');
 page.onHide();assert.equal(vm.runInNewContext(expression,page.data),'');
});
check('success icon uses two sequential drawing strokes with a complete static/reduced-motion fallback',()=>{
 const wxml=fs.readFileSync(path.join(root,'pages/configure/index.wxml'),'utf8'),css=fs.readFileSync(path.join(root,'pages/configure/index.wxss'),'utf8');
 const success=wxml.slice(wxml.indexOf('<view wx:if="{{successOpen}}"'));
 assert.ok(!success.includes('✓'),'success must be drawn rather than a font glyph');
 assert.match(success,/r6-check-stroke short/);assert.match(success,/r6-check-stroke long/);
 assert.match(css,/@keyframes r6DrawCheck\{from\{transform:scaleX\(0\)\}to\{transform:scaleX\(1\)\}\}/);
 assert.match(css,/\.r6-check-stroke>view\{[^}]*transform:scaleX\(1\)/,'disabled or unsupported animations must leave the full tick visible');
 assert.match(css,/\.r6-check-stroke.short>view\{animation:r6DrawCheck .2s .16s/);
 assert.match(css,/\.r6-check-stroke.long>view\{animation:r6DrawCheck .34s .34s/);
 const systemReduced=css.slice(css.indexOf('@media(prefers-reduced-motion:reduce)'));
 assert.match(systemReduced,/\.r6-success-card,\.r6-success-check view,\.r6-application-workspace,\.r6-application-image\{animation:none!important;transition:none!important\}/,'system reduced motion must override drawing keyframes as well as the application transitions');
});
console.log(`${passed} configure checks passed`);

