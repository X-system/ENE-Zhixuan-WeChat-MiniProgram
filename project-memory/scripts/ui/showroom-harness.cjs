// Deterministic VM harness for real page logic. No WeChat renderer is simulated.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..');
function createHome({seed={},query={},rootDir=root}={}) {
 let definition,time=0,nextTimer=0;
 const timers=new Map(),routes=[],toasts=[],modals=[],updates=[],queries=[];
 const storage=structuredClone(seed),app={globalData:{layout:{},selectedMachine:null,shellTab:null}};
 const layout={headerLeft:12,headerRight:108,headerTop:50,headerHeight:32,contentTop:100,windowWidth:375,windowHeight:812,statusBarHeight:44};
 const wx={
  getStorageSync:key=>storage[key],setStorageSync:(key,value)=>{storage[key]=structuredClone(value)},removeStorageSync:key=>{delete storage[key]},
  getWindowInfo:()=>({windowWidth:375,windowHeight:812,statusBarHeight:44,safeArea:{top:44,bottom:778,left:0,right:375,width:375,height:734}}),
  getMenuButtonBoundingClientRect:()=>({top:50,bottom:82,left:270,width:90,height:32}),
  navigateTo:options=>routes.push(options),reLaunch:options=>routes.push(options),navigateBack:options=>routes.push(options),
  showToast:options=>toasts.push(options),showModal:options=>modals.push(options),
  createSelectorQuery:()=>({in(){return this},select(){return this},selectAll(){return this},boundingClientRect(cb){if(cb)queries.push(cb);return this},fields(){return this},exec(cb){if(cb)cb([])}}),
  createIntersectionObserver:()=>({relativeTo(){return this},relativeToViewport(){return this},observe(){return this},disconnect(){}}),
  nextTick:fn=>fn(),getSystemInfoSync:()=>({windowWidth:375,windowHeight:812,statusBarHeight:44}),pageScrollTo(){}
 };
 vm.runInNewContext(fs.readFileSync(path.join(rootDir,'pages/home/index.js'),'utf8'),{
  require:name=>name.endsWith('/haptic')?{tap(){},success(){}}:name.endsWith('/layout')?{getLayout:()=>layout}:name.endsWith('/glass')?{getGlassTier:()=>'lite'}:require(path.resolve(rootDir,'pages/home',name)),
  wx,getApp:()=>app,Page:value=>{definition=value},setTimeout:(fn,delay)=>{const id=++nextTimer;timers.set(id,{at:time+delay,fn});return id},clearTimeout:id=>timers.delete(id),Math,console
 },{filename:'pages/home/index.js'});
 const page={...definition,data:structuredClone(definition.data),setData(patch,callback){updates.push(patch);for(const[key,value]of Object.entries(patch)){const parts=key.replace(/\[(\d+)\]/g,'.$1').split('.');let target=this.data;while(parts.length>1){const key=parts.shift();if(target[key]===undefined)target[key]={};target=target[key]}target[parts[0]]=value}if(callback)callback()}};
 function advance(ms){const end=time+ms;let remaining=2000;while(true){const due=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;if(remaining--===0)throw Error('Unbounded timer loop');timers.delete(due[0]);time=due[1].at;due[1].fn()}time=end}
 page.onLoad(query);page.onShow();
 return {page,app,wx,layout,storage,routes,toasts,modals,updates,queries,timers,advance};
}
module.exports={createHome,event:dataset=>({currentTarget:{dataset}})};
