'use strict';

// Rebuild directions on each CAD part from connected faces, leaving the mesh
// positions, triangle order, original occlusion and picking ranges intact.
const crease = Math.cos(35 * Math.PI / 180);
const limit = Math.cos(44 * Math.PI / 180);
const nextCorner = i => i % 3 === 2 ? i - 2 : i + 1;
const dot = (a,b,c,d,e,f) => a*d+b*e+c*f;
function repairRun(v, keys, first, n, retain = null) {
  const weld=new Int32Array(n), parent=new Int32Array(n), faces=new Float64Array(n);
  const weights=new Float32Array(n), other=new Int32Array(n);
  const points=new Map(), edges=new Map();
  let pointsCount=0;
  for(let i=0;i<n;i++) {
    const k=keys[first+i];
    let id=points.get(k);
    if(id===undefined){id=pointsCount++;points.set(k,id);}
    weld[i]=id;parent[i]=i;
  }
  function find(i) {
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  function join(a,b) {a=find(a);b=find(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);}
  for(let i=0;i<n;i+=3) {
    const a=(first+i)*6,b=a+6,c=a+12;
    const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2];
    const vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,area=Math.hypot(nx,ny,nz);
    if(area<1e-12)continue;
    // Keep the original face orientation where CAD supplied opposite winding.
    const old=dot(nx,ny,nz,v[a+3]+v[b+3]+v[c+3],v[a+4]+v[b+4]+v[c+4],v[a+5]+v[b+5]+v[c+5]);
    const q=(old<0?-1:1)/area;
    faces[i]=nx*q;faces[i+1]=ny*q;faces[i+2]=nz*q;
    const uv=dot(ux,uy,uz,vx,vy,vz);
    weights[i]=Math.atan2(area,uv);
    weights[i+1]=Math.atan2(area,dot(ux,uy,uz,ux,uy,uz)-uv);
    weights[i+2]=Math.atan2(area,dot(vx,vy,vz,vx,vy,vz)-uv);
    for(let j=i;j<i+3;j++) {
      const p=weld[j],r=weld[nextCorner(j)];
      const k=Math.min(p,r)*pointsCount+Math.max(p,r);
      const old=edges.get(k);
      if(old===undefined)edges.set(k,j);
      else other[old]=other[old]===0?j+1:-1;
    }
  }
  for(const a of edges.values()){
    const b=other[a]-1;
    if(b<0)continue; // boundary or nonmanifold edge: don't bridge surfaces
    const i=a-a%3,j=b-b%3;
    if(dot(faces[i],faces[i+1],faces[i+2],faces[j],faces[j+1],faces[j+2])<crease)continue;
    const aa=nextCorner(a),bb=nextCorner(b);
    if(weld[a]===weld[b]){join(a,b);join(aa,bb);}
    else{join(a,bb);join(aa,b);}
  }
  const sums=new Float64Array(n*3);
  for(let i=0;i<n;i++)if(weights[i]){
    const f=i-i%3,g=find(i)*3,w=weights[i];
    sums[g]+=faces[f]*w;sums[g+1]+=faces[f+1]*w;sums[g+2]+=faces[f+2]*w;
  }
  for(let i=0;i<n;i++)if(weights[i]){
    const f=i-i%3,g=find(i)*3,j=(first+i)*6+3;
    let x=sums[g],y=sums[g+1],z=sums[g+2],l=Math.hypot(x,y,z);
    // A very narrow quantized face can disagree with an entire smooth fan.
    // In that case use its own normal instead of a grazing or inverted one.
    if(l<1e-12||dot(x,y,z,faces[f],faces[f+1],faces[f+2])<limit*l){
      x=faces[f];y=faces[f+1];z=faces[f+2];l=1;
    }
    const ox=v[j],oy=v[j+1],oz=v[j+2],ao=Math.hypot(ox,oy,oz);
    x/=l;y/=l;z/=l;
    if(retain && ao>1e-8 && dot(ox,oy,oz,faces[f],faces[f+1],faces[f+2])>=limit*ao) {
      // Keep well-aligned source normals on already smooth curved patches.
      // Fitting triangles on a tight curve can otherwise create tiny ripples.
      const agree=dot(x,y,z,ox,oy,oz)/ao;
      const t=Math.min(1,Math.max(0,(agree-retain.far)/(retain.near-retain.far)));
      if(t===1)continue;
      const k=t*t*(3-2*t),s=k/ao;
      x=x*(1-k)+ox*s;y=y*(1-k)+oy*s;z=z*(1-k)+oz*s;
    }
    const scale=ao/Math.hypot(x,y,z);
    v[j]=x*scale;v[j+1]=y*scale;v[j+2]=z*scale;
  }
}
function finish(node, vertices, keys) {
  const steel=node.material==='steel';
  const retain={near:Math.cos((steel?7:12)*Math.PI/180),far:Math.cos((steel?20:26)*Math.PI/180)};
  for(const run of node.partRuns)if(run.count>=3)repairRun(vertices,keys,run.first,run.count,run.id===1080?null:retain);
}
module.exports={finish,repairRun};
