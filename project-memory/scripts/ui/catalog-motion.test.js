// Supersedes retired home seriesFlight/catalogStagger animation tests.
// New contract: in-place series switching, independent scroll restoration,
// NAV-test01 event routing and the unchanged configure route/data semantics.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {createHome:setup,event}=require('./showroom-harness.cjs');
const root=path.resolve(__dirname,'../../..'),machines=require(path.join(root,'utils/data.js')).machines;
let passed=0;function test(name,run){run();passed++;console.log('PASS',name)}
const scroll=(page,top,tab=0)=>page.onShellScroll({currentTarget:{dataset:{tab}},detail:{scrollTop:top}});
test('series switches the full model set; nonexistent electric inventory stays empty',()=>{
 const t=setup();assert.equal(t.page.data.models.length,5);t.page.selectSeries(event({value:'MA'}));assert.equal(t.page.data.seriesId,'MA');assert.equal(t.page.data.models.length,11);assert.ok(t.page.data.models.every(m=>m.series==='MA'));
 t.page.selectSeries(event({value:'EL'}));assert.equal(t.page.data.models.length,0);t.page.selectSeries(event({value:'invalid'}));assert.equal(t.page.data.seriesId,'EL');
});
test('each series restores its scroll offset and dock rect uses viewport coordinates',()=>{
 const t=setup();scroll(t.page,260);assert.equal(t.page.data.dockRect.y,-260);t.page.selectSeries(event({value:'MA'}));assert.equal(t.page.data.scrollTop,0);scroll(t.page,490);
 t.page.selectSeries(event({value:'EA'}));assert.equal(t.page.data.scrollTop,260);assert.equal(t.page.data.headerDense,true);assert.equal(t.page.data.dockRect.y,-260);
 let rect;t.page.selectComponent=()=>({setBackgroundRect:value=>{rect=value}});scroll(t.page,301);assert.equal(rect.y,-301);assert.equal(rect.height,t.page.data.heroHeight);
});
test('NAV-test01 change handles four tabs and ignores invalid indexes',()=>{
 const t=setup();for(let index=0;index<4;index++){t.page.onDockChange({detail:{index}});assert.equal(t.page.data.activeTab,index)}
 for(const index of [-1,4,NaN,1.5]){t.page.onDockChange({detail:{index}});assert.equal(t.page.data.activeTab,3)}
});
test('configure completion supports query tab and global shellTab return',()=>{
 const t=setup({query:{tab:'2'}});assert.equal(t.page.data.activeTab,2);t.page.setTab(0);t.app.globalData.shellTab=2;t.page.onShow();assert.equal(t.page.data.activeTab,2);assert.equal(t.app.globalData.shellTab,null);
 const invalid=setup({query:{tab:'invalid'}});assert.equal(invalid.page.data.activeTab,0);
});
test('machine double tap opens exactly one real configure route',()=>{
 const t=setup();t.page.openMachine(event({id:machines[0].id}));t.page.openMachine(event({id:machines[1].id}));assert.equal(t.routes.length,1);
 assert.equal(t.routes[0].url,'/pages/configure/index?fromCatalog=1');assert.equal(t.app.globalData.selectedMachine.id,machines[0].id);t.routes[0].fail();assert.equal(t.page._routePending,false);assert.equal(t.app.globalData.selectedMachine,null);assert.equal(t.page.data.configTransition,false);
});
test('late failure from an earlier route cannot cancel a retry',()=>{
 const t=setup();t.page.openMachine(event({id:machines[0].id}));const old=t.routes[0].fail;old();t.page.openMachine(event({id:machines[1].id}));old();
 assert.equal(t.page._routePending,true);assert.equal(t.page.data.configTransition,true);assert.equal(t.app.globalData.selectedMachine.id,machines[1].id);assert.equal(t.routes.length,2);
});
test('hidden page ignores navigation and stale failure, returns without losing series',()=>{
 const t=setup();t.page.selectSeries(event({value:'MA'}));scroll(t.page,220);t.page.openMachine(event({id:machines[5].id}));t.page.onHide();const count=t.updates.length;t.routes[0].fail();assert.equal(t.updates.length,count);
 t.page.openSettings();assert.equal(t.routes.length,1);t.page.onShow();assert.equal(t.page.data.seriesId,'MA');assert.equal(t.page.data.pageVisible,true);assert.equal(t.page.data.configTransition,false);assert.equal(t.page._routePending,false);
});
test('settings keeps selected machine, invalid product IDs do not route',()=>{
 const t=setup();t.app.globalData.selectedMachine=machines[3];t.page.openMachine(event({id:'invalid'}));assert.equal(t.routes.length,0);t.page.openSettings();assert.equal(t.routes[0].url,'/pages/settings/index');assert.equal(t.app.globalData.selectedMachine.id,machines[3].id);
});
test('bounded EA photography never reaches the dock; its real action surface fades to the next white section',()=>{
 const t=setup();
 for(const id of ['EA','MA','EL']){
  t.page.selectSeries(event({value:id}));scroll(t.page,0);
  assert.equal(t.page.data.dockImage,'','hidden photo pixels must never be presented as the dock backdrop');
  assert.equal(t.page.data.dockRect.width,t.page.data.layout.windowWidth);assert.equal(t.page.data.dockRect.height,t.page.data.heroHeight);
  assert.equal(t.page.data.dockColor,id==='EL'?'#e3ece7':id==='EA'?'#f5f6f6':'#ffffff');
  if(id==='EA'){
   const sectionAtDock=t.page.data.heroHeight-t.page._dockNavTop;
   scroll(t.page,sectionAtDock-32);assert.equal(t.page.data.dockColor,'#fafbfb','half of the dock covers the neutral studio action surface and half covers the white next section');
   scroll(t.page,sectionAtDock);assert.equal(t.page.data.dockColor,'#ffffff','the dock becomes white when the action surface scrolls entirely above it');
  }
  scroll(t.page,t.page.data.heroHeight+1);
  assert.equal(t.page.data.dockImage,'');
  assert.ok(t.page.data.dockRect.y+t.page.data.dockRect.height<0,'scrolled-out photography has no visible viewport intersection');
  assert.equal(t.page.data.dockColor,'#ffffff');
 }
 t.page.selectSeries(event({value:'EA'}));scroll(t.page,0);assert.equal(t.page.data.dockImage,'');assert.equal(t.page.data.dockColor,'#f5f6f6');
 for(const tab of [1,2,3]){t.page.setTab(tab);assert.equal(t.page.data.dockImage,'');assert.equal(t.page.data.dockColor,'#ffffff')}
 t.page.setTab(0);assert.equal(t.page.data.seriesId,'EA');assert.equal(t.page.data.dockImage,'');assert.equal(t.page.data.dockColor,'#f5f6f6');
});
test('retired flight overlay cannot overlap the rebuilt homepage',()=>{
 for(const ext of ['js','wxml','wxss'])assert.ok(!fs.readFileSync(path.join(root,'pages/home/index.'+ext),'utf8').includes('seriesFlight'));
});
console.log(`${passed} showroom navigation and lifecycle scenarios passed.`);
