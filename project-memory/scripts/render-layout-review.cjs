// Real WXML + WXSS converted to a browser layout approximation.
// NOT a WeChat runtime, WebGL dock proof, image-load performance test or device test.
// The liquid-dock component intentionally renders its production fallback here.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),out=process.argv[2];
if(!out)throw Error('Output directory required');
fs.mkdirSync(out,{recursive:true});
const width=Number(process.env.REVIEW_WIDTH||393),height=Number(process.env.REVIEW_HEIGHT||852),scale=width/750;
const windowInfo={windowWidth:width,windowHeight:height,statusBarHeight:44,safeArea:{bottom:height-22}};
const nativeCapsule={left:width-103,top:50,width:90,height:32};
const layoutContext={wx:{getWindowInfo:()=>windowInfo,getMenuButtonBoundingClientRect:()=>nativeCapsule},module:{exports:{}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'utils/layout.js'),'utf8'),layoutContext);
const layout={...layoutContext.module.exports.getLayout(),windowHeight:height};
const {machines}=require(path.join(root,'utils/data.js'));
const reviewMachine=machines.find(machine=>machine.id===(process.env.REVIEW_MACHINE||'EA168'))||machines[0];
const example={key:'review-example',machine:reviewMachine,screw:reviewMachine.screws[0][0],shot:reviewMachine.screws[0][1],application:'眼镜',materials:['PC','PMMA'],materialSummary:'PC · PMMA',materialsText:'PC · 聚碳酸酯 / PMMA · 亚克力',other:'',quantity:1};
function state(page,overrides={},invoke){
 let def;const app={globalData:{layout,selectedMachine:reviewMachine,shellTab:null}};
 const storage={'ene-cart':[example]};
 const wx={getStorageSync:key=>storage[key],setStorageSync:(key,value)=>{storage[key]=value},
  getWindowInfo:()=>windowInfo,
  getMenuButtonBoundingClientRect:()=>nativeCapsule,
  createSelectorQuery:()=>({in(){return this},select(){return this},selectAll(){return this},boundingClientRect(){return this},fields(){return this},exec(){}}),
  createIntersectionObserver:()=>({relativeTo(){return this},relativeToViewport(){return this},observe(){return this},disconnect(){}}),nextTick:fn=>fn()};
 vm.runInNewContext(fs.readFileSync(path.join(root,`pages/${page}/index.js`),'utf8'),{
  Page:d=>{def=d},getApp:()=>app,wx,require:p=>p.endsWith('/layout')?{getLayout:()=>layout}:p.endsWith('/glass')?{getGlassTier:()=>'standard'}:p.endsWith('/haptic')?{tap(){},success(){}}:require(path.resolve(root,'pages',page,p)),
  setTimeout:()=>0,clearTimeout(){},console});
 const instance={...def,data:structuredClone(def.data),setData(patch,cb){for(const[key,v]of Object.entries(patch)){const parts=key.replace(/\[(\d+)\]/g,'.$1').split('.');let target=this.data;while(parts.length>1){const part=parts.shift();target=target[part]||(target[part]={})}target[parts[0]]=v}if(cb)cb()}};
 if(instance.onLoad)instance.onLoad({});if(instance.onShow)instance.onShow();
 // Apply a tab through real page logic before visual/modal overrides so backdrop state is current.
 if(page==='home'&&Number.isInteger(overrides.activeTab)&&instance.setTab)instance.setTab(overrides.activeTab);
 if(invoke)invoke(instance);
 if(page==='configure'){instance.setData(overrides);instance.syncProgress();instance.setData({selectedCodes:Object.keys(instance.data.selected||{})})}return {...instance.data,glassTier:'standard',...overrides};
}
function parse(source){
 const expressions=[];const prepared=source.replace(/{{[\s\S]*?}}/g,expression=>{const id=expressions.push(expression)-1;return '__WXML_EXPR_'+id+'__'});const restore=text=>text.replace(/__WXML_EXPR_(\d+)__/g,(_,index)=>expressions[Number(index)]);
 const doc={children:[]},stack=[doc],pattern=/<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/g;
 for(const m of prepared.replace(/<!--[\s\S]*?-->/g,'').matchAll(pattern)){
  if(m[4]){stack.at(-1).children.push({text:restore(m[4])});continue}
  if(m[1]){if(stack.at(-1).tag!==m[2])throw Error('Tag mismatch '+m[2]);stack.pop();continue}
  const node={tag:m[2],attrs:{},children:[]};for(const a of m[3].matchAll(/([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g))node.attrs[a[1]]=restore(a[2]??a[3]??'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'");
  stack.at(-1).children.push(node);if(!m[3].trim().endsWith('/'))stack.push(node);
 }
 if(stack.length!==1)throw Error('Unclosed tags');return doc.children;
}
const evalExpr=(s,d)=>Function('d','with(d){return ('+s+')}')(d);
function value(s,d){const whole=s.match(/^{{([\s\S]*)}}$/);return whole&&!whole[1].includes('}}')?evalExpr(whole[1],d):s.replace(/{{([\s\S]*?)}}/g,(_,e)=>String(evalExpr(e,d)??''));}
const escape=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function children(nodes,d){
 let condition=false,chain=false;return nodes.map(n=>{
  if(n.text!==undefined)return escape(value(n.text,d));
  if('wx:for'in n.attrs){const list=value(n.attrs['wx:for'],d)||[];return list.map((item,index)=>{const attrs={...n.attrs};delete attrs['wx:for'];return children([{...n,attrs}],{...d,[n.attrs['wx:for-item']||'item']:item,[n.attrs['wx:for-index']||'index']:index})}).join('')}
  if('wx:if'in n.attrs){condition=!!value(n.attrs['wx:if'],d);chain=true;if(!condition)return ''}
  else if('wx:elif'in n.attrs){const show=!condition&&!!value(n.attrs['wx:elif'],d);condition=condition||show;if(!show)return ''}
  else if('wx:else'in n.attrs){if(chain&&condition)return '';condition=true}
  else {chain=false;condition=false}
  return render(n,d);
 }).join('');
}
const componentCache=new Map();
function component(name,props){
 const base=path.join(root,'components',name,'index');
 if(!fs.existsSync(base+'.js'))throw Error('Unregistered component '+name);
 if(!componentCache.has(name)){let def;vm.runInNewContext(fs.readFileSync(base+'.js','utf8'),{Component:d=>{def=d},require:p=>require(path.resolve(path.dirname(base),p)),Number,String,Boolean,Object,Array,console});componentCache.set(name,{def,nodes:parse(fs.readFileSync(base+'.wxml','utf8'))});}
 const{def,nodes}=componentCache.get(name),data={...structuredClone(def.data)};
 for(const[k,v]of Object.entries(def.properties||{}))data[k]=props[k]===''&&v.type===Boolean?true:props[k]??v.value;
 for(const[k,v]of Object.entries(props))data[k]=v===''&&def.properties?.[k]?.type===Boolean?true:v;
 if(name==='machine-demo'){def.observers['kind,series,diameter,industryIndex,specValue,machineName'].call({...def.methods,properties:data,setData:patch=>Object.assign(data,patch)});}
 if(name==='model-loading')def.observers.progress.call({setData:patch=>Object.assign(data,patch)},data.progress);
 if(name==='technical-grid')def.observers.specs.call({setData:patch=>Object.assign(data,patch)},data.specs);
 if(name==='liquid-dock'){
  data.ready=false;data.selected=props.active||0;data.canvasBottom=2;
  // Current navigation stays light on every page and photograph.
  // This converter does not execute the production canvas lifecycle.
  data.dark=false;
 }
 let html=children(nodes,data);if(name==='product-viewer')return html.replace('<div','<div data-review-product="'+data.series+'"');return name==='machine-demo'?html.replace('<div','<div data-review-kind="'+data.kind+'" data-review-series="'+data.series+'" data-review-diameter="'+data.diameter+'" data-review-industry="'+data.industryIndex+'" data-review-spec-value="'+escape(data.specValue||'')+'" data-review-machine-name="'+escape(data.machineName||'')+'"'):html;
}
function render(n,d){
 const tags={view:'div',text:'span',image:'img','scroll-view':'div',swiper:'div','swiper-item':'div',block:'div',switch:'input','direction-arrow':'span',canvas:'div'};
 const tag=tags[n.tag]||n.tag,attrs={};let isHidden=false;
 for(const[k,v]of Object.entries(n.attrs)){if(/^(wx:|bind|catch|hover|scroll|enhanced|indicator)/.test(k))continue;const actual=value(v,d);if(k==='hidden'){isHidden=!!actual;continue}attrs[k]=actual}
 if(isHidden)attrs.style=(attrs.style||'')+';display:none';
 if(n.tag==='page-meta')return `<style data-review-page-meta>body{${attrs['page-style']||''}}</style>`;
 if(['liquid-dock','technical-grid','spec-detail','machine-demo','product-viewer','model-loading'].includes(n.tag)){const html=component(n.tag,Object.fromEntries(Object.entries(attrs).map(([key,val])=>[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),val])));return n.tag==='model-loading'?'<div class="'+escape(attrs.class||'')+'" style="width:100%;height:100%">'+html+'</div>':html;}
 if(n.tag==='image'&&/^\/(?:assets|components)\//.test(attrs.src)){const asset=root+attrs.src;if(!fs.existsSync(asset))throw Error('Missing layout asset '+attrs.src);attrs.src='file://'+asset}
 if(n.tag==='image')attrs.style=(attrs.style||'')+';object-fit:'+(attrs.mode==='aspectFill'?'cover':'contain');
 if(n.tag==='scroll-view'){attrs.style=(attrs.style||'')+('scroll-y'in n.attrs?';overflow-y:auto':';overflow-x:auto');attrs['data-review-scroll']='true';}
 if(n.tag==='swiper'){attrs.class=(attrs.class||'')+' review-swiper';attrs['data-review-current']=Number(attrs.current)||0;}
 if(n.tag==='switch'){attrs.type='checkbox';if(value(n.attrs.checked||'',d))attrs.checked='checked';else delete attrs.checked;}
 if(n.tag==='block')attrs.style=(attrs.style||'')+';display:contents';
 const str=Object.entries(attrs).map(([k,v])=>` ${k}="${escape(String(v).replace(/(-?[\d.]+)rpx/g,(_,num)=>Number(num)*scale+'px'))}"`).join('');
 return `<${tag}${str}>`+(n.tag==='direction-arrow'?'↗':children(n.children,d))+(tag==='img'||tag==='input'?'':`</${tag}>`);
}
function css(file){return fs.readFileSync(file,'utf8').replace(/@import\s+"([^"]+)";/g,(_,p)=>css(path.resolve(path.dirname(file),p))).replace(/(-?[\d.]+)rpx/g,(_,n)=>Number(n)*scale+'px').replace(/(?<![\w.#-])page(?=\s*\{)/g,'body').replace(/env\(safe-area-inset-bottom\)/g,'22px').replace(/(?<![\w.#-])view(?=[\s>{.,:#])/g,'div').replace(/(?<![\w.#-])text(?=[\s>{.,:#])/g,'span').replace(/(?<![\w.#-])image(?=[\s>{.,:#])/g,'img');}
// Scene overrides and scroll targets are updated with the current showroom contract below.
const scenes=[
 {name:'01-home',page:'home',data:{activeTab:0}},
 {name:'01b-home-3d',page:'home',invoke:page=>page.toggleHero3D({currentTarget:{dataset:{value:'EA'}}})},
 {name:'02-accessories',page:'home',data:{activeTab:1}},
 {name:'03-wishlist',page:'home',data:{activeTab:2}},
 {name:'04-mine',page:'home',data:{activeTab:3}},
 {name:'00-device-overview',page:'configure',data:{step:0}},
 {name:'05-screw',page:'configure',data:{step:1}},
 {name:'05-screw-four',page:'configure',data:{step:1,machine:machines.at(-1),screws:machines.at(-1).screws.map(x=>x[0]),shots:machines.at(-1).screws.map(x=>x[1])},invoke:page=>page.setData({screwCardSize:page.screwCardSize(layout,4)})},
 {name:'06-industry',page:'configure',data:{step:2,completed:[true,false,false]}},
 {name:'07-material',page:'configure',data:{step:3,completed:[true,true,false],selected:{PC:true},selectedCount:1,selectedLabels:'PC'}},
 {name:'08-result',page:'configure',data:{step:4,completed:[true,true,true],selected:{PC:true},selectedCount:1,selectedLabels:'PC'}},
 {name:'09-settings',page:'settings'},
 {name:'10-cart-route',page:'cart'},
 {name:'11-products-route',page:'products'},
 {name:'12-home-ma',page:'home',invoke:page=>page.selectSeries({currentTarget:{dataset:{value:'MA'}}})},
 {name:'12b-home-ma-3d',page:'home',invoke:page=>{page.selectSeries({currentTarget:{dataset:{value:'MA'}}});page.toggleHero3D({currentTarget:{dataset:{value:'MA'}}})}},
 {name:'13-home-electric',page:'home',invoke:page=>page.selectSeries({currentTarget:{dataset:{value:'FE'}}})},
 {name:'13b-home-industry',page:'home',invoke:page=>page.selectSeries({currentTarget:{dataset:{value:'INDUSTRY'}}})},
 {name:'03b-wishlist-three',page:'home',data:{activeTab:2,cart:[example,{...example,key:'review-2',machine:machines[6],quantity:3},{...example,key:'review-3',materialsText:'PC · PMMA · PA66 · ABS · POM',other:'特定牌号需确认'}]}},
 {name:'14-home-models',page:'home',data:{headerDense:true,dockImage:''},scroll:{selector:'.r6-scroll[data-series="EA"]',anchor:'#EA-models'}},
 {name:'15-home-engineering',page:'home',data:{headerDense:true,dockImage:''},scroll:{selector:'.r6-scroll[data-series="EA"]',anchor:'#EA-engineering'}},
 {name:'16-home-login',page:'home',data:{activeTab:3,loginOpen:true}},
 {name:'17-part-detail',page:'home',data:{activeTab:1},invoke:page=>page.openPart({currentTarget:{dataset:{id:'injection'}}})},
 {name:'18-model-detail',page:'home',invoke:page=>page.openModelDetail({currentTarget:{dataset:{id:machines[0].id}}})},
 {name:'19-wishlist-empty',page:'home',data:{activeTab:2,cart:[]}},
 {name:'20-config-saved',page:'configure',data:{step:4,successOpen:true,selected:{PC:true},selectedCount:1,selectedLabels:'PC'}},
 {name:'21-industry-last',page:'configure',data:{step:2,completed:[true,false,false],industryIndex:5}},
 {name:'22-industry-specs',page:'configure',data:{step:2,completed:[true,false,false]},scroll:{page:true,anchor:'.r6-parameters-section'}}
];
for(const [index,spec] of reviewMachine.specs.entries())scenes.push({name:String(index+23)+'-spec-'+spec[2],page:'configure',data:{step:4,completed:[true,true,true]},invoke:page=>page.openSpec({currentTarget:{dataset:{spec:spec[2]}}})});
for(const kind of ['screw','industry','material'])scenes.push({name:'choice-'+kind,page:'configure',data:{step:4,completed:[true,true,true]},invoke:page=>page.openChoice({currentTarget:{dataset:{kind}}})});
const requestedScenes=process.env.REVIEW_SCENES?.split(',').map(name=>name.trim()).filter(Boolean);
if(requestedScenes?.some(name=>!scenes.some(scene=>scene.name===name)))throw Error('Unknown REVIEW_SCENES scene');
const selectedScenes=requestedScenes?scenes.filter(scene=>requestedScenes.includes(scene.name)):scenes;
for(const scene of selectedScenes){
 const {name,page}=scene,data=state(page,scene.data,scene.invoke),html=children(parse(fs.readFileSync(path.join(root,`pages/${page}/index.wxml`),'utf8')),data);
 const usesDock=JSON.parse(fs.readFileSync(path.join(root,`pages/${page}/index.json`),'utf8')).usingComponents?.['liquid-dock'];
 const dockCss=(usesDock?css(path.join(root,'components/liquid-dock/index.wxss')):'')+['technical-grid','spec-detail','product-viewer'].filter(name=>JSON.parse(fs.readFileSync(path.join(root,'pages',page,'index.json'),'utf8')).usingComponents?.[name]).map(name=>css(path.join(root,'components',name,'index.wxss'))).join('');
 const style=css(path.join(root,'components/model-loading/index.wxss'))+css(path.join(root,'components/machine-demo/index.wxss'))+css(path.join(root,'app.wxss'))+css(path.join(root,`pages/${page}/index.wxss`))+dockCss,target=path.join(out,name+'.html');
 const scrollScript=scene.scroll?scene.scroll.page?`<script>const anchor=document.querySelector(${JSON.stringify(scene.scroll.anchor)});if(anchor)window.scrollTo(0,anchor.getBoundingClientRect().top+scrollY-100);</script>`:`<script>const scroller=document.querySelector(${JSON.stringify(scene.scroll.selector)});${scene.scroll.bottom?'if(scroller)scroller.scrollTop=scroller.scrollHeight;':`const anchor=document.querySelector(${JSON.stringify(scene.scroll.anchor)});if(scroller&&anchor)scroller.scrollTop=anchor.getBoundingClientRect().top-scroller.getBoundingClientRect().top+scroller.scrollTop;`}</script>`:'';
 const swiperScript='<script>document.querySelectorAll(".review-swiper").forEach(el=>Array.from(el.children).forEach((child,index)=>child.style.display=index===Number(el.dataset.reviewCurrent)?"":"none"));</script>';
 const lightHeader=false; // The native capsule stays light over every backdrop.
 const capsule=page==='home'?`<aside id="review-native-capsule" aria-label="Simulated native WeChat capsule" style="position:fixed;left:${nativeCapsule.left}px;top:${nativeCapsule.top}px;width:${nativeCapsule.width}px;height:${nativeCapsule.height}px;z-index:200;border:1px solid ${lightHeader?'rgba(255,255,255,.28)':'rgba(20,30,25,.16)'};background:${lightHeader?'rgba(0,0,0,.1)':'rgba(255,255,255,.45)'};color:${lightHeader?'#fff':'#17221e'};border-radius:18px;display:flex;justify-content:space-evenly;align-items:center;font:700 15px sans-serif;pointer-events:none"><span>···</span><span style="width:1px;height:15px;background:currentColor;opacity:.2"></span><span style="font-size:18px">⊙</span></aside>`:'';
 fs.writeFileSync(target,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Browser approximation · ${name}</title><style>html,body{margin:0;padding:0;width:${width}px;min-height:${height}px}body{font-family:'Noto Sans CJK SC',sans-serif}div,span,img,input,button{box-sizing:border-box}img{display:inline-block}button{display:block;width:100%;border:0;outline:0}input{border:0;outline:0}.review-swiper>div{width:100%;height:100%}input[type=checkbox]{accent-color:#087f77}*{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important}</style><style>${style}</style>${html}${capsule}${swiperScript}${scrollScript}</html>`);
 if(process.env.CHROME_BIN)cp.execFileSync(process.env.CHROME_BIN,['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars',`--window-size=${width},${height}`,'--force-device-scale-factor=1','--virtual-time-budget=1200',`--screenshot=${path.join(out,name+'.png')}`,'file://'+target],{stdio:'pipe',timeout:60000});
 console.log('Layout approximation:',name);
}
fs.writeFileSync(path.join(out,'REVIEW-NOTES.txt'),`Real WXML/WXSS converted for browser layout review at ${width} × ${height}. Scenes: ${selectedScenes.map(scene=>scene.name).join(', ')}. Real utils/layout.js with simulated light native capsule fixture ${JSON.stringify(nativeCapsule)} drawn only for browser review. Not WeChat renderer. NAV-test01 uses its light static fallback in these images, matching the current light interface requirement. No production canvas lifecycle is simulated. See independent GLSL/component tests for glass material and forced-light decisions. Chinese font: Noto Sans CJK SC. No real-device motion/performance claim.\nNo DOM geometry is reported: Chrome's load-time viewport can differ from screenshot capture on narrow windows. Review the actual PNGs for overlap, clipping and anchor visibility.\n`);


