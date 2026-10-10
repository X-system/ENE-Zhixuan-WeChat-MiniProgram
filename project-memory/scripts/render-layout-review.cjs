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
const example={key:'review-example',machine:machines[0],screw:machines[0].screws[0][0],shot:machines[0].screws[0][1],application:'眼镜',materials:['PC','PMMA'],materialsText:'PC · 聚碳酸酯 / PMMA · 亚克力',other:'',quantity:1};
function state(page,overrides={},invoke){
 let def;const app={globalData:{layout,selectedMachine:machines[0],shellTab:null}};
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
 if(invoke)invoke(instance);
 return {...instance.data,glassTier:'standard',...overrides};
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
 for(const[k,v]of Object.entries(def.properties||{}))data[k]=props[k]??v.value;
 Object.assign(data,props);
 if(name==='liquid-dock'){
  data.ready=false;data.selected=props.active||0;data.canvasBottom=2;
  // This converter does not execute canvas/lifecycle luminance sampling.
  // The EA hero-visible scene deliberately uses its dark fallback theme fixture.
  data.dark=props['background-src']==='/assets/showroom/hero-ea.jpg';
 }
 return children(nodes,data);
}
function render(n,d){
 const tags={view:'div',text:'span',image:'img','scroll-view':'div',swiper:'div','swiper-item':'div',block:'div',switch:'input','direction-arrow':'span',canvas:'div'};
 const tag=tags[n.tag]||n.tag,attrs={};let isHidden=false;
 for(const[k,v]of Object.entries(n.attrs)){if(/^(wx:|bind|catch|hover|scroll|enhanced|indicator)/.test(k))continue;const actual=value(v,d);if(k==='hidden'){isHidden=!!actual;continue}attrs[k]=actual}
 if(isHidden)attrs.style=(attrs.style||'')+';display:none';
 if(n.tag==='liquid-dock')return component('liquid-dock',attrs);
 if(n.tag==='image'&&/^\/(?:assets|components)\//.test(attrs.src)){const asset=root+attrs.src;if(!fs.existsSync(asset))throw Error('Missing layout asset '+attrs.src);attrs.src='file://'+asset}
 if(n.tag==='image')attrs.style=(attrs.style||'')+';object-fit:'+(attrs.mode==='aspectFill'?'cover':'contain');
 if(n.tag==='scroll-view'){attrs.style=(attrs.style||'')+('scroll-y'in n.attrs?';overflow-y:auto':';overflow-x:auto');attrs['data-review-scroll']='true';}
 if(n.tag==='swiper')attrs.class=(attrs.class||'')+' review-swiper';
 if(n.tag==='switch'){attrs.type='checkbox';if(value(n.attrs.checked||'',d))attrs.checked='checked';else delete attrs.checked;}
 if(n.tag==='block')attrs.style=(attrs.style||'')+';display:contents';
 const str=Object.entries(attrs).map(([k,v])=>` ${k}="${escape(String(v).replace(/(-?[\d.]+)rpx/g,(_,num)=>Number(num)*scale+'px'))}"`).join('');
 return `<${tag}${str}>`+(n.tag==='direction-arrow'?'↗':children(n.children,d))+(tag==='img'||tag==='input'?'':`</${tag}>`);
}
function css(file){return fs.readFileSync(file,'utf8').replace(/@import\s+"([^"]+)";/g,(_,p)=>css(path.resolve(path.dirname(file),p))).replace(/(-?[\d.]+)rpx/g,(_,n)=>Number(n)*scale+'px').replace(/(?<![\w.#-])page(?=\s*\{)/g,'body').replace(/env\(safe-area-inset-bottom\)/g,'22px').replace(/(?<![\w.#-])view(?=[\s>{.,:#])/g,'div').replace(/(?<![\w.#-])text(?=[\s>{.,:#])/g,'span').replace(/(?<![\w.#-])image(?=[\s>{.,:#])/g,'img');}
// Scene overrides and scroll targets are updated with the current showroom contract below.
const scenes=[
 {name:'01-home',page:'home',data:{activeTab:0}},
 {name:'02-accessories',page:'home',data:{activeTab:1}},
 {name:'03-wishlist',page:'home',data:{activeTab:2}},
 {name:'04-mine',page:'home',data:{activeTab:3}},
 {name:'05-screw',page:'configure',data:{step:0}},
 {name:'06-industry',page:'configure',data:{step:1}},
 {name:'07-material',page:'configure',data:{step:2,selected:{PC:true},selectedCount:1,selectedLabels:'PC'}},
 {name:'08-result',page:'configure',data:{step:3,selected:{PC:true},selectedCount:1,selectedLabels:'PC'}},
 {name:'09-settings',page:'settings'},
 {name:'10-cart-route',page:'cart'},
 {name:'11-products-route',page:'products'},
 {name:'12-home-ma',page:'home',invoke:page=>page.selectSeries({currentTarget:{dataset:{value:'MA'}}})},
 {name:'13-home-electric',page:'home',invoke:page=>page.selectSeries({currentTarget:{dataset:{value:'EL'}}})},
 {name:'14-home-models',page:'home',data:{headerDense:true,dockImage:''},scroll:{selector:'.showroom-scroll[data-tab="0"]',anchor:'#models'}},
 {name:'15-home-engineering',page:'home',data:{headerDense:true,dockImage:''},scroll:{selector:'.showroom-scroll[data-tab="0"]',anchor:'#engineering'}},
 {name:'16-home-login',page:'home',data:{activeTab:3,loginOpen:true}},
 {name:'17-part-detail',page:'home',data:{activeTab:1},invoke:page=>page.openPart({currentTarget:{dataset:{id:'injection'}}})},
 {name:'18-model-detail',page:'home',invoke:page=>page.openModelDetail({currentTarget:{dataset:{id:machines[0].id}}})},
 {name:'19-wishlist-empty',page:'home',data:{activeTab:2,cart:[]}}
];
const requestedScenes=process.env.REVIEW_SCENES?.split(',').map(name=>name.trim()).filter(Boolean);
if(requestedScenes?.some(name=>!scenes.some(scene=>scene.name===name)))throw Error('Unknown REVIEW_SCENES scene');
const selectedScenes=requestedScenes?scenes.filter(scene=>requestedScenes.includes(scene.name)):scenes;
const geometryNotes=[];
for(const scene of selectedScenes){
 const {name,page}=scene,data=state(page,scene.data,scene.invoke),html=children(parse(fs.readFileSync(path.join(root,`pages/${page}/index.wxml`),'utf8')),data);
 const dockCss=page==='home'&&fs.existsSync(path.join(root,'components/liquid-dock/index.wxss'))?css(path.join(root,'components/liquid-dock/index.wxss')):'';
 const style=css(path.join(root,'app.wxss'))+css(path.join(root,`pages/${page}/index.wxss`))+dockCss,target=path.join(out,name+'.html');
 const scrollScript=scene.scroll?`<script>const scroller=document.querySelector(${JSON.stringify(scene.scroll.selector)});const anchor=document.querySelector(${JSON.stringify(scene.scroll.anchor)});if(scroller&&anchor)scroller.scrollTop=anchor.getBoundingClientRect().top-scroller.getBoundingClientRect().top+scroller.scrollTop;</script>`:'';
 const lightHeader=data.activeTab===0&&data.seriesId==='EA'&&!data.headerDense;
 const capsule=page==='home'?`<aside id="review-native-capsule" aria-label="Simulated native WeChat capsule" style="position:fixed;left:${nativeCapsule.left}px;top:${nativeCapsule.top}px;width:${nativeCapsule.width}px;height:${nativeCapsule.height}px;z-index:200;border:1px solid ${lightHeader?'rgba(255,255,255,.28)':'rgba(20,30,25,.16)'};background:${lightHeader?'rgba(0,0,0,.1)':'rgba(255,255,255,.45)'};color:${lightHeader?'#fff':'#17221e'};border-radius:18px;display:flex;justify-content:space-evenly;align-items:center;font:700 15px sans-serif;pointer-events:none"><span>···</span><span style="width:1px;height:15px;background:currentColor;opacity:.2"></span><span style="font-size:18px">⊙</span></aside>`:'';
 const geometryScript=page==='home'?`<pre id="review-layout-metrics" style="display:none"></pre><script>addEventListener('load',()=>{
  const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
  const at=s=>rect(document.querySelector(s));const intersects=(a,b)=>a&&b&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const header=at('.showroom-header'),native=at('#review-native-capsule'),masthead=at('.series-masthead'),actions=at('.pane-active .hero-actions'),shortcuts=at('.pane-active .campaign-shortcuts');
  const dockEl=document.querySelector('.dock-shell');const dock=dockEl&&getComputedStyle(dockEl).display!=='none'?at('.dock-shell .nav-content'):null;
  const brandEl=document.querySelector('.header-wordmark'),brandRange=document.createRange();brandRange.selectNodeContents(brandEl);const brand=rect(brandRange);
  const labels=[...document.querySelectorAll('.series-label')].map(el=>({text:el.textContent,width:el.clientWidth,scrollWidth:el.scrollWidth}));
  const anchorSelector=${JSON.stringify(scene.scroll?.anchor||'')};const heading=anchorSelector?rect(document.querySelector(anchorSelector)?.parentElement.querySelector('.section-heading')):null;
  const warnings=[];if(intersects(brand,native))warnings.push('brand/capsule overlap');if(intersects(masthead,native))warnings.push('categories/capsule overlap');
  if(labels.some(el=>el.scrollWidth>el.width+1))warnings.push('category label overflow');if(intersects(actions,dock))warnings.push('CTA/dock overlap');if(intersects(shortcuts,dock))warnings.push('shortcuts/dock overlap');
  if(heading&&heading.top<header.bottom-1)warnings.push('anchor heading behind header');
  document.getElementById('review-layout-metrics').textContent=JSON.stringify({header,native,brand,masthead,actions,shortcuts,dock,heading,labels,warnings});
 });</script>`:'';
 fs.writeFileSync(target,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Browser approximation · ${name}</title><style>html,body{margin:0;padding:0;width:${width}px;min-height:${height}px}body{font-family:'Noto Sans CJK SC',sans-serif}div,span,img,input,button{box-sizing:border-box}img{display:inline-block}button{display:block;border:0;outline:0}input{border:0;outline:0}.review-swiper>div{width:100%;height:100%}.review-swiper>div:not(:first-child){display:none}input[type=checkbox]{accent-color:#087f77}*{animation-duration:0s!important;transition-duration:0s!important}</style><style>${style}</style>${html}${capsule}${scrollScript}${geometryScript}</html>`);
 if(process.env.CHROME_BIN){
  const dom=cp.execFileSync(process.env.CHROME_BIN,['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars',`--window-size=${width},${height}`,'--force-device-scale-factor=1','--virtual-time-budget=1200','--dump-dom',`--screenshot=${path.join(out,name+'.png')}`,'file://'+target],{encoding:'utf8',stdio:'pipe',maxBuffer:4*1024*1024});
  if(page==='home'){
   const raw=dom.match(/<pre id="review-layout-metrics"[^>]*>([^<]+)<\/pre>/)?.[1];
   if(!raw)throw Error('Browser geometry missing for '+name);
   const metrics=JSON.parse(raw.replace(/&quot;/g,'"').replace(/&amp;/g,'&'));
   geometryNotes.push(name+': '+JSON.stringify(metrics));console.log('Browser geometry:',name,metrics.warnings.length?metrics.warnings.join('; '):'no overlap/overflow detected');
  }
 }
 console.log('Layout approximation:',name);
}
fs.writeFileSync(path.join(out,'REVIEW-NOTES.txt'),`Real WXML/WXSS converted for browser layout review at ${width} × ${height}. Scenes: ${selectedScenes.map(scene=>scene.name).join(', ')}. Real utils/layout.js with simulated native capsule fixture ${JSON.stringify(nativeCapsule)} drawn only for browser review. Not WeChat renderer. NAV-test01 uses its static fallback in these images; EA hero-visible scenes use an explicit dark fallback theme fixture. No production lifecycle, brightness sampling or automatic theme validation is claimed. See independent GLSL/component tests for glass material and brightness decisions. Chinese font: Noto Sans CJK SC. No real-device motion/performance claim.\nBrowser geometry (pixels; review warnings are not a real-device pass):\n${geometryNotes.length?geometryNotes.join('\n'):'Not measured: CHROME_BIN unavailable.'}\n`);
