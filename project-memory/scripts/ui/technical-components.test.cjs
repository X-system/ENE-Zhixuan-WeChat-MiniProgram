// Real shared-component events and page state. Native layout is checked separately.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {machines}=require(path.join(root,'utils/data'));
const {detailFor,definitions}=require(path.join(root,'utils/spec-details'));
const {createHome,event}=require('./showroom-harness.cjs');
function component(name,properties={},withNextTick=true){
 let def;const pending=[],events=[],updates=[];
 const wx=withNextTick?{nextTick:fn=>pending.push(fn)}:{};
 vm.runInNewContext(read('components/'+name+'/index.js'),{Component:d=>{def=d},wx,require:p=>require(path.resolve(root,'components',name,p))});
 const defaults=Object.fromEntries(Object.entries(def.properties).map(([key,value])=>[key,structuredClone(value.value)]));
 const instance={...def.methods,properties:{...defaults,...properties},data:structuredClone(def.data||{}),
  setData(patch){updates.push(structuredClone(patch));Object.assign(this.data,patch)},
  triggerEvent(name,detail){events.push({name,detail:detail===undefined?undefined:JSON.parse(JSON.stringify(detail))})}};
 def.lifetimes?.attached?.call(instance);
 return {instance,def,events,updates,pending,flush(){while(pending.length)pending.shift()()},detach(){def.lifetimes?.detached?.call(instance)}};
}
let passed=0;function test(name,body){body();passed++;console.log('PASS',name)}

test('reused parameter component refreshes display spacing without changing values, units or detail data',()=>{
 const c=component('technical-grid',{specs:machines[0].specs});
 for(const machine of machines){
  const before=JSON.stringify(machine.specs);
  c.instance.properties.specs=machine.specs;c.def.observers.specs.call(c.instance,machine.specs);
  assert.equal(c.instance.data.valueLabels.length,machine.specs.length);
  machine.specs.forEach((spec,index)=>{
   assert.equal(c.instance.data.valueLabels[index].replace(/\s/g,''),spec[1].replace(/\s/g,''),'display cannot lose a numeral, separator or unit');
   c.instance.select(event({id:spec[2]}));
   assert.equal(detailFor(spec).value,spec[1],'detail keeps the original engineering string');
  });
  assert.equal(JSON.stringify(machine.specs),before);
 }
 c.def.observers.specs.call(c.instance,[]);assert.equal(c.instance.data.valueLabels.length,0,'empty/replaced data cannot retain the previous model labels');
});

test('every displayed machine parameter emits its own stable id and has an existing semantic icon',()=>{
 assert.equal(machines.length,16);
 for(const machine of machines){
  assert.equal(machine.specs.length,11);
  const c=component('technical-grid',{specs:machine.specs});
  const before=JSON.stringify(machine.specs);
  for(const spec of machine.specs){
   c.instance.select(event({id:spec[2]}));
   assert.deepEqual(c.events.at(-1),{name:'specselect',detail:{id:spec[2]}});
   const icon=path.join(root,'assets/icons/spec-'+spec[2]+'.png');
   assert.ok(fs.statSync(icon).size>0,'missing icon for '+spec[2]);
   assert.equal(detailFor(spec).value,spec[1]);
   assert.ok(detailFor(spec).meaning&&detailFor(spec).selection&&detailFor(spec).caution);
  }
  assert.equal(c.events.length,11);assert.equal(JSON.stringify(machine.specs),before,'presentation cannot mutate specifications');
  for(const id of ['missing','',undefined,null,'__proto__'])c.instance.select(event({id}));
  assert.equal(c.events.length,11,'invalid card cannot emit another parameter');
 }
 const empty=component('technical-grid');empty.instance.select(event({id:'clamp'}));assert.equal(empty.events.length,0);
});

test('the full grid is persistent with a final odd card spanning both columns and readable labels',()=>{
 const wxml=read('components/technical-grid/index.wxml'),css=read('components/technical-grid/index.wxss');
 assert.match(wxml,/wx:for="{{specs}}"/);assert.ok(!wxml.includes('wx:if'),'all parameters stay mounted');
 assert.match(wxml,/index===specs.length-1 && specs.length%2===1\?'parameter-wide'/);
 assert.match(css,/\.technical-grid\{[^}]*grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(css,/\.parameter-wide\{grid-column:1 \/ -1/);
 assert.match(css,/\.parameter-name\{[^}]*font-size:14px/);
 assert.match(wxml,/aria-label="{{item\[0\]}}，{{item\[1\]}}，查看参数详情"/);
 const page=read('pages/configure/index.wxml');
 assert.ok(!page.includes('technicalOpen')&&!page.includes('toggleTechnical'),'parameter disclosure cannot return');
 assert.ok(!page.includes('r6-application-scroll\"'),'parameter chapter cannot be nested in an industry scroller');
 assert.ok(wxml.includes('class=\"parameter-content\"'),'component owns a dedicated padded inner surface');
 assert.ok(!/\.r6-config\s+button\s*\{/.test(read('pages/configure/index.wxss')),'page-wide button reset must not erase child-component geometry');
 assert.equal((page.match(/<technical-grid\b/g)||[]).length,1,'four steps share one unconditional parameter section');
 assert.match(page,/<view[^>]*class="r6-parameters-section"/);
});

test('pause and close emit controlled events while replay restarts mounted geometry and resumes a paused demo',()=>{
 const detail=detailFor(machines[0].specs[0]),c=component('spec-detail',{detail,paused:true});
 c.instance.toggle();assert.equal(c.events.at(-1).name,'toggle');
 c.events.length=0;c.instance.replay();
 assert.equal(c.instance.data.mounted,false);assert.equal(c.events.length,1);assert.equal(c.events[0].name,'toggle','replay resumes paused parent state');
 assert.equal(c.pending.length,1);c.flush();assert.equal(c.instance.data.mounted,true);
 assert.equal(c.instance.properties.detail,detail,'replay must keep the selected real parameter');
 c.instance.close();assert.equal(c.events.at(-1).name,'close');
 const playing=component('spec-detail',{detail,paused:false});playing.instance.replay();playing.flush();
 assert.equal(playing.events.length,0,'already playing replay cannot pause the parent');
});

test('reduced motion suppresses replay/toggle and detached nextTick cannot remount an old animation',()=>{
 const c=component('spec-detail',{reducedMotion:true});c.instance.toggle();c.instance.replay();
 assert.equal(c.events.length,0);assert.equal(c.updates.length,0);assert.equal(c.pending.length,0);
 const detached=component('spec-detail');detached.instance.replay();assert.equal(detached.instance.data.mounted,false);
 detached.detach();const count=detached.updates.length;detached.flush();
 assert.equal(detached.updates.length,count,'queued replay cannot write to detached component');
 assert.equal(detached.instance.data.mounted,false);
 const fallback=component('spec-detail',{},false);fallback.instance.replay();assert.equal(fallback.instance.data.mounted,true);
});

test('parameter changes reset the detail scroll intent without modifying parameter data',()=>{
 const detail=detailFor(machines[0].specs[2]),c=component('spec-detail',{detail});
 c.instance.data.scrollTop=300;c.def.observers['detail.id'].call(c.instance);
 assert.equal(c.instance.data.scrollTop,0);assert.equal(c.instance.properties.detail,detail);
});

test('all home model parameters open exact values without routing or replacing the selected model',()=>{
 for(const machine of machines){
  const t=createHome();t.page.selectSeries(event({value:machine.series}));t.page.openModelDetail(event({id:machine.id}));
  const shown=t.page.data.modelDetail;assert.equal(shown.id,machine.id);
  for(const spec of machine.specs){
   t.page.openTechnicalSpec({detail:{id:spec[2]}});
   assert.equal(t.page.data.specDetail.id,spec[2]);assert.equal(t.page.data.specDetail.value,spec[1]);
   assert.equal(t.page.data.modelDetail,shown);assert.equal(t.routes.length,0);assert.equal(t.app.globalData.selectedMachine,null);
   t.page.toggleTechnicalDemo();assert.equal(t.page.data.demoPaused,true);
   t.page.closeTechnicalSpec();assert.equal(t.page.data.specDetail,null);assert.equal(t.page.data.modelDetail,shown);
  }
  t.page.openTechnicalSpec({detail:{id:'bad'}});assert.equal(t.page.data.specDetail,null);
 }
});

test('home parameter overlay closes on hide, model close and tab changes; reduced motion stays paused',()=>{
 const t=createHome({seed:{'ene-reduced-motion':true}});
 const open=()=>{t.page.openModelDetail(event({id:machines[0].id}));t.page.openTechnicalSpec({detail:{id:machines[0].specs[0][2]}})};
 open();assert.equal(t.page.data.demoPaused,true);t.page.toggleTechnicalDemo();assert.equal(t.page.data.demoPaused,true);
 t.page.closeModelDetail();assert.equal(t.page.data.specDetail,null);assert.equal(t.page.data.modelDetail,null);
 open();t.page.onHide();assert.equal(t.page.data.specDetail,null);assert.equal(t.page.data.demoPaused,true);
 t.page.openTechnicalSpec({detail:{id:'clamp'}});assert.equal(t.page.data.specDetail,null,'hidden page cannot reopen detail');
 t.page.onShow();open();t.page.setTab(1);assert.equal(t.page.data.specDetail,null);assert.equal(t.page.data.demoPaused,true);
});

test('detail content has explicit readable sizing, full native modal clearance and pause/reduced-motion contracts',()=>{
 const css=read('components/spec-detail/index.wxss'),wxml=read('components/spec-detail/index.wxml');
 assert.match(css,/\.explanation-body\{[^}]*font-size:16px/);assert.match(css,/\.detail-title\{[^}]*font-size:25px/);
 assert.match(css,/\.detail-value\{[^}]*font-size:22px/);assert.match(css,/\.detail-close\{[^}]*width:44px;[^}]*height:44px/);
 assert.match(css,/max-height:calc\(100vh - 96px\)/);assert.match(css,/\.demo-paused view,\.demo-paused text\{animation-play-state:paused!important/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)[^}]*animation:none!important/);
 assert.match(wxml,/class="parameter-mask" bindtap="close" catchtouchmove="stop"/);
 assert.match(wxml,/class="detail-scroll" scroll-y enhanced bounces="{{false}}"/);
 for(const field of ['meaning','selection','caution','demoLabel'])assert.ok(wxml.includes('{{detail.'+field+'}}'),'lost explanation field '+field);
 for(const id of Object.keys(definitions))assert.ok(css.includes('.kind-'+id)||['clamp','spacing','ejector','power','dimension','weight'].includes(id));
});
console.log(passed+' shared technical component and model-detail scenarios passed.');
