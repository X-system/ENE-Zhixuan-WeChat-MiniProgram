// Actual WXML/WXSS browser approximation. Native WeChat remains a separate test.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [directory,w,h,font]=process.argv.slice(2);const width=Number(w),height=Number(h);const root=path.resolve(__dirname,'../..');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--allow-file-access-from-files','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const report=[];
try{const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
for(const scene of ['00-device-overview','05-screw','06-industry','07-material','08-result','20-config-saved','choice-screw','25-spec-speed','01-home','02-accessories','03-wishlist','04-mine','09-settings','10-cart-route','11-products-route']){
 await page.goto('file://'+path.resolve(directory,scene+'.html'));const fontCss=fs.readFileSync(font,'utf8');await page.addStyleTag({content:fontCss+fontCss.replaceAll("'Noto Sans SC'","'PingFang SC'")});await page.evaluate(()=>document.fonts.ready);
 const state=await page.evaluate(()=>{
  const bad=[],textBounds=[];const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
  const active=document.querySelector('.r6-pane.pane-active')||document.body;
  for(const el of active.querySelectorAll('span,button,input')){const style=getComputedStyle(el);if(!el.getClientRects().length||style.display==='none'||style.visibility==='hidden')continue;if(el.children.length&&el.tagName!=='INPUT')continue;const t=(el.textContent||el.value||'').trim();if(!t)continue;const r=box(el);if(r.width<1||r.height<1)continue;
   if(r.width>innerWidth||r.x<-.6||r.right>innerWidth+.6){if(!el.closest('.r6-models-scroll,.r6-models,.r6-parts-scroll,.review-swiper,.r6-scroll'))bad.push({text:t.slice(0,40),r})}
   if(el.closest('.config-content')&&parseFloat(style.fontSize)<12&&!el.closest('.r6-screw-label'))bad.push({tiny:t,font:style.fontSize});textBounds.push({text:t.slice(0,30),font:style.fontSize,r});
  }
  const action=document.querySelector('.r6-action-area');return {bodyWidth:document.body.scrollWidth,viewport:innerWidth,action:action?{...box(action),background:getComputedStyle(action).backgroundColor}:null,bad,textBounds};
 });
 assert.ok(state.bodyWidth<=width,scene+' body horizontal overflow');assert.equal(state.bad.length,0,scene+' '+JSON.stringify(state.bad));
 if(scene==='05-screw'){const selected=await page.locator('.selection-label').first().evaluate(e=>({size:parseFloat(getComputedStyle(e).fontSize),color:getComputedStyle(e).color}));assert.ok(selected.size>=15);assert.equal(selected.color,'rgb(36, 62, 86)');assert.equal(state.action.background,'rgba(0, 0, 0, 0)');}
 if(scene==='06-industry'){
  const options=await page.locator('.r6-industry').evaluateAll(es=>es.map(e=>({h:e.getBoundingClientRect().height,font:parseFloat(getComputedStyle(e.querySelector('.r6-industry-name')).fontSize)})));assert.equal(options.length,6);assert.ok(options.every(o=>o.h>=56&&o.font>=16));
  const last=page.locator('.r6-industry').last();await page.locator('.r6-application-photo').evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-98));const lastBox=await last.boundingBox();assert.ok(lastBox.y+lastBox.height<state.action.y-6,'all six options must be visible above steps with photo pinned');const pin=await page.locator('.r6-application-photo').evaluate(e=>e.getBoundingClientRect().top);assert.ok(pin>=90,'photo stays under fixed header while choosing');const pinAfter=await page.locator('.r6-application-photo').evaluate(e=>{window.scrollBy(0,55);return e.getBoundingClientRect().top});assert.ok(Math.abs(pinAfter-pin)<3,'photo must remain pinned during continued scrolling, not just at a single snapshot');await page.screenshot({path:path.join(directory,'industry-scrolled.png')});
  const gap=await page.evaluate(()=>{const s=document.querySelector('.industry-section'),c=document.querySelector('.completed-section');return c.getBoundingClientRect().top-s.getBoundingClientRect().bottom});assert.ok(gap<=20,'no viewport-sized gap before completed parameters');
 }
 if(['00-device-overview','05-screw','06-industry','07-material','08-result'].includes(scene)){
  assert.equal(await page.locator('.technical-grid .parameter-card').count(),11);assert.equal(await page.locator('#configDock').count(),0);await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));const last=await page.locator('.parameter-card').last().boundingBox();assert.ok(last.y+last.height<state.action.y-5,'last parameter must scroll entirely above controls');await page.screenshot({path:path.join(directory,scene+'-bottom.png')});await page.evaluate(()=>window.scrollTo(0,0));
 }
 if(scene==='choice-screw'||scene==='25-spec-speed'){
  // Start exact production renderer in a standard browser canvas at real modal size.
  const source=fs.readFileSync(path.join(root,'utils/machine-3d.js'),'utf8');await page.addScriptTag({content:'window.ENE3D=(()=>{const module={exports:{}};'+source+';return module.exports})();'});
  await page.evaluate(()=>{const old=document.querySelector('.machine-canvas'),c=document.createElement('canvas');c.className='machine-canvas is-ready';old.replaceWith(c);const r=c.getBoundingClientRect();window.demoRenderer=ENE3D.createMachineRenderer(c,{width:r.width,height:r.height,dpr:1});demoRenderer.draw(document.querySelector('#technicalDemo')?.getAttribute('kind')||'screw',2.7)});
  await page.screenshot({path:path.join(directory,scene+'-actual3d.png')});
  await page.locator('.detail-scroll').evaluate(e=>{e.scrollTop=e.scrollHeight});if(scene==='choice-screw'){const edit=await page.locator('.detail-reconfigure').boundingBox();assert.ok(edit.y>=0&&edit.y+edit.height<height,'bottom reselect must be reachable');await page.screenshot({path:path.join(directory,'choice-reselect-bottom.png')});}
  await page.evaluate(()=>demoRenderer.dispose());
 }
 await page.screenshot({path:path.join(directory,scene+'-verified.png')});report.push({scene,bodyWidth:state.bodyWidth,textItems:state.textBounds.length,action:state.action});console.log('Checked',scene,width,height);
}
fs.writeFileSync(path.join(directory,'FIVE-FLOW-REPORT.json'),JSON.stringify({width,height,report,note:'Production meshes and WXML approximation, not native WeChat'},null,2));
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
