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
 t.page.openCartItem(event({key}));t.advance(220);t.page.openCartItem(event({key}));t.advance(220);assert.equal(t.routes.length,1);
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
 assert.equal(t.page.data.draft.machineId,machines[2].id);t.page.resumeDraft();t.advance(220);assert.equal(t.routes.length,1);assert.equal(t.app.globalData.selectedMachine.id,machines[2].id);
 assert.deepEqual(t.storage['ene-config-draft'],draft);
 const invalid=setup({seed:{'ene-config-draft':{machineId:'missing'}}});assert.equal(invalid.page.data.draft,null);invalid.page.resumeDraft();assert.equal(invalid.routes.length,0);
});
test('parts filter and details select actual mapped parts, invalid keys are inert',()=>{
 const t=setup();t.page.filterParts(event({value:'锁模机构'}));assert.ok(t.page.data.visibleParts.length>0);assert.ok(t.page.data.visibleParts.every(p=>p.category==='锁模机构'));
 const part=t.page.data.visibleParts[0];t.page.openPart(event({id:part.id}));assert.equal(t.page.data.partDetail.id,part.id);t.page.closePart();assert.equal(t.page.data.partDetail,null);
 t.page.openPart(event({id:'missing'}));assert.equal(t.page.data.partDetail,null);t.page.filterParts(event({value:'全部'}));assert.equal(t.page.data.visibleParts.length,t.page.data.parts.length);
});
test('R6 image and actions leave the next chapter visible and stay clear of the accepted dock',()=>{
 const t=setup({viewport:{width:320,height:640}});t.page.selectSeries(event({value:'MA'}));
 for(const viewport of [{width:320,height:640},{width:320,height:740},{width:350,height:740},{width:393,height:852}]){
  Object.assign(t.viewport,viewport);t.page.onResize();const data=t.page.data;
  assert.equal(data.layout.windowWidth,viewport.width);
  assert.equal(data.showroomContentTop,data.layout.contentTop,'series uses native header band without another row');
  assert.deepEqual(Array.from(data.seriesList,item=>item.label),['单缸注塑机','双缸注塑机','电动机']);
  assert.deepEqual(Array.from(data.seriesList,item=>item.signature),['EA','MA','EV']);
  assert.ok(data.heroHeight<viewport.height-100,'first screen must reveal the following independent chapter');
  assert.ok(data.heroMediaHeight>=viewport.height*.5&&data.heroMediaHeight<=viewport.height*.68,'product visual occupies a large part, not all of the screen');
  assert.ok(data.heroMediaHeight+24+46<=t.page._dockNavTop-12,'both primary actions must remain above navigation on short phones');
  assert.ok(data.heroHeadingTop>=data.layout.contentTop,'product title clears native header');
  assert.ok(data.heroHeadingTop+65<data.heroMediaHeight-67,'product heading and specification row cannot overlap');
  // Approved asset is 3:4, with reviewed machine bounds x=.025..985,y=.385..76.
  // aspectFill may remove only ceiling/floor, not the actual machine body.
  const imageHeight=viewport.width*4/3,crop=(imageHeight-data.heroMediaHeight)/2;
  const machine={left:viewport.width*.025,right:viewport.width*.985,top:imageHeight*.385-crop,bottom:imageHeight*.76-crop};
  assert.ok(machine.left>=0&&machine.right<=viewport.width&&machine.top>=0&&machine.bottom<data.heroMediaHeight-67,'machine stays complete above specifications');
  assert.equal(data.compactHero,viewport.height<720);assert.equal(data.seriesId,'MA');assert.equal(data.models.length,11);
 }
 assert.ok(t.navigationColors.length,'native chrome color should be set');
 assert.ok(t.navigationColors.every(color=>color.frontColor==='#000000'&&color.backgroundColor==='#ffffff'),'native chrome stays light');
});
test('series choices stay grouped at the left and clear changing native menu geometry',()=>{
 const t=setup();
 for(const viewport of [{width:320,height:640},{width:350,height:740},{width:375,height:812},{width:393,height:852},{width:430,height:932},{width:768,height:1024}]){
  Object.assign(t.viewport,viewport);
  for(const capsuleWidth of [90,110]){
   const capsule={top:50,left:viewport.width-capsuleWidth-15,width:capsuleWidth,height:32};
   t.wx.getMenuButtonBoundingClientRect=()=>capsule;t.page.onResize();
   const d=t.page.data,groupWidth=d.seriesWidths.reduce((sum,width)=>sum+width,0)+d.seriesGap*2;
   assert.ok(d.seriesWidths[0]>=62&&d.seriesWidths[1]>=62&&d.seriesWidths[2]>=44,'full labels and ordinary letters keep separate usable slots');
   assert.ok(d.seriesWidths[0]<=82&&d.seriesGap<=10,'entries stay grouped');
   assert.ok(d.seriesLabelFontSize>=11&&d.seriesLabelFontSize<=13,'Chinese labels are enlarged within the real native-safe width');
   assert.ok(d.seriesLabelFontSize*5+d.seriesTextInset*2<=d.seriesWidths[0],'complete Chinese label includes true left/right insets');
   assert.equal(d.seriesOffsets[2],d.seriesWidths[0]+d.seriesWidths[1]+d.seriesGap*2,'cursor uses the unequal slots');
   assert.ok(d.seriesSignatureFontSize>=20&&d.seriesSignatureFontSize<=22,'ordinary English signatures are refined without shrinking their touch targets');
   assert.ok(d.layout.headerLeft+groupWidth<=capsule.left-10,'EV touch slot clears the actual native capsule');
   assert.equal(d.layout.headerTop,capsule.top,'choices remain in the same native navigation band');
   for(const id of ['EA','MA','EL']){t.page.selectSeries(event({value:id}));assert.equal(t.page.data.seriesId,id)}
  }
 }
 t.wx.getMenuButtonBoundingClientRect=()=>({left:0,top:0,width:0,height:0});t.page.onResize();
 const d=t.page.data;assert.ok(d.layout.headerLeft+d.seriesWidths.reduce((sum,width)=>sum+width,0)+d.seriesGap*2<=d.layout.windowWidth-d.layout.headerRight,'missing menu geometry retains the reserved fallback area');
});
test('campaign shortcuts target sections and parameter entry opens the real model catalog',()=>{
 const t=setup();for(const [action,anchor] of [['scrollToModels','models'],['exploreDetails','engineering'],['exploreApplications','applications']]){
  t.page[action]();assert.equal(t.page.data.scrollAnchor,anchor);t.page[action]();
  assert.equal(t.updates.at(-2).scrollAnchor,'');assert.equal(t.updates.at(-1).scrollAnchor,anchor,'repeated shortcut must retrigger scroll-into-view');
 }
 t.page.openCatalog();assert.equal(t.page.data.catalogOpen,true);assert.equal(t.page.data.models.length,5);assert.equal(t.routes.length,0);
});
test('rapid series taps keep the latest destination despite late native change and finish events',()=>{
 const t=setup();
 t.page.selectSeries(event({value:'MA'}));assert.equal(t.page.data.seriesInputLocked,true);
 t.page.selectSeries(event({value:'EL'}));assert.equal(t.page.data.seriesIndex,2);
 t.page.onSeriesSwipe({detail:{current:1,source:''}});
 t.page.onSeriesAnimationFinish({detail:{current:1,source:''}});
 assert.equal(t.page.data.seriesId,'EL');assert.equal(t.page.data.models.length,0);assert.equal(t.page.data.seriesInputLocked,true);
 t.page.selectSeries(event({value:'EA'}));assert.equal(t.page.data.seriesIndex,0);
 t.page.onSeriesAnimationFinish({detail:{current:2,source:''}});assert.equal(t.page.data.seriesInputLocked,true);
 t.page.onSeriesAnimationFinish({detail:{current:0,source:''}});assert.equal(t.page.data.seriesInputLocked,false);
 assert.equal(t.page._seriesIntentIndex,null);assert.equal(t.page._seriesMotionTimer,null);
 t.advance(1500);assert.equal(t.page.data.seriesId,'EA');assert.equal(t.page.data.models.length,5);
 t.page.selectSeries(event({value:'MA'}));assert.equal(t.page.data.seriesInputLocked,true);
 t.page.onSeriesSwipe({detail:{current:2,source:'touch'}});
 assert.equal(t.page.data.seriesId,'EL','a gesture already in flight before a tap remains aligned with the final native page');
 assert.equal(t.page.data.seriesInputLocked,false);assert.equal(t.page._seriesMotionTimer,null);
 t.advance(1000);assert.equal(t.page.data.seriesId,'EL');assert.equal(t.page.data.seriesIndex,2);
});
test('native gestures switch full pages and each outgoing scroll event retains its true owner',()=>{
 const t=setup();
 const scroll=(series,top)=>t.page.onShellScroll({currentTarget:{dataset:{tab:0,series}},detail:{scrollTop:top}});
 scroll('EA',230);t.page.onSeriesSwipe({detail:{current:1,source:'touch'}});
 assert.equal(t.page.data.seriesId,'MA');assert.equal(t.page.data.models.length,11);
 scroll('MA',490);const before=t.page.data.dockRect.y;
 scroll('EA',250);assert.equal(t.page._seriesScroll.EA,250);assert.equal(t.page._seriesScroll.MA,490);
 assert.equal(t.page.data.dockRect.y,before,'late scroll from an outgoing pane cannot move active glass geometry');
 t.page.selectSeries(event({value:'EA'}));assert.equal(t.page.data.scrollTop,250);assert.equal(t.page.data.seriesPages[0].scrollTop,250);
 t.page.onSeriesAnimationFinish({detail:{current:0,source:''}});
 t.page.exploreDetails();assert.equal(t.page.data.seriesPages[0].scrollAnchor,'EA-engineering');
 assert.equal(t.page.data.seriesPages[1].scrollAnchor,'','anchors belong to one native scroller');
 t.page.onSeriesSwipe({detail:{current:9,source:'touch'}});t.page.onSeriesSwipe({detail:{current:1,source:'autoplay'}});assert.equal(t.page.data.seriesId,'EA');
});
test('series gesture guard releases on missing finish, hide, resize, tab change and reduced motion',()=>{
 const t=setup();t.page.selectSeries(event({value:'MA'}));t.advance(640);assert.equal(t.page.data.seriesInputLocked,false);
 t.page.selectSeries(event({value:'EA'}));t.page.onHide();const count=t.updates.length;t.advance(1000);
 assert.equal(t.updates.length,count,'hidden pages must not receive a delayed transition mutation');assert.equal(t.page._seriesMotionTimer,null);
 t.page.onShow();t.page.selectSeries(event({value:'MA'}));t.page.onResize();assert.equal(t.page.data.seriesInputLocked,false);assert.equal(t.page._seriesMotionTimer,null);
 t.page.selectSeries(event({value:'EA'}));t.page.setTab(2);assert.equal(t.page.data.seriesInputLocked,false);assert.equal(t.page._seriesMotionTimer,null);
 t.page.onSeriesSwipe({detail:{current:1,source:'touch'}});assert.equal(t.page.data.seriesId,'EA','hidden series cannot accept gesture events');
 t.page.setTab(0);t.storage['ene-reduced-motion']=true;t.page.onShow();t.page.selectSeries(event({value:'MA'}));
 assert.equal(t.page.data.seriesId,'MA');assert.equal(t.page.data.seriesInputLocked,false);assert.equal(t.page._seriesIntentIndex,null);assert.equal(t.page._seriesMotionTimer,null);
 t.page.onUnload();t.advance(1000);assert.equal(t.page.data.seriesId,'MA');
});
test('a series change invalidates old dock measurements and queries only the selected native page',()=>{
 const t=setup(),pending=[],painted=[],selectors=[];
 t.wx.createSelectorQuery=()=>({in(){return this},selectAll(selector){selectors.push(selector);return this},fields(){return this},exec(callback){pending.push(callback)}});
 t.page.selectComponent=()=>({setPageBand(items){painted.push(items)}});
 t.page.syncGlassBand();const old=pending.shift();t.page.selectSeries(event({value:'MA'}));
 old([[{left:0,top:700,width:100,height:40,dataset:{glassText:'EA stale'}}]]);assert.equal(painted.length,0);
 t.page.syncGlassBand();pending.shift()([[{left:0,top:700,width:100,height:40,dataset:{glassText:'MA current'}}]]);
 assert.equal(painted.length,1);assert.equal(painted[0][0].text,'MA current');
 assert.ok(selectors.every(selector=>selector==='.pane-active .series-page-current .glass-refract-source'));
 t.page.setTab(1);t.page.syncGlassBand();assert.equal(selectors.at(-1),'.pane-active .glass-refract-source');
});
test('ordinary readable series names remain real text and all labels survive narrow capsule geometry',()=>{
 const t=setup({viewport:{width:320,height:640}});
 assert.deepEqual(Array.from(t.page.data.seriesList,item=>item.signature),['EA','MA','EV']);
 assert.ok(t.page.data.seriesList.every(item=>!item.wordmark),'series names must not be replaced by abstract image glyphs');
 const narrowFont=t.page.data.seriesLabelFontSize;
 Object.assign(t.viewport,{width:430,height:932});t.page.onResize();
 assert.ok(t.page.data.seriesLabelFontSize>=narrowFont,'available header width improves caption size instead of adding decoration');
 const markup=fs.readFileSync(path.join(root,'pages/home/index.wxml'),'utf8');
 assert.match(markup,/<button wx:for="{{seriesList}}"[^>]*hover-class="series-pressed"/);
 assert.match(markup,/<text class="series-signature"[^>]*>{{item.signature}}<\/text>/);
 assert.ok(!markup.includes('item.wordmark'),'normal English letters must remain available without image loading');
});
console.log(`${passed} rebuilt home shell behavior scenarios passed.`);
