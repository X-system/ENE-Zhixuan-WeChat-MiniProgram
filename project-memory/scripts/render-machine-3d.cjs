// Renders the exact production WebGL module and checks projected drag direction.
// Browser results are not native WeChat performance or acceptance evidence.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
const {ids}=require(path.join(root,'utils/machine-3d'));
const cases=ids.map(id=>({id,name:id,series:'EA',context:{diameter:38,industryIndex:0}}));
for(let i=1;i<6;i++)cases.push({id:'application',name:'application-'+i,series:'EA',context:{industryIndex:i}});
for(const id of ['speed','power'])cases.push({id,name:id+'-ma',series:'MA',context:{}});
for(const diameter of [22,120])cases.push({id:'screw',name:'diameter-'+diameter,series:'EA',context:{diameter}});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--allow-file-access-from-files','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:600,height:400},deviceScaleFactor:1});
fs.writeFileSync(path.join(out,'preview-stage.html'),'<html><meta charset="utf-8"></html>');await page.goto('file://'+path.join(out,'preview-stage.html'));await page.setContent('<style>html,body{margin:0;background:#f2f7fb}canvas{display:block;width:600px;height:400px}#annotation{position:absolute;left:22px;top:14px;font:600 24px sans-serif;color:#1369a4}.pin{position:absolute;border:1.5px solid #2689cc;background:#fff;color:#126dab;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:50%;transform:translate(-50%,-50%);font:600 14px Arial}</style><canvas id="scene"></canvas><div id="annotation"></div><div id="labels"></div>');
if(process.env.REVIEW_FONT_CSS){await page.addStyleTag({content:fs.readFileSync(process.env.REVIEW_FONT_CSS,'utf8')+'#annotation{font-family:"Noto Sans SC",sans-serif}'});await page.evaluate(()=>document.fonts.load('600 24px "Noto Sans SC"','电子连接器眼镜光学数码玩具制品粉末冶金通用电能加热圈料筒'))}
await page.addScriptTag({content:'window.ENE3D=(()=>{const module={exports:{}};'+fs.readFileSync(path.join(root,'utils/machine-3d.js'),'utf8')+';return module.exports})();window.renderer=ENE3D.createMachineRenderer(document.getElementById("scene"),{width:600,height:400,capture:true});'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));const report=[];
for(const c of cases){await page.evaluate(()=>renderer.resetView());for(const [frame,time]of [0,2.7,5.3].entries()){
 const stats=await page.evaluate(({id,time,series,context})=>{const start=performance.now(),state=renderer.draw(id,time,series,context),canvas=document.getElementById('scene'),gl=canvas.getContext('webgl'),pixels=new Uint8Array(600*400*4);gl.readPixels(0,0,600,400,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let nonbackground=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]<210)nonbackground++;
 document.querySelector('#annotation').textContent=state.annotation;document.querySelector('#labels').innerHTML=state.labels.map(p=>'<span class="pin" style="left:'+p.x+'%;top:'+p.y+'%">'+p.text+'</span>').join('');return {phase:state.phase,progress:state.progress,annotation:state.annotation,elapsed:performance.now()-start,nonbackground,glError:gl.getError(),stats:renderer.getStats()};},{...c,time});
 assert.equal(stats.glError,0);assert.ok(stats.nonbackground>2000,c.name+' missing geometry');if(c.id==='screw')assert.equal(stats.annotation,'Ø '+c.context.diameter+' mm');
 await page.screenshot({path:path.join(out,c.name+'-'+frame+'.png')});if(frame===1){const data=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').split(',')[1]);fs.writeFileSync(path.join(out,c.name+'-poster.png'),Buffer.from(data,'base64'))}report.push({name:c.name,frame,...stats});
}console.log('Rendered',c.name)}
const drag=await page.evaluate(()=>{renderer.resetView();renderer.draw('screw',0);const before=renderer.projectPoint([0,.2,1]);renderer.orbit(35,0);renderer.draw('screw',0);const right=renderer.projectPoint([0,.2,1]);renderer.resetView();renderer.orbit(-35,0);renderer.draw('screw',0);const left=renderer.projectPoint([0,.2,1]);return {before,right,left}});
assert.ok(drag.right.x>drag.before.x+1,'right drag must move visible front geometry right');assert.ok(drag.left.x<drag.before.x-1,'left drag must move visible front geometry left');
await page.evaluate(()=>renderer.dispose());assert.equal(errors.length,0,errors.join('\n'));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({frames:report,drag,note:'Production meshes in browser, not native WeChat'},null,2));
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
