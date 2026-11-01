// R82: the nozzle stops behind the mold-side seating face, inside the casting
// bore. The platen's outermost rear rib is not the nozzle's seating datum.
const fixedMoldFace=.2753983438014984,nozzleSourceTip=-.028537875041365623,nozzleClearance=.012;
const injectionOffset=fixedMoldFace+nozzleClearance-nozzleSourceTip;
const injection=id=>id>=816&&id<=1121;
const mounts=[848,849,850,1097,1098,1099],rails=[1120,1121],shafts=[852,1117];
const coverClips=[896,897,898,899,900,901];
const stationary=id=>mounts.includes(id)||rails.includes(id);
function groups(input){
 return input.flatMap(g=>{
  if(!g.ids)return [g];
  const fixed=g.ids.filter(id=>!injection(id)||stationary(id)),moving=g.ids.filter(id=>injection(id)&&!stationary(id)&&!shafts.includes(id)&&!coverClips.includes(id)),rods=g.ids.filter(id=>shafts.includes(id)),clips=g.ids.filter(id=>coverClips.includes(id)),out=[];
  if(fixed.length)out.push({...g,ids:fixed});
  if(moving.length)out.push({...g,key:g.key+'-injection-seat',tag:g.tag||g.key,ids:moving,assemblyOffset:[injectionOffset,0,0]});
  if(clips.length)out.push({...g,key:g.key+'-cover-clips',tag:g.tag||g.key,ids:clips,assemblyOffset:[injectionOffset,-.05,0]});
  for(const id of rods)out.push({...g,key:g.key+'-piston-'+id,tag:g.tag||g.key,ids:[id],pistonExtension:injectionOffset});
  return out;
 });
}
function finishMesh(node,vertices){
 if(!node.pistonExtension)return;
 // Extend only the exposed straight shaft; preserve both end details, the
 // casting-mounted end and radial dimensions. Source packet remains untouched.
 let lo=Infinity,hi=-Infinity;for(let i=0;i<vertices.length;i+=6){lo=Math.min(lo,vertices[i]);hi=Math.max(hi,vertices[i]);}
 const a=lo+.03,b=hi-.03,scale=1+node.pistonExtension/(b-a);
 for(let i=0;i<vertices.length;i+=6){const x=vertices[i];if(x>=b)vertices[i]+=node.pistonExtension;else if(x>a){vertices[i]=a+(x-a)*scale;vertices[i+3]/=scale;}}
 node.color=[.83,.86,.89];node.material='steel';node.roughness=.14;
}
module.exports={groups,finishMesh,injection,injectionOffset,stationary,mounts,rails,shafts,coverClips,fixedMoldFace,nozzleSourceTip,nozzleClearance};
