Component({
 properties:{detail:{type:Object,value:null},paused:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{mounted:true,scrollTop:0},
 lifetimes:{attached(){this._alive=true},detached(){this._alive=false}},
 observers:{'detail.id':function(){this.setData({scrollTop:0})}},
 methods:{
  close(){this.triggerEvent('close')},
  toggle(){if(!this.properties.reducedMotion)this.triggerEvent('toggle')},
  replay(){
   if(this.properties.reducedMotion)return;
   this.setData({mounted:false});
   if(this.properties.paused)this.triggerEvent('toggle');
   const mount=()=>{if(this._alive)this.setData({mounted:true})};
   if(typeof wx.nextTick==='function')wx.nextTick(mount);else mount()
  },
  stop(){}
 }
})
