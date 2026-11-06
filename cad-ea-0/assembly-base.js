// R85: retain source parts; restore the existing GRAY guard to the platen.
// Dark stationary cylinder sleeves and polished travelling rods are separate.
const fixedMoldFace=.2753983438014984,nozzleSourceTip=-.028537875041365623,nozzleClearance=.012;
const injectionOffset=fixedMoldFace+nozzleClearance-nozzleSourceTip;
const injection=id=>id>=816&&id<=1121;
const mounts=[848,849,850,1097,1098,1099],rails=[1120,1121],shafts=[852,1117];
const coverClips=[896,897,898,899,900,901];
const guard=[902,903,...coverClips],seals=[851,881],pistons=[827,860];
const carriageStroke=.36,pistonInset=.42;
const frontMounts=[848,849,850],platenRearFace=.7154569625854492,mountSeat=platenRearFace-.8754233717918396;
const stationary=id=>mounts.includes(id)||rails.includes(id)||guard.includes(id)||shafts.includes(id)||seals.includes(id);
function groups(input){
 return input.flatMap(g=>{
  if(!g.ids)return [g];
  const fixed=g.ids.filter(id=>(!injection(id)||stationary(id))&&!shafts.includes(id)&&!seals.includes(id)&&!frontMounts.includes(id)),moving=g.ids.filter(id=>injection(id)&&!stationary(id)&&!pistons.includes(id)),rods=g.ids.filter(id=>shafts.includes(id)),out=[];
  if(fixed.length)out.push({...g,ids:fixed});
  const mounting=g.ids.filter(id=>frontMounts.includes(id));if(mounting.length)out.push({...g,key:g.key+'-platen-mount',tag:g.tag||g.key,ids:mounting,assemblyOffset:[mountSeat,0,0],mechanicalRole:'platen-mount'});
  if(moving.length)out.push({...g,key:g.key+'-injection-seat',tag:g.tag||g.key,ids:moving,assemblyOffset:[injectionOffset,0,0],carriageTravel:true});
  for(const id of rods)out.push({...g,key:g.key+'-sleeve-'+id,tag:g.tag||g.key,ids:[id],pistonExtension:injectionOffset,pistonStartOffset:id===852?mountSeat:0,mechanicalRole:'fixed-cylinder'});
  for(const id of g.ids.filter(id=>seals.includes(id)))out.push({...g,key:g.key+'-gland-'+id,tag:g.tag||g.key,ids:[id],assemblyOffset:[injectionOffset,0,0],mechanicalRole:'fixed-gland'});
  for(const id of g.ids.filter(id=>pistons.includes(id)))out.push({...g,key:g.key+'-rod-'+id,tag:g.tag||g.key,ids:[id],assemblyOffset:[injectionOffset,0,0],carriageTravel:true,pistonInset,mechanicalRole:'moving-piston'});
  return out;
 });
}
function finishMesh(node,vertices){
 if(node.pistonInset){
  // Extend the hidden inserted end ONCE. This is a rigid rod throughout the
  // stroke, not a rod that stretches each frame to disguise a disconnected joint.
  let lo=Infinity,hi=-Infinity;for(let i=0;i<vertices.length;i+=6){lo=Math.min(lo,vertices[i]);hi=Math.max(hi,vertices[i]);}
  const a=lo+.015,b=hi-.03,scale=1+node.pistonInset/(b-a);
  for(let i=0;i<vertices.length;i+=6){const x=vertices[i];if(x<=a)vertices[i]-=node.pistonInset;else if(x<b){vertices[i]=b-(b-x)*scale;vertices[i+3]/=scale;}}
  node.color=[.83,.86,.89];node.material='steel';node.roughness=.14;return;
 }
 if(node.mechanicalRole==='fixed-gland'){node.color=[.27,.29,.30];node.material='steel';node.roughness=.27;return;}
 if(!node.pistonExtension)return;
 // Extend only the exposed straight shaft; preserve both end details, the
 // casting-mounted end and radial dimensions. Source packet remains untouched.
 let lo=Infinity,hi=-Infinity;for(let i=0;i<vertices.length;i+=6){lo=Math.min(lo,vertices[i]);hi=Math.max(hi,vertices[i]);}
 const a=lo+.03,b=hi-.03,start=node.pistonStartOffset||0,scale=1+(node.pistonExtension-start)/(b-a);
 for(let i=0;i<vertices.length;i+=6){const x=vertices[i];if(x>=b)vertices[i]+=node.pistonExtension;else if(x<=a)vertices[i]+=start;else{vertices[i]=a+start+(x-a)*scale;vertices[i+3]/=scale;}}
 node.color=[.22,.24,.25];node.material='steel';node.roughness=.30;
}
function pose(nodes,travel=0){const offset=Math.max(0,Math.min(carriageStroke,Number(travel)||0));for(const n of nodes)if(n.carriageTravel){if(!n.carriageRest)n.carriageRest=n.pos.slice();n.pos=n.carriageRest.map((v,i)=>v+(i===0?offset:0));}return offset;}
module.exports={groups,finishMesh,pose,injection,injectionOffset,stationary,mounts,rails,shafts,coverClips,guard,seals,pistons,carriageStroke,pistonInset,frontMounts,mountSeat,platenRearFace,fixedMoldFace,nozzleSourceTip,nozzleClearance};
