// Exact-viewport browser typography regression, not a native WeChat/device test.
// CHROME_BIN=... node inspect-parameter-type.cjs DIR WIDTH HEIGHT FONT_CSS
// Uses real scene geometry and production display formatting; no layout/font-size overrides.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const {machines}=require(path.join(root,'utils/data'));
const {compactValue}=require(path.join(root,'utils/parameter-type'));
const [directory,widthArg,heightArg,fontPath]=process.argv.slice(2);
const width=Number(widthArg),height=Number(heightArg);
if(!directory||!fontPath||!process.env.CHROME_BIN||!(width>0)||!(height>0))throw Error('DIR WIDTH HEIGHT FONT_CSS and CHROME_BIN required');
const originalData=JSON.stringify(machines),failures=[],scenes=[];
const check=(condition,message,detail)=>{if(!condition)failures.push({message,...detail})};
const payload=machines.map(machine=>({id:machine.id,specs:machine.specs.map(spec=>({name:spec[0],original:spec[1],id:spec[2],display:compactValue(spec[1])}))}));
for(const machine of payload)for(const spec of machine.specs)check(spec.display.replace(/\s/g,'')===String(spec.original).replace(/\s/g,''),'display formatting changed engineering tokens',{machine:machine.id,id:spec.id});

(async()=>{
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const fontCss=fs.readFileSync(fontPath,'utf8');
  async function open(name){
   const file=path.resolve(directory,name+'.html');
   if(!fs.existsSync(file))throw Error('Missing real scene: '+file);
   await page.goto('file://'+file);
   await page.addStyleTag({content:fontCss+fontCss.replaceAll("'Noto Sans SC'","'PingFang SC'")+'body{font-family:"Noto Sans SC",sans-serif!important}'});
   await page.evaluate(async()=>{await document.fonts.load('500 16px "PingFang SC"','1180×1080 mm 300/186 kN 10.7×2.3×2.4 m 锁模力');await document.fonts.ready});
   check(await page.evaluate(()=>document.body.scrollWidth)<=width,'scene overflows viewport horizontally',{scene:name});
  }

  await open('01-home');
  const header=await page.evaluate(()=>{
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
   const textBox=e=>{const r=document.createRange();r.selectNodeContents(e);return box(r)};
   return {right:box(document.querySelector('.r6-series')).right,capsuleLeft:box(document.querySelector('#review-native-capsule')).left,entries:[...document.querySelectorAll('.series-entry')].map(e=>{
    const word=e.querySelector('.series-signature'),caption=e.querySelector('.series-caption'),s=getComputedStyle(word);
    return {button:box(e),word:word.textContent,caption:caption.textContent,wordBox:textBox(word),captionBox:textBox(caption),font:parseFloat(s.fontSize),weight:s.fontWeight,style:s.fontStyle,captionFont:parseFloat(getComputedStyle(caption).fontSize)};
   })};
  });
  check(JSON.stringify(header.entries.map(e=>e.word))===JSON.stringify(['EA','MA','EV']),'series must remain ordinary readable letters',{scene:'header'});
  check(JSON.stringify(header.entries.map(e=>e.caption))===JSON.stringify(['单缸注塑机','双缸注塑机','电动机']),'complete Chinese series names changed',{scene:'header'});
  check(header.right<=header.capsuleLeft-9,'header collides with native capsule',{scene:'header'});
  for(const entry of header.entries){
   check(entry.font>=20&&entry.font<=22&&entry.weight==='600'&&entry.style==='normal','series typography is oversized, heavy or abstract',{scene:'header',word:entry.word,font:entry.font,weight:entry.weight});
   check(entry.button.width>=43.5&&entry.button.height>=43.5,'series touch target shrank with its typography',{scene:'header',word:entry.word});
   check(entry.captionFont>=11,'complete Chinese caption became too small',{scene:'header',word:entry.word});
   for(const r of [entry.wordBox,entry.captionBox])check(r.left>=entry.button.left+2.5&&r.right<=entry.button.right-2.5&&r.top>=entry.button.top+.5&&r.bottom<=entry.button.bottom-.5,'header text lacks inner space or is clipped',{scene:'header',word:entry.word});
   check(entry.wordBox.bottom<=entry.captionBox.top+.5,'English series overlaps Chinese caption',{scene:'header',word:entry.word});
  }
  scenes.push({scene:'01-home',header});

  for(const [scene,kind] of [['22-industry-specs','configure'],['18-model-detail','drawer'],['11-products-route','products']]){
   await open(scene);
   const result=await page.evaluate(({matrix,kind})=>{
    const failures=[],rows=[];
    const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
    const geometry=(element,owner)=>{
     const outer=box(owner),style=getComputedStyle(owner),textStyle=getComputedStyle(element),range=document.createRange();range.selectNodeContents(element);
     const fragments=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}));
     const limits={left:outer.left+parseFloat(style.paddingLeft)+parseFloat(style.borderLeftWidth),right:outer.right-parseFloat(style.paddingRight)-parseFloat(style.borderRightWidth),top:outer.top+parseFloat(style.paddingTop)+parseFloat(style.borderTopWidth),bottom:outer.bottom-parseFloat(style.paddingBottom)-parseFloat(style.borderBottomWidth)};
     let scaled=false;
     for(let node=element;node;node=node.parentElement){
      const s=getComputedStyle(node),m=s.transform==='none'?null:new DOMMatrixReadOnly(s.transform);
      if((m&&(Math.abs(m.a-1)>.001||Math.abs(m.d-1)>.001||Math.abs(m.b)>.001||Math.abs(m.c)>.001))||(s.zoom!=='normal'&&Number(s.zoom)!==1)||(s.scale&&s.scale!=='none'&&s.scale!=='1'))scaled=true;
      if(node===owner)break;
     }
     const contained=fragments.length===1&&fragments.every(r=>r.left>=limits.left-.5&&r.right<=limits.right+.5&&r.top>=limits.top-.5&&r.bottom<=limits.bottom+.5);
     return {font:parseFloat(textStyle.fontSize),weight:textStyle.fontWeight,lines:fragments.length,textWidth:fragments[0]?.width||0,available:limits.right-limits.left,slack:limits.right-(fragments[0]?.right||limits.right),contained,scaled,truncated:textStyle.textOverflow==='ellipsis'||(textStyle.webkitLineClamp!=='none'&&Number(textStyle.webkitLineClamp)>0)};
    };
    const test=(element,owner,meta,range)=>{
     const measured=geometry(element,owner),row={...meta,...measured};rows.push(row);
     if(measured.lines!==1||!measured.contained||measured.scaled||measured.truncated||measured.font<range[0]||measured.font>range[1])failures.push(row);
    };
    if(kind==='products'){
     const buttons=[...document.querySelectorAll('.product-parameter')];
     if(buttons.length!==matrix.length*2)throw Error('Product fixture must expose all 16 machines and two parameters');
     for(const machine of matrix)for(const id of ['clamp','spacing']){
      const spec=machine.specs.find(s=>s.id===id),owner=buttons.find(e=>e.dataset.id===machine.id&&e.dataset.spec===id);
      if(!owner)throw Error('Product parameter missing '+machine.id+'/'+id);
      const label=owner.querySelector(':scope>span:not(.product-parameter-hint)'),value=owner.querySelector(':scope>div');
      if(label.textContent!==spec.name||value.textContent!==spec.display)failures.push({machine:machine.id,id,error:'real product display differs from production formatter',actual:value.textContent,expected:spec.display});
      test(label,owner,{machine:machine.id,id,field:'name'},[13.5,14.5]);
      test(value,owner,{machine:machine.id,id,field:'value',original:spec.original,display:spec.display},[13,16]);
     }
    }else{
     const cards=[...document.querySelectorAll('.technical-grid .parameter-card')];
     if(cards.length!==11)throw Error('Parameter fixture must expose all 11 values');
     const initial=matrix.find(machine=>machine.specs.every((s,i)=>cards[i].getAttribute('aria-label')===s.name+'，'+s.original+'，查看参数详情'));
     if(!initial)throw Error('Real parameter aria labels lost the exact original values');
     for(let i=0;i<cards.length;i++)if(cards[i].querySelector('.parameter-value').textContent!==initial.specs[i].display)failures.push({id:initial.specs[i].id,error:'initial component display differs from production formatter'});
     for(const machine of matrix)for(let i=0;i<machine.specs.length;i++){
      const spec=machine.specs[i],card=cards[i],owner=card.querySelector('.parameter-content'),name=card.querySelector('.parameter-name'),value=card.querySelector('.parameter-value');
      if(card.dataset.id!==spec.id||!value.classList.contains('value-'+spec.id))throw Error('Fixture parameter identity mismatch '+spec.id);
      // Only replace test text. Production classes, width, padding and font rules stay intact.
      name.textContent=spec.name;value.textContent=spec.display;
      test(name,owner,{machine:machine.id,id:spec.id,field:'name'},[13.5,14.5]);
      test(value,owner,{machine:machine.id,id:spec.id,field:'value',original:spec.original,display:spec.display},[13,16]);
     }
    }
    const values=rows.filter(r=>r.field==='value'),worst=[...values].sort((a,b)=>a.slack-b.slack).slice(0,3);
    return {kind,nameChecks:rows.length-values.length,valueChecks:values.length,minValueSlack:Math.min(...values.map(r=>r.slack)),fontSizes:[...new Set(values.map(r=>r.font))].sort((a,b)=>a-b),worst,failures};
   },{matrix:payload,kind});
   scenes.push({scene,...result});
   for(const failure of result.failures)failures.push({scene,...failure});
  }
 }catch(error){failures.push({fatal:error.message})}
 finally{if(browser)await browser.close()}
 check(JSON.stringify(machines)===originalData,'typography checking mutated original machine data');
 const report={ok:failures.length===0,viewport:{width,height},originalDataUnchanged:JSON.stringify(machines)===originalData,parameterValueChecks:scenes.reduce((n,s)=>n+(s.valueChecks||0),0),scenes,failures,note:'Browser geometry with supplied fonts, not native WeChat device acceptance.'};
 fs.writeFileSync(path.resolve(directory,'parameter-type-report.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({ok:report.ok,viewport:report.viewport,valueChecks:report.parameterValueChecks,scenes:scenes.filter(s=>s.valueChecks).map(s=>({scene:s.scene,valueChecks:s.valueChecks,minValueSlack:s.minValueSlack,fontSizes:s.fontSizes})),failures}));
 if(!report.ok)process.exitCode=1;
})();
