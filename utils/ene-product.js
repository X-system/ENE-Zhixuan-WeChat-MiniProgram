// Front silhouettes and panel boundaries measured from the user's EA photograph
// and the archived company MA front photograph. Coordinates are image pixels.
// Photographic details are mapped to separate 3D panels, never one full billboard.
const PI=Math.PI;
const profiles={
 EA:{size:[1312,556],origin:[20,530],scale:125,cover:[20,98,438,372],chamfer:65,door:[438,118,750,355],console:[755,151,830,325],hood:[960,132,1200,292],base:[225,350,1270,528],hopper:[882,10,981,134],depth:2.64,chute:[508,408,700,475]},
 MA:{size:[1000,1000],origin:[50,674],scale:89,cover:[50,368,346,563],chamfer:47,door:[346,383,563,548],console:[567,404,628,511],hood:[698,431,908,508],base:[205,544,938,672],hopper:[687,294,759,384],depth:2.64,chute:[399,588,536,634]}
};
function productNodes(h,series='EA',mode='exterior',time=0){
 const p=profiles[series]||profiles.EA,tex=series==='MA'?'ma':'ea',s=p.scale,ox=p.origin[0],oy=p.origin[1],depth=p.depth,zf=depth/2;
 const X=x=>(x-ox)/s-5,Y=y=>(oy-y)/s-1.2;
 const b=(rect,z,d,c='white',tag='')=>{const[x1,y1,x2,y2]=rect;h.box((X(x1)+X(x2))/2,(Y(y1)+Y(y2))/2,z,(x2-x1)/s,(y2-y1)/s,d,c,[0,0,0],tag)};
 function surface(rect,z=zf+.015,mesh='panel',tag=''){const[x1,y1,x2,y2]=rect;const n=h.add(mesh,(X(x1)+X(x2))/2,(Y(y1)+Y(y2))/2,z,(x2-x1)/s,(y2-y1)/s,1,'white');n.texture=tex;n.uv=[x1/p.size[0],1-y2/p.size[1],(x2-x1)/p.size[0],(y2-y1)/p.size[1]];n.unlit=1;n.color=[1,1,1];n.tag=tag||'photo-panel';return n}
 const base=p.base,c=p.cover,door=p.door,hood=p.hood,console=p.console;
 // Actual cabinet step and left overhang, open take-out chute and support beam.
 if(mode!=='weight')b(base,-.17,depth*.89,'dark','machine-base');else{b(base,-1.15,.1,'dark','cabinet-back-wall');b([base[0],base[3]-9,base[2],base[3]],0,depth,'dark');for(const x of [X(base[0]),X(base[2])])h.box(x,(Y(base[1])+Y(base[3]))/2,0,.07,(base[3]-base[1])/s,depth,'dark')}b([base[0],base[1],base[2],base[1]+12],0,depth,'silver');
 if(mode!=='weight'){const q=p.chute;for(const rect of [[base[0],base[1],base[2],q[1]],[base[0],q[3],base[2],base[3]],[base[0],q[1],q[0],q[3]],[q[2],q[1],base[2],q[3]]])surface(rect,zf*.91,'panel','cabinet-front');const cx=(X(q[0])+X(q[2]))/2,cy=(Y(q[1])+Y(q[3]))/2,w=(q[2]-q[0])/s,hh=(q[3]-q[1])/s;for(const x of [X(q[0]),X(q[2])])h.box(x,cy,1.13,.045,hh,.27,'silver');for(const y of [Y(q[1]),Y(q[3])])h.box(cx,y,1.13,w,.045,.27,'silver');h.box(cx,cy,1.013,w-.05,hh-.05,.01,'black');}

 else{
  const xl=X(base[0]),xr=X(base[2]),yt=Y(base[1]),yb=Y(base[3]);
  for(const x of [xl,xl+(xr-xl)*.48,xr])h.box(x,(yt+yb)/2,zf*.95,.09,yt-yb,.1,'silver');
  for(const y of [yt,yb])h.box((xl+xr)/2,y,zf*.95,xr-xl,.08,.13,'silver');
 // Weight study: show the real base beam and foot load path.
   for(const z of [-.85,.85]){h.box(.45,-.85,z,7.35,.18,.2,'silver');for(const x of [-2.8,.5,3.8])h.box(x,-.62,z,.17,.54,.17,'dark')}
   for(const x of [-2.8,.5,3.8])h.box(x,-.86,0,.16,.16,2.05,'silver'); }
 // White upper and teal chamfered lower clamp cover, faithful to front outline.
 b([c[0],c[1],c[2],c[1]+(c[3]-c[1])*.445],0,depth,'white','clamp-cover');
 const lower=[c[0],c[1]+(c[3]-c[1])*.445,c[2],c[3]];
 const n=h.add('cover-lower',(X(lower[0])+X(lower[2]))/2,(Y(lower[1])+Y(lower[3]))/2,0,(lower[2]-lower[0])/s,(lower[3]-lower[1])/s,depth,'teal');n.tag='chamfered-cover';
 surface([c[0],c[1],c[2],lower[1]],zf+.02);surface(lower,zf+.022,'cover-face');
 // Window frame is a physical extrusion with a deep mold bay behind it.
 for(const y of [Y(door[1])-.035,Y(door[3])+.035])h.box((X(door[0])+X(door[2]))/2,y,0,(door[2]-door[0])/s,.07,depth*.9,'silver');for(const x of [X(door[0])+.035,X(door[2])-.035])h.box(x,(Y(door[1])+Y(door[3]))/2,0,.07,(door[3]-door[1])/s,depth*.9,'dark');
 const inset=12;for(const z of [-.67,.67])for(const y of [.28,1.52])h.cyl((X(door[0])+X(door[2]))/2,y,z,(door[2]-door[0])/s,.045,'bright');
 for(const x of [X(door[0])+1.0,X(door[2])-.22])h.box(x,.85,0,.16,1.65,1.7,'silver');
 surface([door[0]+inset,door[1]+inset,door[2]-inset,door[3]-inset],zf+.03,'panel','glass-window');
 for(const x of [X(door[0])+.04,X(door[2])-.04])h.box(x,(Y(door[1])+Y(door[3]))/2,zf+.08,.07,(door[3]-door[1])/s,.1,'silver');
 h.box(X(door[2])- .19,(Y(door[1])+Y(door[3]))/2,zf+.17,.045,.62,.09,'silver');
 // Control console projects in front of the window and retains the actual keys.
 b(console,zf+.14,.2,'white','control-panel');surface(console,zf+.26,'panel','control-face');
 // Injection axis, feed throat, support feet and chassis rails are modeled.
 const hx=(X(hood[0])+X(hood[2]))/2,hy=(Y(hood[1])+Y(hood[3]))/2;
 for(const z of [-.46,.46]){h.box(hx-.1,-.02,z,3.0,.08,.12,'dark');for(const x of [hx-.72,hx+.72])h.box(x,.24,z,.33,.45,.27,'silver')}
 const axisY=Y(hood[3])+.39;
 h.cyl(X(hood[0])-.68,axisY,0,1.38,.14,'teal');for(const z of [-.3,.3])h.cyl(X(hood[0])-.62,axisY,z,1.18,.046,'bright');
 const housing=h.add(series==='MA'?'ma-hood':'ea-hood',hx,hy,0,(hood[2]-hood[0])/s,(hood[3]-hood[1])/s,1.5,'white');housing.tag='series-injection-hood';
 if(mode==='power'){housing.opacity=.15;const a=surface(hood,.77,series==='MA'?'ma-hood-face':'ea-hood-face');a.opacity=.16;
  for(const x of [hx-.62,hx-.04,hx+.53]){const band=h.add('band',x,axisY,0,.32,.25,.25,'warm');band.emission=.35+.18*Math.sin(time*3);h.box(x,axisY+.3,.13,.16,.12,.17,'dark')}
  if(series==='MA')for(const z of [-.39,.39])h.cyl(hx+.2,axisY,z,1.2,.19,'silver');else{h.box(hx+.35,axisY+.42,0,.67,.49,.57,'dark');for(let j=0;j<5;j++)h.box(hx+.35,axisY+.24+j*.1,.31,.67,.025,.04,'black')}
 }else surface(hood,.77,series==='MA'?'ma-hood-face':'ea-hood-face','injection-cover-face');
 // Hopper's cone, cylindrical upper rim and feed adapter match its silhouette.
 const hp=p.hopper,cx=(X(hp[0])+X(hp[2]))/2,top=Y(hp[1]),bottom=Y(hp[3]),r=(hp[2]-hp[0])/s/2;
 h.cyl(cx,top-.18,0,.35,r,'white',[0,0,PI/2]);h.ring(cx,top,0,.045,r*1.015,'bright',[0,0,PI/2]);
 h.add('cone',cx,bottom+(top-bottom)*.34,0,(top-bottom)*.6,r,r,'white',[0,0,-PI/2]);h.cyl(cx,bottom-.17,0,.38,.115,'silver',[0,0,PI/2]);
 h.cyl(cx,(axisY+bottom-.47)/2,0,bottom-.47-axisY+.03,.1,'silver',[0,0,PI/2]);const feed=h.box(cx,bottom-.35,0,.62,.36,.54,'white');feed.opacity=.19;for(const zz of [-.25,.25])for(const xx of [-.28,.28])h.box(cx+xx,bottom-.35,zz,.035,.36,.035,'silver');h.add('screw-root',cx,bottom-.35,0,.475,.031,.031,'silver');h.add('helix',cx,bottom-.35,0,.13,.15,.15,'silver');h.box(cx+.48,bottom-.35,0,.29,.29,.32,'dark');h.box(cx,bottom-.5,0,.2,.14,.25,'silver');
 h.box(cx+.08,top-.52,.24,.035,.31,.018,'black');
 // EA single rear cylinder vs the MA pair, never the same injection assembly.
 const rearX=X(hood[2])+(series==='MA'?.12:.24);
 if(series==='MA')for(const z of [-.38,.38]){h.cyl(rearX,axisY,z,.35,.21,'silver');h.cyl(rearX+.2,axisY,z,.05,.23,'dark')}
 else{h.cyl(rearX,axisY,0,.5,.21,'dark');for(const y of [-.15,.15])for(const z of [-.15,.15])h.cyl(rearX,axisY+y,z,.54,.024,'bright');h.cyl(rearX+.28,axisY,0,.08,.23,'silver')}
 // Feet, small panel hardware and the stack light provide scale and identity.
 const supports=[X(base[0])+.2,-.05,X(base[2])-.18];for(const x of supports)for(const z of [-1,1])h.box(x,-1.17,z,.24,.08,.23,'dark');
 const lightX=X(c[0]+32),roof=Y(c[1]);h.cyl(lightX,roof+.24,0,.42,.025,'silver',[0,0,PI/2]);for(let j=0;j<3;j++)h.cyl(lightX,roof+.4+j*.09,0,.085,.055,j===0?'teal':j===1?'gold':'warm',[0,0,PI/2]);
 const mark=h.add('panel',X(c[0]+65),Y(c[1]+52),zf+.045,.75,.235,1,'white');mark.texture='logo';mark.uv=[0,0,1,1];mark.unlit=1;mark.opacity=1;mark.color=[1,1,1];mark.tag='ENE-mark';
 for(const n of h.nodes)n.machine=true;
 return {supports,bounds:{min:[-5,-1.21,-depth/2],max:[5,top+.023,depth/2+.27]},electrical:[(X(console[0])+X(console[2]))/2,(Y(console[1])+Y(console[3]))/2,zf+.29],powerInlet:[X(base[2]-60),Y(base[1]+47),zf*.91+.02],injection:[hx,axisY+.25,.83],heat:[hx-.56,axisY,.8],base:[.4,-.7,1.35],feet:[3.8,-1.16,1.02],hopper:[cx,top+.023,0],profile:p};
}
module.exports={profiles,productNodes};
