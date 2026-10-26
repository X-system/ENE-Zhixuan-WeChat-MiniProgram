Component({
 properties:{detail:{type:Object,value:null},paused:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{mounted:true,scrollTop:0},
 lifetimes:{attached(){this._alive=true},detached(){this._alive=false}},
 observers:{'detail.id':function(){this.setData({scrollTop:0})}},
 methods:{
  close(){this.triggerEvent('close')},
  toggle(){if(!this.properties.reducedMotion)this.triggerEvent('toggle')},
  replay(){if(this.properties.reducedMotion)return;if(this.properties.paused)this.triggerEvent('toggle');const demo=this.selectComponent&&this.selectComponent('#technicalDemo');if(demo)demo.replay()},
  resetView(){const demo=this.selectComponent&&this.selectComponent('#technicalDemo');if(demo)demo.resetView()},
  reconfigure(){if(this.properties.detail&&this.properties.detail.configurable)this.triggerEvent('reconfigure',{step:this.properties.detail.editStep})},
  stop(){}
 }
})
