Component({
 properties:{specs:{type:Array,value:[]},reducedMotion:{type:Boolean,value:false}},
 methods:{
  select(e){const id=e.currentTarget.dataset.id;if((this.properties.specs||[]).some(spec=>spec[2]===id))this.triggerEvent('specselect',{id})}
 }
})
