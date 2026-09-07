function tap(heavy=false){ if(wx.getStorageSync('ene-vibrate')===false)return; wx.vibrateShort({type:heavy?'heavy':'light',fail:()=>{}}); }
module.exports={tap};
