function loadingFields(p={}){
 const value=Math.max(0,Math.min(94,Math.round(Number(p.progress)||0))),bytes=Math.max(0,Number(p.downloadedBytes)||0),speed=Math.max(0,Number(p.speedBps)||0);
 let detail=p.stage==='decode'||p.stage==='mesh'||p.stage==='ready'?'正在准备画面':'';
 if(!detail&&bytes>0){const size=bytes>=1048576?(bytes/1048576).toFixed(2)+' MB':Math.round(bytes/1024)+' KB';detail='已下载 '+size;if(speed>0)detail+=' · '+(speed>=1048576?(speed/1048576).toFixed(1)+' MB/s':Math.max(1,Math.round(speed/1024))+' KB/s')}
 return {loadProgress:value,loadDetail:detail};
}
function failureFields(error={}){
 const info=error||{};const message=String(info.message||info.errMsg||info.type||'').toLowerCase();
 const code=/stalled|timeout/.test(message)?'L01':/data|file|cad/.test(message)?'L02':/module|require/.test(message)?'L03':/canvas|webgl|gpu|shader|context|texture|image/.test(message)?'L04':'L05';
 return {failed:true,loadDetail:'加载中断，请重试（'+code+'）'};
}
module.exports={loadingFields,failureFields};
