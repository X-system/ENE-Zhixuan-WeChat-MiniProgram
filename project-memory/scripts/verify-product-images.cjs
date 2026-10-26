// Offline browser evidence only; no native WeChat or compiled ZIP claim.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [folder,w='393',h='852',font]=process.argv.slice(2),width=Number(w),height=Number(h);
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});const result=[];
try{const page=await b.newPage({viewport:{width,height}});
 for(const [scene,selector]of [['01-home','.r6-hero-image'],['12-home-ma','.r6-hero-image'],['00-device-overview','.machine-showcase img'],['00-device-overview-ma','.machine-showcase img']]){
  await page.goto('file://'+path.resolve(folder,scene+'.html'));
  if(font){const css=fs.readFileSync(font,'utf8');await page.addStyleTag({content:css+css.replaceAll("'Noto Sans SC'","'PingFang SC'")})}await page.evaluate(()=>document.fonts.ready);
  const img=page.locator(selector).filter({visible:true}).first();
  await img.evaluate(e=>e.decode());
  const state=await img.evaluate(e=>{const r=e.getBoundingClientRect();return {src:e.getAttribute('src'),loaded:e.complete&&e.naturalWidth>0,natural:[e.naturalWidth,e.naturalHeight],box:{x:r.x,y:r.y,width:r.width,height:r.height},display:getComputedStyle(e).display,visibility:getComputedStyle(e).visibility}});
  assert.ok(state.loaded&&state.box.width>200&&state.box.height>100,scene+' photograph must load and have visible size');
  assert.ok(state.src.endsWith('.jpg'),'actual JPEG product photo required');
  assert.notEqual(state.display,'none');assert.notEqual(state.visibility,'hidden');
  await page.screenshot({path:path.join(folder,scene+'-photo-verified.png')});result.push({scene,...state});
 }
 fs.writeFileSync(path.join(folder,'PRODUCT-IMAGE-REPORT.json'),JSON.stringify({width,height,native:false,result},null,2));console.log('PASS four actual product image loads at',width,height);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
