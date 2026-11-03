// R83: photo-fitted display assembly. Keep the original compressed CAD intact.
// Fixed platen fittings and hinged guard do not travel with the injection seat.
const fixedMoldFace=.2753983438014984,nozzleSourceTip=-.028537875041365623,nozzleClearance=.012;
const injectionOffset=fixedMoldFace+nozzleClearance-nozzleSourceTip;
const injection=id=>id>=816&&id<=1121;
const mounts=[848,849,850,1097,1098,1099],rails=[1120,1121],shafts=[852,1117];
const coverClips=[896,897,898,899,900,901];
const guardHandle=903,necks=[850,1099],heatShell=[1115,1116];
const stationary=id=>mounts.includes(id)||rails.includes(id)||coverClips.includes(id)||id===guardHandle;
function groups(input){
 return input.flatMap(g=>{
  if(!g.ids)return [g];
  const special=id=>shafts.includes(id)||heatShell.includes(id),fixed=g.ids.filter(id=>(!injection(id)||stationary(id))&&!necks.includes(id)),moving=g.ids.filter(id=>injection(id)&&!stationary(id)&&!special(id)),rods=g.ids.filter(id=>shafts.includes(id)),out=[];
  if(fixed.length)out.push({...g,ids:fixed});
  if(moving.length)out.push({...g,key:g.key+'-injection-seat',tag:g.tag||g.key,ids:moving,assemblyOffset:[injectionOffset,0,0]});
  for(const id of rods)out.push({...g,key:g.key+'-piston-'+id,tag:g.tag||g.key,ids:[id],pistonExtension:injectionOffset});
  for(const id of g.ids.filter(id=>necks.includes(id)))out.push({...g,key:g.key+'-fixed-sleeve-'+id,tag:g.tag||g.key,ids:[id],displayFit:'fixed-sleeve'});
  for(const [suffix,test,displayFit]of [['heat-shell',id=>heatShell.includes(id),'heat-shell']]){const ids=g.ids.filter(test);if(ids.length)out.push({...g,key:g.key+'-'+suffix,tag:g.tag||g.key,ids,assemblyOffset:[injectionOffset,0,0],displayFit});}
  return out;
 });
}
function finishMesh(node,vertices){
 if(node.displayFit==='heat-shell'){
  // The EA ventilated cover retains its original style; the short hinged
  // guard is fixed separately. Clip at the display seam, interpolate normals.
  const cut=1.28-node.pos[0],out=[];
  for(let j=0;j<vertices.length;j+=18){let poly=[0,6,12].map(k=>Array.from(vertices.slice(j+k,j+k+6))),clipped=[];for(let i=0;i<3;i++){const a=poly[i],b=poly[(i+1)%3],inside=a[0]>=cut,next=b[0]>=cut;if(inside)clipped.push(a);if(inside!==next){const t=(cut-a[0])/(b[0]-a[0]);clipped.push(a.map((v,k)=>v+(b[k]-v)*t));}}for(let i=1;i<clipped.length-1;i++)out.push(...clipped[0],...clipped[i],...clipped[i+1]);}
  node.color=[0,.718,.704];node.material='paint';node.roughness=.28;return new Float32Array(out);
 }
 if(node.displayFit==='fixed-sleeve'){
  let lo=Infinity,hi=-Infinity,cy=0,cz=0;for(let i=0;i<vertices.length;i+=6){lo=Math.min(lo,vertices[i]);hi=Math.max(hi,vertices[i]);cy+=vertices[i+1];cz+=vertices[i+2];}cy/=vertices.length/6;cz/=vertices.length/6;
  const a=lo+.03,b=hi-.03,extension=1.50-hi-node.pos[0],scale=1+extension/(b-a);
  for(let i=0;i<vertices.length;i+=6){const x=vertices[i];if(x>=b)vertices[i]+=extension;else if(x>a){vertices[i]=a+(x-a)*scale;vertices[i+3]/=scale;}vertices[i+1]=cy+(vertices[i+1]-cy)*1.18;vertices[i+2]=cz+(vertices[i+2]-cz)*1.18;}
  node.color=[.23,.25,.26];node.material='steel';node.roughness=.27;return;
 }
 if(!node.pistonExtension)return;
 // Extend only the exposed straight shaft; preserve both end details, the
 // casting-mounted end and radial dimensions. Source packet remains untouched.
 let lo=Infinity,hi=-Infinity;for(let i=0;i<vertices.length;i+=6){lo=Math.min(lo,vertices[i]);hi=Math.max(hi,vertices[i]);}
 const a=lo+.03,b=hi-.03,scale=1+node.pistonExtension/(b-a);
 for(let i=0;i<vertices.length;i+=6){const x=vertices[i];if(x>=b)vertices[i]+=node.pistonExtension;else if(x>a){vertices[i]=a+(x-a)*scale;vertices[i+3]/=scale;}}
 node.color=[.83,.86,.89];node.material='steel';node.roughness=.14;
}
function guard(input){
 const g=input.find(g=>g.ids&&g.ids.includes(1115));if(!g)return {meshes:{},nodes:[]};
 // Thin bent sheet, open at both axial ends; rounded upper bends and a real
 // hinge axis at the fixed platen. This is a photo-derived exterior, not CAD.
 const hinge=[.755,1.405,-.005],v=[],radius=.055,z=.265,thickness=.007;
 const profile=[[.86,-z],[1.35,-z]];
 for(let i=1;i<=12;i++){const a=Math.PI-i*Math.PI/24;profile.push([1.35+radius*Math.sin(a),-z+radius+radius*Math.cos(a)]);}
 profile.push([1.405,z-radius]);for(let i=1;i<=12;i++){const a=Math.PI/2-i*Math.PI/24;profile.push([1.35+radius*Math.sin(a),z-radius+radius*Math.cos(a)]);}profile.push([.86,z]);
 const tri=(a,b,c)=>{const u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1;for(const p of [a,b,c])v.push(...p.map((x,i)=>x-hinge[i]),...n.map(x=>x/l));};
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};
 for(let i=0;i<profile.length-1;i++){const [y0,z0]=profile[i],[y1,z1]=profile[i+1],dy=y1-y0,dz=z1-z0,l=Math.hypot(dy,dz),ny=-dz/l,nz=dy/l,a=[.755,y0,z0],b=[1.34,y0,z0],c=[1.34,y1,z1],d=[.755,y1,z1],inner=p=>[p[0],p[1]+ny*thickness,p[2]+nz*thickness],ai=inner(a),bi=inner(b),ci=inner(c),di=inner(d);quad(a,b,c,d);quad(di,ci,bi,ai);quad(a,d,di,ai);quad(b,bi,ci,c);if(!i)quad(a,ai,bi,b);if(i===profile.length-2)quad(d,c,ci,di);}
 return {meshes:{'photo-nozzle-guard':new Float32Array(v)},nodes:[{mesh:'photo-nozzle-guard',tag:g.tag||g.key,sourcePartIds:[],pos:hinge,scale:[1,1,1],rot:[0,0,0],color:[0,.718,.704],material:'paint',roughness:.28,photoDerived:true,hinge:hinge.slice()}]};
}
module.exports={groups,finishMesh,guard,injection,injectionOffset,stationary,mounts,rails,shafts,coverClips,necks,guardHandle,fixedMoldFace,nozzleSourceTip,nozzleClearance};
