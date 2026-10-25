// Real WXML/WXSS browser approximation. Native WeChat gestures remain a device check.
// CHROME_BIN=... node inspect-interaction-layout.cjs DIR WIDTH HEIGHT [FONT_CSS]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [directory,w='393',h='852',font]=process.argv.slice(2);
if(!directory||!process.env.CHROME_BIN)throw Error('DIR and CHROME_BIN required');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 try{
 const page=await browser.newPage({viewport:{width:Number(w),height:Number(h)},deviceScaleFactor:1}),reports=[];
 async function open(name){
  await page.goto('file://'+path.resolve(directory,name+'.html'));
  if(font){const c=fs.readFileSync(font,'utf8');await page.addStyleTag({content:c+c.replaceAll("'Noto Sans SC'","'PingFang SC'")+'body{font-family:"Noto Sans SC",sans-serif!important}'});}
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.evaluate(()=>document.body.scrollWidth),Number(w),name+' horizontal overflow');
 }
 await open('01-home');
 const header=await page.evaluate(()=>({words:[...document.querySelectorAll('.series-signature')].map(e=>e.textContent),fontSizes:[...document.querySelectorAll('.series-caption')].map(e=>parseFloat(getComputedStyle(e).fontSize)),right:document.querySelector('.r6-series').getBoundingClientRect().right,capsule:document.querySelector('#review-native-capsule').getBoundingClientRect().left}));
 assert.deepEqual(header.words,['EA','MA','EV']);assert.ok(header.fontSizes.every(s=>s>=11));assert.ok(header.right<=header.capsule-9);reports.push({scene:'header',...header});
 await open('06-industry');
 const application=await page.evaluate(()=>{
  const scroller=document.querySelector('.r6-application-scroll'),photo=document.querySelector('.r6-application-photo'),grid=document.querySelector('.r6-parameters-section');
  const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom}};
  const before=box(photo),body=scrollY;scroller.scrollTop=scroller.scrollHeight;
  return {before,after:box(photo),body,afterBody:scrollY,scrolled:scroller.scrollTop,optionsHeight:scroller.clientHeight,photoFit:getComputedStyle(photo.querySelector('.current')).objectFit,labels:[...scroller.querySelectorAll('.r6-industry-name')].map(e=>parseFloat(getComputedStyle(e).fontSize)),cards:[...scroller.querySelectorAll('.r6-industry')].map(e=>box(e)),choices:box(scroller),paramsOutside:!scroller.contains(grid),parameterCount:grid.querySelectorAll('.parameter-card').length,overflow:getComputedStyle(document.body).overflowY};
 });
 assert.deepEqual(application.before,application.after);assert.equal(application.body,application.afterBody);assert.equal(application.photoFit,'contain');assert.ok(application.before.y>=96&&application.before.bottom<Number(h));assert.ok(application.labels.length===6&&application.labels.every(s=>s>=16));assert.ok(application.cards.every(c=>c.height>=90));assert.ok(application.optionsHeight>=100&&application.scrolled>0);assert.ok(application.cards.at(-1).bottom<=application.choices.bottom+1);assert.ok(application.paramsOutside&&application.parameterCount===11);assert.notEqual(application.overflow,'hidden');reports.push({scene:'application',...application});
 await open('22-industry-specs');
 const parameters=await page.evaluate(()=>{
  const grid=document.querySelector('.technical-grid'),cards=[...grid.querySelectorAll('.parameter-card')],width=grid.getBoundingClientRect().width;
  cards.at(-1).scrollIntoView({block:'center'});
  return {count:cards.length,width,lastWidth:cards.at(-1).getBoundingClientRect().width,lastBottom:cards.at(-1).getBoundingClientRect().bottom,actionTop:document.querySelector('.r6-action-area').getBoundingClientRect().top,labels:cards.map(e=>parseFloat(getComputedStyle(e.querySelector('.parameter-name')).fontSize)),values:cards.map(e=>parseFloat(getComputedStyle(e.querySelector('.parameter-value')).fontSize)),positions:cards.slice(0,2).map(e=>e.getBoundingClientRect().x),iconCount:cards.filter(e=>e.querySelector('img').naturalWidth>0).length};
 });
 assert.equal(parameters.count,11);assert.equal(parameters.iconCount,11);assert.ok(Math.abs(parameters.width-parameters.lastWidth)<1);assert.ok(parameters.labels.every(s=>s>=16)&&parameters.values.every(s=>s>=19));assert.ok(parameters.positions[0]<parameters.positions[1]);assert.ok(parameters.lastBottom<=parameters.actionTop);reports.push({scene:'parameters',...parameters});
 for(const name of fs.readdirSync(directory).filter(n=>/^\d+-spec-.*\.html$/.test(n))){
  await open(name.replace('.html',''));
  const detail=await page.evaluate(()=>({title:parseFloat(getComputedStyle(document.querySelector('.detail-title')).fontSize),body:parseFloat(getComputedStyle(document.querySelector('.explanation-body')).fontSize),top:document.querySelector('.parameter-sheet').getBoundingClientRect().top,close:document.querySelector('.detail-close').getBoundingClientRect().height,overflow:getComputedStyle(document.body).overflowY}));
  assert.ok(detail.title>=24&&detail.body>=16&&detail.close>=44&&detail.top>=95);assert.equal(detail.overflow,'hidden');reports.push({scene:name,...detail});
 }
 await open('25-spec-speed');
 const motion=await page.evaluate(()=>{
  const style=document.querySelector('style');style.textContent=style.textContent.replace(/\*\{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important\}/,'');
  const screw=document.querySelector('.screw-body'),animation=screw.getAnimations()[0];if(!animation)throw Error('No production screw animation');animation.pause();
  return [0,2400,4800].map(time=>{animation.currentTime=time;return {time,x:new DOMMatrixReadOnly(getComputedStyle(screw).transform).e}});
 });
 assert.equal(motion[0].x,0);assert.ok(motion[1].x>30);assert.equal(motion[2].x,0);
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.screw-body').evaluate(e=>getComputedStyle(e).animationName),'none');reports.push({scene:'production-motion',motion,systemReducedMotion:'none'});
 fs.writeFileSync(path.join(directory,'interaction-layout-report.json'),JSON.stringify({viewport:{width:Number(w),height:Number(h)},scope:'browser approximation; native device acceptance pending',reports},null,2)+'\n');
 console.log('PASS readable series, independent industry choices, default-open two-column parameter cards, large detail text and production motion',w,h);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
