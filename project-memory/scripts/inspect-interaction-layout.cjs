// Real WXML/WXSS browser approximation. Native WeChat gestures remain a device check.
// CHROME_BIN=... node inspect-interaction-layout.cjs DIR WIDTH HEIGHT [FONT_CSS]
// Geometry checks deliberately include computed cascade results. Source declarations
// alone missed the page button reset that removed the parameter-card padding.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [directory,w='393',h='852',font]=process.argv.slice(2);
if(!directory||!process.env.CHROME_BIN)throw Error('DIR and CHROME_BIN required');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 try{
  const page=await browser.newPage({viewport:{width:Number(w),height:Number(h)},deviceScaleFactor:1});
  const reports=[],failures=[],check=(condition,message)=>{if(!condition)failures.push(message)};
  async function open(name){
   await page.goto('file://'+path.resolve(directory,name+'.html'));
   if(font){const css=fs.readFileSync(font,'utf8');await page.addStyleTag({content:css+css.replaceAll("'Noto Sans SC'","'PingFang SC'")+'body{font-family:"Noto Sans SC",sans-serif!important}'});}
   await page.evaluate(()=>document.fonts.ready);
   check(await page.evaluate(()=>document.body.scrollWidth)<=Number(w),name+' horizontal overflow');
  }

  await open('01-home');
  const header=await page.evaluate(()=>{
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
   const textBox=e=>{const range=document.createRange();range.selectNodeContents(e);return box(range)};
   return {
    right:box(document.querySelector('.r6-series')).right,
    capsule:box(document.querySelector('#review-native-capsule')).left,
    entries:[...document.querySelectorAll('.series-entry')].map(e=>({button:box(e),signature:box(e.querySelector('.series-signature')),caption:box(e.querySelector('.series-caption')),captionText:textBox(e.querySelector('.series-caption')),word:e.querySelector('.series-signature').textContent,label:e.querySelector('.series-caption').textContent,font:parseFloat(getComputedStyle(e.querySelector('.series-caption')).fontSize)}))
   };
  });
  check(JSON.stringify(header.entries.map(e=>e.word))===JSON.stringify(['EA','MA','EV']),'header must use normal readable EA/MA/EV');
  check(header.right<=header.capsule-9,'series group must clear the native capsule');
  for(const e of header.entries){
   check(e.font>=11,'header caption font below 11px');
   check(e.button.height>=44,'series button touch height below 44px');
   // Require real breathing room, not merely a label that barely intersects its button.
   check(e.captionText.left>=e.button.left+3-.5&&e.captionText.right<=e.button.right-3+.5,e.word+' caption has no horizontal breathing room or is clipped');
   check(e.signature.top>=e.button.top+1-.5&&e.caption.bottom<=e.button.bottom-1+.5,e.word+' signature/caption exceeds the button vertical content area');
   check(e.signature.bottom<=e.caption.top+.5,e.word+' signature overlaps its caption');
  }
  reports.push({scene:'header',...header});

  await open('06-industry');
  const application=await page.evaluate(()=>{
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
   const photo=document.querySelector('.r6-application-photo'),workspace=document.querySelector('.r6-application-workspace'),params=document.querySelector('.r6-parameters-section'),options=document.querySelector('.r6-application-options');
   const cards=[...workspace.querySelectorAll('.r6-industry')],action=document.querySelector('.r6-action-area');
   return {photo:box(photo),photoFit:getComputedStyle(photo.querySelector('.current')).objectFit,action:box(action),options:box(options),cards:cards.map(e=>({box:box(e),label:box(e.querySelector('.r6-industry-name')),text:e.querySelector('.r6-industry-name').textContent,font:parseFloat(getComputedStyle(e.querySelector('.r6-industry-name')).fontSize),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth})),nestedScrollers:workspace.querySelectorAll('[data-review-scroll]').length,paramsOutside:!workspace.contains(params),parameterCount:params.querySelectorAll('.parameter-card').length,parameterTop:box(params).top,overflow:getComputedStyle(document.body).overflowY};
  });
  check(application.photoFit==='contain','application main image must be complete, not cropped');
  check(application.photo.top>=80&&application.photo.bottom<application.action.top,'whole main image must fit above the CTA');
  check(application.cards.length===6,'all six industries must be present');
  check(application.nestedScrollers===0,'industry choices must not use an inner scroll panel');
  check(application.paramsOutside&&application.parameterCount===11,'industry and all eleven parameters must be independent sections');
  check(application.overflow!=='hidden','normal application page must scroll to the parameter section');
  for(const c of application.cards){
   check(c.font>=16,'industry label below 16px: '+c.text);
   check(c.box.height>=44,'industry option below 44px touch height: '+c.text);
   check(c.box.top>=application.photo.bottom&&c.box.bottom<=application.action.top-3,'industry option is outside the photo/CTA selection area: '+c.text);
   check(c.box.left>=0&&c.box.right<=Number(w),'industry option clipped horizontally: '+c.text);
   check(c.label.left>=c.box.left&&c.label.right<=c.box.right&&c.label.top>=c.box.top&&c.label.bottom<=c.box.bottom,'industry label is outside its option: '+c.text);
   check(c.scrollWidth<=c.clientWidth+1,'industry option content overflows: '+c.text);
  }
  // Every pair must be independently tappable, with no hidden overlap.
  for(let i=0;i<application.cards.length;i++)for(let j=i+1;j<application.cards.length;j++){
   const a=application.cards[i].box,b=application.cards[j].box;
   check(a.right<=b.left+.5||b.right<=a.left+.5||a.bottom<=b.top+.5||b.bottom<=a.top+.5,'industry touch targets overlap');
  }
  reports.push({scene:'application',...application});

  await open('22-industry-specs');
  const parameters=await page.evaluate(()=>{
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
   const grid=document.querySelector('.technical-grid'),cards=[...grid.querySelectorAll('.parameter-card')];
   const rows=cards.map(e=>{
    const content=e.querySelector('.parameter-content')||e,style=getComputedStyle(content),padding=['Top','Right','Bottom','Left'].map(s=>parseFloat(style['padding'+s])),outer=box(e),inner=box(content);
    const textRows=selector=>{const element=e.querySelector(selector),range=document.createRange();range.selectNodeContents(element);return [...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}))};
    return {outer,inner,padding,hasInnerContent:content!==e,icon:box(e.querySelector('.parameter-icon')),name:box(e.querySelector('.parameter-name')),value:box(e.querySelector('.parameter-value')),nameRows:textRows('.parameter-name'),valueRows:textRows('.parameter-value'),labelFont:parseFloat(getComputedStyle(e.querySelector('.parameter-name')).fontSize),valueFont:parseFloat(getComputedStyle(e.querySelector('.parameter-value')).fontSize),iconLoaded:e.querySelector('img').naturalWidth>0,scrollWidth:content.scrollWidth,clientWidth:content.clientWidth};
   });
   cards.at(-1).scrollIntoView({block:'center'});
   return {count:cards.length,width:box(grid).width,lastWidth:box(cards.at(-1)).width,lastBottom:box(cards.at(-1)).bottom,actionTop:box(document.querySelector('.r6-action-area')).top,rows};
  });
  check(parameters.count===11,'parameter count differs from 11');
  check(Math.abs(parameters.width-parameters.lastWidth)<1,'odd last parameter must span both columns');
  check(parameters.rows[0].outer.left<parameters.rows[1].outer.left,'parameters must retain two columns');
  check(parameters.lastBottom<=parameters.actionTop,'last parameter must scroll fully above the fixed CTA');
  for(const [index,c] of parameters.rows.entries()){
   check(c.hasInnerContent,'parameter '+index+' lacks a dedicated content layout');
   check(c.padding.every(p=>p>=12),'parameter '+index+' computed padding was overridden or is too small: '+c.padding.join('/'));
   check(c.labelFont>=14&&c.valueFont>=13&&c.valueFont<=16,'parameter '+index+' typography is outside the requested compact readable scale');
   check(c.nameRows.length===1&&c.valueRows.length===1,'parameter '+index+' label or full value wraps onto more than one line');
   check(c.iconLoaded,'parameter '+index+' icon did not load');
   check(c.inner.left>=c.outer.left-.5&&c.inner.right<=c.outer.right+.5&&c.inner.top>=c.outer.top-.5&&c.inner.bottom<=c.outer.bottom+.5,'parameter '+index+' content escapes its card');
   const limits={left:c.inner.left+c.padding[3],right:c.inner.right-c.padding[1],top:c.inner.top+c.padding[0],bottom:c.inner.bottom-c.padding[2]};
   // Checking all text fragments catches long units and wrapped values, not just font sizes.
   for(const b of [c.icon,c.name,c.value,...c.nameRows,...c.valueRows])check(b.left>=limits.left-1&&b.right<=limits.right+1&&b.top>=limits.top-1&&b.bottom<=limits.bottom+1,'parameter '+index+' icon/text overlaps card padding or is clipped');
   check(c.name.top>=c.icon.bottom+4,'parameter '+index+' label crowds the icon');
   check(c.value.top>=c.name.bottom+3,'parameter '+index+' value overlaps its label');
   check(c.scrollWidth<=c.clientWidth+1,'parameter '+index+' inner content overflows horizontally');
  }
  reports.push({scene:'parameters',...parameters});

  for(const name of fs.readdirSync(directory).filter(n=>/^\d+-spec-.*\.html$/.test(n))){
   await open(name.replace('.html',''));
   const detail=await page.evaluate(()=>({title:parseFloat(getComputedStyle(document.querySelector('.detail-title')).fontSize),body:parseFloat(getComputedStyle(document.querySelector('.explanation-body')).fontSize),top:document.querySelector('.parameter-sheet').getBoundingClientRect().top,close:document.querySelector('.detail-close').getBoundingClientRect().height,overflow:getComputedStyle(document.body).overflowY}));
   check(detail.title>=24&&detail.body>=16&&detail.close>=44&&detail.top>=95,'detail text/control/position: '+name);
   check(detail.overflow==='hidden','detail modal must lock page scrolling: '+name);
   reports.push({scene:name,...detail});
  }
  await open('25-spec-speed');
  const motion=await page.evaluate(()=>{
   const style=document.querySelector('style');style.textContent=style.textContent.replace(/\*\{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important\}/,'');
   const screw=document.querySelector('.screw-body'),animation=screw.getAnimations()[0];if(!animation)throw Error('No production screw animation');animation.pause();
   return [0,2400,4800].map(time=>{animation.currentTime=time;return {time,x:new DOMMatrixReadOnly(getComputedStyle(screw).transform).e}});
  });
  check(motion[0].x===0&&motion[1].x>30&&motion[2].x===0,'production screw animation did not complete its travel');
  await page.emulateMedia({reducedMotion:'reduce'});
  check(await page.locator('.screw-body').evaluate(e=>getComputedStyle(e).animationName)==='none','system reduced motion must disable the demo animation');
  reports.push({scene:'production-motion',motion,systemReducedMotion:'none'});
  fs.writeFileSync(path.join(directory,'interaction-layout-report.json'),JSON.stringify({viewport:{width:Number(w),height:Number(h)},scope:'browser computed geometry; native device acceptance pending',failures,reports},null,2)+'\n');
  assert.deepEqual(failures,[],'Layout failures:\n'+failures.join('\n'));
  console.log('PASS contained readable series, six visible industry choices, computed card padding/content bounds, always-open parameters and detail motion',w,h);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
