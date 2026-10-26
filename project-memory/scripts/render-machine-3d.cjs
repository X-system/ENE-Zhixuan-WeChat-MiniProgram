// Renders the exact production WebGL module, not an imitation of its geometry.
// Run: NODE_PATH=... CHROME_BIN=... node render-machine-3d.cjs OUT_DIR
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
const {ids}=require(path.join(root,'utils/machine-3d'));
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--allow-file-access-from-files','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{const page=await browser.newPage({viewport:{width:600,height:400},deviceScaleFactor:1});
 await page.setContent('<style>html,body{margin:0;background:#f2f7fb}canvas{display:block;width:600px;height:400px}</style><canvas id="scene"></canvas>');
 await page.addScriptTag({content:'window.ENE3D=(()=>{const module={exports:{}};'+fs.readFileSync(path.join(root,'utils/machine-3d.js'),'utf8')+';return module.exports})();window.renderer=ENE3D.createMachineRenderer(document.getElementById("scene"),{width:600,height:400,capture:true});'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));const report=[];
 for(const id of ids){for(const [frame,time]of [0,2.7,5.3].entries()){
 const stats=await page.evaluate(({id,time})=>{const start=performance.now();const state=renderer.draw(id,time,id==='power'?'MA':'EA');const canvas=document.getElementById('scene'),gl=canvas.getContext('webgl'),pixels=new Uint8Array(600*400*4);gl.readPixels(0,0,600,400,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let nonbackground=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]<210)nonbackground++;return {phase:state.phase,progress:state.progress,elapsed:performance.now()-start,nonbackground,glError:gl.getError(),stats:renderer.getStats()};},{id,time});
 if(stats.glError||stats.nonbackground<2000)throw Error(id+' missing geometry '+JSON.stringify(stats));
 await page.screenshot({path:path.join(out,id+'-'+frame+'.png')});report.push({id,frame,...stats});
 }console.log('Rendered',id)}
 await page.evaluate(()=>renderer.dispose());if(errors.length)throw Error(errors.join('\n'));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
