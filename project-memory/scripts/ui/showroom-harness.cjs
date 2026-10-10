// Deterministic VM harness for real page logic. No WeChat renderer is simulated.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..');
function createHome({seed={},query={},rootDir=root,viewport={width:375,height:812}}={}) {
 let definition,time=0,nextTimer=0;
 const timers=new Map(),routes=[],toasts=[],modals=[],updates=[],queries=[],navigationColors=[];
 const storage=structuredClone(seed),app={globalData:{layout:{},selectedMachine:null,shellTab:null}};
 const windowInfo=()=>({windowWidth:viewport.width,windowHeight:viewport.height,statusBarHeight:44,safeArea:{top:44,bottom:viewport.height-34,left:0,right:viewport.width,width:viewport.width,height:viewport.height-78}});
 const wx={
  getStorageSync:key=>storage[key],setStorageSync:(key,value)=>{storage[key]=structuredClone(value)},removeStorageSync:key=>{delete storage[key]},
  getWindowInfo:windowInfo,
  getMenuButtonBoundingClientRect:()=>({top:50,bottom:82,left:viewport.width-105,width:90,height:32}),
  navigateTo:options=>routes.push(options),reLaunch:options=>routes.push(options),navigateBack:options=>routes.push(options),
  showToast:options=>toasts.push(options),showModal:options=>modals.push(options),
  setNavigationBarColor:options=>navigationColors.push(options),
  createSelectorQuery:()=>({in(){return this},select(){return this},selectAll(){return this},boundingClientRect(cb){if(cb)queries.push(cb);return this},fields(){return this},exec(cb){if(cb)cb([])}}),
  createIntersectionObserver:()=>({relativeTo(){return this},relativeToViewport(){return this},observe(){return this},disconnect(){}}),
  nextTick:fn=>fn(),getSystemInfoSync:windowInfo,pageScrollTo(){}
 };
 const layoutContext={wx,module:{exports:{}}};
 vm.runInNewContext(fs.readFileSync(path.join(rootDir,'utils/layout.js'),'utf8'),layoutContext);
 const layout={};
 const getLayout=()=>Object.assign(layout,layoutContext.module.exports.getLayout());
 getLayout();
 vm.runInNewContext(fs.readFileSync(path.join(rootDir,'pages/home/index.js'),'utf8'),{
  require:name=>name.endsWith('/haptic')?{tap(){},success(){}}:name.endsWith('/layout')?{getLayout}:name.endsWith('/glass')?{getGlassTier:()=>'lite'}:require(path.resolve(rootDir,'pages/home',name)),
  wx,getApp:()=>app,Page:value=>{definition=value},setTimeout:(fn,delay)=>{const id=++nextTimer;timers.set(id,{at:time+delay,fn});return id},clearTimeout:id=>timers.delete(id),Math,console
 },{filename:'pages/home/index.js'});
 const page={...definition,data:structuredClone(definition.data),setData(patch,callback){updates.push(patch);for(const[key,value]of Object.entries(patch)){const parts=key.replace(/\[(\d+)\]/g,'.$1').split('.');let target=this.data;while(parts.length>1){const key=parts.shift();if(target[key]===undefined)target[key]={};target=target[key]}target[parts[0]]=value}if(callback)callback()}};
 function advance(ms){const end=time+ms;let remaining=2000;while(true){const due=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;if(remaining--===0)throw Error('Unbounded timer loop');timers.delete(due[0]);time=due[1].at;due[1].fn()}time=end}
 page.onLoad(query);page.onShow();
 return {page,app,wx,layout,viewport,storage,routes,toasts,modals,updates,queries,timers,advance,navigationColors};
}
module.exports={createHome,event:dataset=>({currentTarget:{dataset}})};
