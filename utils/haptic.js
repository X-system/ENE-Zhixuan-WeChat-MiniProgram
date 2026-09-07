function enabled(){ return wx.getStorageSync('ene-vibrate')!==false }
function tap(heavy=false){ if(!enabled())return; wx.vibrateShort({type:heavy?'heavy':'light',fail:()=>{}}); }
function success(){
 if(!enabled())return
 wx.vibrateShort({type:'medium',fail:()=>{}})
 setTimeout(()=>wx.vibrateShort({type:'heavy',fail:()=>{}}),105)
}
module.exports={tap,success};
