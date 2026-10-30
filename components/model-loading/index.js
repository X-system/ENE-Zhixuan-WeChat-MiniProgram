Component({
 options:{styleIsolation:'isolated'},
 properties:{horizontal:{type:Boolean,value:false},progress:{type:Number,value:0},failed:{type:Boolean,value:false},detail:{type:String,value:''},compact:{type:Boolean,value:false},hero:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{value:0},
 observers:{progress(value){this.setData({value:Math.max(0,Math.min(100,Math.round(Number(value)||0)))})}},
 methods:{retry(){this.triggerEvent('retry')}}
});
