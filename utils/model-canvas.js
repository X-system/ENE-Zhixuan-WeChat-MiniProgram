// Native views may not have a measurable canvas in the first layout pass.
function waitForCanvas(owner,selector,current){
 let timer=null,finished=false,attempt=0,finish;
 const promise=new Promise((resolve,reject)=>{
  finish=(error,box)=>{if(finished)return;finished=true;if(timer!==null)clearTimeout(timer);error?reject(error):resolve(box||null)};
  function query(){timer=null;if(!current()){finish(null);return}attempt++;
   try{owner.createSelectorQuery().select(selector).fields({node:true,size:true}).exec(rows=>{
    if(finished)return;if(!current()){finish(null);return}const box=rows&&rows[0];
    if(box&&box.node&&box.width>0&&box.height>0){finish(null,box);return}
    if(attempt>=16){finish(Error('Model canvas layout unavailable'));return}timer=setTimeout(query,64);
   })}catch(error){finish(error)}
  }
  timer=setTimeout(query,32);
 });
 return {promise,cancel(){finish(null)}};
}
module.exports={waitForCanvas};
