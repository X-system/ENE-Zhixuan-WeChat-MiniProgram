// Optional local screenshot runner for generated WXML approximations.
// Usage: CHROME_BIN=... node screenshot-layout-review.cjs OUT_DIR WIDTH HEIGHT [FONT_PATH]
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const [dir,width='393',height='852',font]=process.argv.slice(2);
if(!dir||!process.env.CHROME_BIN)throw Error('OUT_DIR and CHROME_BIN required');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,env:process.env,args:['--no-sandbox','--allow-file-access-from-files','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:Number(width),height:Number(height)},deviceScaleFactor:1});
  for(const file of fs.readdirSync(dir).filter(x=>x.endsWith('.html'))){
   await page.goto('file://'+path.resolve(dir,file));
   if(font){const fontCss=font.endsWith('.css')?fs.readFileSync(font,'utf8'):'';await page.addStyleTag({content:fontCss?fontCss+fontCss.replaceAll("'Noto Sans SC'","'PingFang SC'")+'body{font-family:"Noto Sans SC",sans-serif!important}': '@font-face{font-family:ReviewCJK;src:url(file://'+path.resolve(font)+')}@font-face{font-family:"PingFang SC";src:url(file://'+path.resolve(font)+')}body{font-family:ReviewCJK,sans-serif!important}'});}
   await page.evaluate(()=>document.fonts.ready);
   await page.screenshot({path:path.join(dir,file.replace('.html','.png'))});
   const overflow=await page.evaluate(()=>({body:document.body.scrollWidth,viewport:innerWidth}));
   console.log(file,JSON.stringify(overflow));
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
