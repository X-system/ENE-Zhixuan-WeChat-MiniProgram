const {compactValue}=require('../../utils/parameter-type')
const labels=specs=>(Array.isArray(specs)?specs:[]).map(spec=>compactValue(spec[1]))
Component({
 data:{valueLabels:[]},
 properties:{specs:{type:Array,value:[]},reducedMotion:{type:Boolean,value:false}},
 observers:{specs(specs){this.setData({valueLabels:labels(specs)})}},
 lifetimes:{attached(){this.setData({valueLabels:labels(this.properties.specs)})}},
 methods:{
  select(e){const id=e.currentTarget.dataset.id;if((this.properties.specs||[]).some(spec=>spec[2]===id))this.triggerEvent('specselect',{id})}
 }
})
