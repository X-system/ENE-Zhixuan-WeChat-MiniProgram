// Behavior regression for the rebuilt shell. Executes real page JS with wx stubs.
// No backend authentication, browser layout or WeChat rendering claim.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHome:setup,event}=require('./showroom-harness.cjs');
const root=path.resolve(__dirname,'../../..'),machines=require(path.join(root,'utils/data.js')).machines;
let passed=0;function test(name,run){run();passed++;console.log('PASS',name)}
test('every page WXML event resolves, including the dock change event',()=>{
 for(const name of ['home','products','configure','cart','settings']){
  const wxml=fs.readFileSync(path.join(root,`pages/${name}/index.wxml`),'utf8'),js=fs.readFileSync(path.join(root,`pages/${name}/index.js`),'utf8');
  const handlers=[...wxml.matchAll(/(?:bind|catch):?[a-z]+=["']([A-Za-z_$][A-Za-z0-9_$]*)["']/g)].map(m=>m[1]);
  for(const handler of new Set(handlers))assert.match(js,new RegExp(`(?:^|[,\\n]\\s*)${handler}\\s*\\(`,'m'),`${name}.${handler} is bound but missing`);
 }
 const wxml=fs.readFileSync(path.join(root,'pages/home/index.wxml'),'utf8');
 for(const action of ['openMachine','openCartItem','changeQuantity','deleteCartItem','openSettings','openLogin','login'])assert.match(wxml,new RegExp(`(?:bind|catch):?[a-z]+=["']${action}["']`),`missing visible ${action} entry`);
});
test('wishlist retains material/custom text, updates by stable key and clamps quantity',()=>{
 const t=setup({seed:{'ene-cart':[{key:'first',machine:machines[0],materials:['PP','PE'],other:'试样',quantity:2},{key:'second',machine:machines[1],materials:[],other:'',quantity:1}]}});
 assert.equal(t.page.data.cart.length,2);for(const word of ['PP','PE'])assert.ok(t.page.data.cart[0].materialsText.includes(word),`lost material: ${word}`);assert.equal(t.page.data.cart[0].other,'试样');assert.match(fs.readFileSync(path.join(root,'pages/home/index.wxml'),'utf8'),/item\.other/, 'custom material needs a visible binding');
 t.page.changeQuantity(event({key:'first',delta:-1}));t.page.changeQuantity(event({key:'first',delta:-1}));assert.equal(t.storage['ene-cart'][0].quantity,1);
 t.page.changeQuantity(event({key:'missing',delta:1}));t.page.changeQuantity(event({key:'second',delta:12}));assert.equal(t.storage['ene-cart'][1].quantity,1);
 t.page.changeQuantity(event({key:'second',delta:1}));assert.equal(t.storage['ene-cart'][1].quantity,2);
});
test('wishlist delete confirms, cancel preserves, stale confirm cannot delete another row',()=>{
 const t=setup({seed:{'ene-cart':[{key:'a',machine:machines[0],quantity:1},{key:'b',machine:machines[1],quantity:2}]}});
 t.page.deleteCartItem(event({key:'a'}));assert.equal(t.storage['ene-cart'].length,2);t.modals.at(-1).success({confirm:false});assert.equal(t.storage['ene-cart'].length,2);
 t.page.deleteCartItem(event({key:'a'}));const confirm=t.modals.at(-1).success;confirm({confirm:true});confirm({confirm:true});
 assert.equal(t.storage['ene-cart'].length,1);assert.equal(t.storage['ene-cart'][0].key,'b');assert.equal(t.page.data.cart[0].key,'b');
 t.page.deleteCartItem(event({key:'b'}));t.page.onHide();t.modals.at(-1).success({confirm:true});assert.equal(t.storage['ene-cart'].length,1);
});
test('wishlist edit passes encoded key and original machine through guarded configure route',()=>{
 const key='EA 68|25|日用品|PP|',t=setup({seed:{'ene-cart':[{key,machine:machines[0],materials:['PP'],quantity:1}]}});
 t.page.openCartItem(event({key}));t.page.openCartItem(event({key}));assert.equal(t.routes.length,1);
 assert.ok(t.routes[0].url.startsWith('/pages/configure/index?'));assert.ok(t.routes[0].url.includes('editKey='+encodeURIComponent(key)));
 assert.equal(t.app.globalData.selectedMachine.id,machines[0].id);t.routes[0].fail();assert.equal(t.app.globalData.selectedMachine,null);assert.equal(t.page.data.configTransition,false);
});
test('experience login validates, retains local identity, persists and supports logout',()=>{
 const t=setup();t.page.openLogin();assert.equal(t.page.data.loginOpen,true);t.page.login();assert.equal(t.storage['ene-user'],undefined);
 t.page.inputPhone({detail:{value:'13800138000'}});t.page.inputCode({detail:{value:'abc'}});t.page.login();assert.equal(t.storage['ene-user'],undefined);
 t.page.inputCode({detail:{value:'2468'}});t.page.login();assert.equal(t.storage['ene-user'].phone,'13800138000');assert.equal(t.storage['ene-user'].local,true);assert.equal(t.page.data.loginOpen,false);
 t.page.setData({user:null});t.page.onShow();assert.equal(t.page.data.user.phone,'13800138000');t.page.logout();assert.equal(t.storage['ene-user'],undefined);assert.equal(t.page.data.user,null);
});
test('mine, checkout and parts consultation remain explicit no-backend dialogs',()=>{
 const t=setup();t.page.mineAction(event({action:'orders'}));t.page.mineAction(event({action:'service'}));t.page.checkout();t.page.consultPart();
 assert.equal(t.modals.length,4);assert.equal(t.modals[0].title,'我的订单');assert.equal(t.modals[2].title,'敬请期待');
 assert.ok(t.modals.every(m=>m.showCancel===false&&/筹备|准备|接入/.test(m.content)));assert.equal(t.routes.length,0);
});
test('draft continuation preserves stored draft and opens the stored model',()=>{
 const draft={machineId:machines[2].id,step:2,selected:{PC:true}},t=setup({seed:{'ene-config-draft':draft}});
 assert.equal(t.page.data.draft.machineId,machines[2].id);t.page.resumeDraft();assert.equal(t.routes.length,1);assert.equal(t.app.globalData.selectedMachine.id,machines[2].id);
 assert.deepEqual(t.storage['ene-config-draft'],draft);
 const invalid=setup({seed:{'ene-config-draft':{machineId:'missing'}}});assert.equal(invalid.page.data.draft,null);invalid.page.resumeDraft();assert.equal(invalid.routes.length,0);
});
test('parts filter and details select actual mapped parts, invalid keys are inert',()=>{
 const t=setup();t.page.filterParts(event({value:'锁模机构'}));assert.ok(t.page.data.visibleParts.length>0);assert.ok(t.page.data.visibleParts.every(p=>p.category==='锁模机构'));
 const part=t.page.data.visibleParts[0];t.page.openPart(event({id:part.id}));assert.equal(t.page.data.partDetail.id,part.id);t.page.closePart();assert.equal(t.page.data.partDetail,null);
 t.page.openPart(event({id:'missing'}));assert.equal(t.page.data.partDetail,null);t.page.filterParts(event({value:'全部'}));assert.equal(t.page.data.visibleParts.length,t.page.data.parts.length);
});
test('resizing keeps EA MA EV beside the capsule and photo copy clear of independent controls',()=>{
 const t=setup({viewport:{width:320,height:640}});t.page.selectSeries(event({value:'MA'}));
 const css=fs.readFileSync(path.join(root,'pages/home/index.wxss'),'utf8');
 const rule=selector=>css.match(new RegExp('\\.'+selector+'\\s*\\{([^}]*)}'))[1];
 const codeLineHeight=Number(rule('series-code').match(/line-height:([\d.]+)/)[1]);
 const label=rule('series-label'),labelHeight=Number(label.match(/font-size:([\d.]+)px/)[1])*Number(label.match(/line-height:([\d.]+)/)[1]);
 const labelMargin=Number(label.match(/margin-top:([\d.]+)px/)[1]);
 const px=(selector,property)=>Number(rule(selector).match(new RegExp(property+':([\\d.]+)px'))[1]);
 for(const viewport of [{width:320,height:640,font:22,gap:8},{width:320,height:740,font:22,gap:8},{width:350,height:740,font:24,gap:12},{width:393,height:852,font:25,gap:16}]){
  Object.assign(t.viewport,viewport);t.page.onResize();const data=t.page.data;
  assert.equal(data.layout.windowWidth,viewport.width);assert.equal(data.heroHeight,viewport.height);
  assert.equal(data.showroomContentTop,data.layout.contentTop,'series must share the native row without adding a second header row');
  assert.equal(data.seriesFontSize,viewport.font);assert.equal(data.seriesGap,viewport.gap);
  assert.ok(data.seriesFontSize*codeLineHeight+labelHeight+labelMargin<=data.layout.headerHeight,'English code and Chinese label must fit inside the same capsule-height band');
  const available=viewport.width-data.layout.headerLeft-data.layout.headerRight;
  assert.deepEqual(Array.from(data.seriesList,item=>item.label),['单缸注塑机','双缸注塑机','电动机']);
  assert.deepEqual(Array.from(data.seriesList,item=>item.signature),['EA','MA','EV']);
  assert.ok((available-2*data.seriesGap)/3>=45,'each complete code and auxiliary label needs room before the capsule; actual glyphs are checked in PNGs');
  assert.ok(data.heroMediaHeight/data.heroHeight>=.64&&data.heroMediaHeight/data.heroHeight<=.701,'studio photography occupies the majority of the page with room reserved for actions');
  // Reviewed CI37 studio artwork is 750 x 1000; complete machine bbox x5.7–95.5%, y29.8–64.4%.
  // AspectFit preserves all pixels rather than cropping the machine ends.
  const imageScale=Math.min(viewport.width/750,data.heroMediaHeight/1000);
  const offsetX=(viewport.width-750*imageScale)/2,offsetY=(data.heroMediaHeight-1000*imageScale)/2;
  const machineBox={left:750*.057*imageScale+offsetX,right:750*.955*imageScale+offsetX,top:1000*.298*imageScale+offsetY,bottom:1000*.644*imageScale+offsetY};
  assert.ok(machineBox.left>=0&&machineBox.right<=viewport.width&&machineBox.top>=0&&machineBox.bottom<=data.heroMediaHeight,'accepted artwork machine bbox must remain completely inside the visible photo');
  assert.ok(data.heroStoryTop>=machineBox.bottom+20&&data.heroStoryTop<=data.heroHeight*.57,'copy must begin at least twenty pixels below the complete machine');
  assert.ok(data.heroControlsTop>=data.heroMediaHeight+8,'actions follow the photographic stage without a hard block gap');
  const compact=viewport.height<720;
  const titleFont=viewport.width<=350?Number(css.match(/@media \(max-width:350px\)\{\.campaign-title\{font-size:(\d+)px;/)[1]):px('campaign-title','font-size');
  const copyHeight=px('campaign-signature','height')+px('campaign-title','margin-top')+titleFont*Number(rule('campaign-title').match(/line-height:([\d.]+)/)[1])+px('campaign-description','margin-top')+px('campaign-description','font-size')*Number(rule('campaign-description').match(/line-height:([\d.]+)/)[1])+px('campaign-link','margin-top')+px('campaign-link','line-height')+2*px('campaign-link','padding');
  assert.ok(data.heroStoryTop+copyHeight<=data.heroMediaHeight-12,'left-aligned signature, headline, description and parameter line fit before the photo edge');
  assert.ok(px('campaign-description','font-size')>=12&&px('campaign-link','font-size')>=12&&px('campaign-shortcuts text','font-size')>=12,'campaign auxiliary text remains readable on narrow screens');
  const buttonHeight=px('campaign-actions \\.showroom-button','height');assert.equal(buttonHeight,44);
  const controlsHeight=buttonHeight+(compact?0:px('campaign-shortcuts','margin-top')+px('campaign-shortcut-image','height')+px('campaign-shortcuts text','margin-top')+px('campaign-shortcuts text','line-height'));
  assert.ok(data.heroControlsTop+controlsHeight<=t.page._dockNavTop-20,'44px CTA and real graphic entry row need at least twenty pixels above the dock');
  assert.equal(data.compactHero,viewport.height<720);assert.equal(data.seriesId,'MA');assert.equal(data.models.length,11);
 }
 assert.ok(t.navigationColors.length,'native chrome color should be set');
 assert.ok(t.navigationColors.every(color=>color.frontColor==='#000000'&&color.backgroundColor==='#ffffff'),'native chrome stays light for every series');
});
test('campaign shortcuts target sections and parameter entry opens the real model catalog',()=>{
 const t=setup();for(const [action,anchor] of [['scrollToModels','models'],['exploreDetails','engineering'],['exploreApplications','applications']]){
  t.page[action]();assert.equal(t.page.data.scrollAnchor,anchor);t.page[action]();
  assert.equal(t.updates.at(-2).scrollAnchor,'');assert.equal(t.updates.at(-1).scrollAnchor,anchor,'repeated shortcut must retrigger scroll-into-view');
 }
 t.page.openCatalog();assert.equal(t.page.data.catalogOpen,true);assert.equal(t.page.data.models.length,5);assert.equal(t.routes.length,0);
});
console.log(`${passed} rebuilt home shell behavior scenarios passed.`);
