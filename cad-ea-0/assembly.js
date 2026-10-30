// R80 presentation assembly correction. The original CAD packet is immutable.
// Positive display X points towards the rear of the injection unit.
const injectionOffset=.8688984211534262;
const injection=id=>id>=816&&id<=1121;
function groups(input){
 return input.flatMap(g=>{
  if(!g.ids)return [g];
  const fixed=g.ids.filter(id=>!injection(id)),moving=g.ids.filter(injection),out=[];
  if(fixed.length)out.push({...g,ids:fixed});
  if(moving.length)out.push({...g,key:g.key+'-injection-seat',tag:g.tag||g.key,ids:moving,assemblyOffset:[injectionOffset,0,0]});
  return out;
 });
}
module.exports={groups,injection,injectionOffset};
