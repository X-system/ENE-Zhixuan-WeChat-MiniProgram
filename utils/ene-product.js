// Front silhouettes and panel boundaries measured from the user's EA photograph
// and the archived company MA front photograph. Coordinates are image pixels.
// Photographic details are mapped to separate 3D panels, never one full billboard.
const PI=Math.PI;
const paint=[.95,.955,.96],teal=[0,.65,.63],cabinet=[.43,.44,.45];
const profiles={
 EA:{size:[1312,556],origin:[20,530],scale:125,cover:[20,98,438,372],chamfer:65,door:[438,118,750,355],console:[755,151,830,325],hood:[960,132,1200,292],base:[225,350,1248,528],hopper:[905,0,1004,124],depth:2.64,chute:[508,408,700,475]},
 MA:{size:[1000,1000],origin:[50,674],scale:89,cover:[50,368,346,563],chamfer:47,door:[346,383,563,548],console:[567,404,628,511],hood:[698,431,908,508],base:[205,544,938,672],hopper:[687,294,759,384],depth:2.64,chute:[399,588,536,634]}
};
function productNodes(h,series='EA',mode='exterior',time=0){
 const p=profiles[series]||profiles.EA,tex=series==='MA'?'ma':'ea',s=p.scale,ox=p.origin[0],oy=p.origin[1],depth=p.depth,zf=depth/2;
 const X=x=>(x-ox)/s-5,Y=y=>(oy-y)/s-1.2;
 const b=(rect,z,d,c='white',tag='')=>{const[x1,y1,x2,y2]=rect;h.box((X(x1)+X(x2))/2,(Y(y1)+Y(y2))/2,z,(x2-x1)/s,(y2-y1)/s,d,c,[0,0,0],tag)};
 function decal(rect,z,uv,tag,mesh='panel'){const[x1,y1,x2,y2]=rect;const n=h.add(mesh,(X(x1)+X(x2))/2,(Y(y1)+Y(y2))/2,z,(x2-x1)/s,(y2-y1)/s,1,'white');n.color=[1,1,1];n.texture='details';n.uv=[uv[0]/1024,1-uv[3]/1024,(uv[2]-uv[0])/1024,(uv[3]-uv[1])/1024];n.unlit=1;n.decal=true;n.tag=tag;return n;}
 function surface(rect,z=zf+.015,mesh='panel',tag=''){const[x1,y1,x2,y2]=rect;
  if(tag==='control-face')return decal(rect,z,[0,0,352,704],tag);
  const n=h.add(mesh,(X(x1)+X(x2))/2,(Y(y1)+Y(y2))/2,z,(x2-x1)/s,(y2-y1)/s,1,paint);n.material='paint';n.roughness=.4;n.tag=tag||'clean-case-panel';
  if(mesh==='cover-face')n.color=teal;
  if(tag==='cabinet-front')n.color=cabinet;
  if(tag==='glass-window'){n.color=[.26,.3,.32];n.opacity=.16;n.roughness=.12;}
  if(tag==='injection-cover-face'&&series==='MA')n.color=teal;
  return n;}

 const base=p.base,c=p.cover,door=p.door,hood=p.hood,console=p.console;
 // Actual cabinet step and left overhang, open take-out chute and support beam.
 if(mode!=='weight')b([base[0],base[1]+12,base[2],base[3]],-.17,depth*.89,cabinet,'machine-base');else{b(base,-1.15,.1,'dark','cabinet-back-wall');b([base[0],base[3]-9,base[2],base[3]],0,depth,'dark');for(const x of [X(base[0]),X(base[2])])h.box(x,(Y(base[1])+Y(base[3]))/2,0,.07,(base[3]-base[1])/s,depth,'dark')}b([base[0],base[1],base[2],base[1]+12],0,depth,'silver');
 if(mode!=='weight'){const q=p.chute;for(const rect of [[base[0],base[1],base[2],q[1]],[base[0],q[3],base[2],base[3]],[base[0],q[1],q[0],q[3]],[q[2],q[1],base[2],q[3]]])surface(rect,zf*.91,'panel','cabinet-front');const cx=(X(q[0])+X(q[2]))/2,cy=(Y(q[1])+Y(q[3]))/2,w=(q[2]-q[0])/s,hh=(q[3]-q[1])/s;for(const x of [X(q[0]),X(q[2])])h.box(x,cy,1.13,.045,hh,.27,'silver');for(const y of [Y(q[1]),Y(q[3])])h.box(cx,y,1.13,w,.045,.27,'silver');h.box(cx,cy,1.013,w-.05,hh-.05,.01,'black');}

 else{
  const xl=X(base[0]),xr=X(base[2]),yt=Y(base[1]),yb=Y(base[3]);
  for(const x of [xl,xl+(xr-xl)*.48,xr])h.box(x,(yt+yb)/2,zf*.95,.09,yt-yb,.1,'silver');
  for(const y of [yt,yb])h.box((xl+xr)/2,y,zf*.95,xr-xl,.08,.13,'silver');
 // Weight study: show the real base beam and foot load path.
   for(const z of [-.85,.85]){h.box(.45,-.85,z,7.35,.18,.2,'silver');for(const x of [-2.8,.5,3.8])h.box(x,-.62,z,.17,.54,.17,'dark')}
   for(const x of [-2.8,.5,3.8])h.box(x,-.86,0,.16,.16,2.05,'silver'); }
 // White upper and teal chamfered lower clamp cover, faithful to front outline.
 b([c[0],c[1],c[2],c[1]+(c[3]-c[1])*.445],0,depth,paint,'clamp-cover');
 const lower=[c[0],c[1]+(c[3]-c[1])*.445,c[2],c[3]];
 const n=h.add('cover-lower',(X(lower[0])+X(lower[2]))/2,(Y(lower[1])+Y(lower[3]))/2,0,(lower[2]-lower[0])/s,(lower[3]-lower[1])/s,depth,teal);n.material='paint';n.tag='chamfered-cover';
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
 const supportBottom=Y(base[1])+.05,supportTop=Y(hood[3])-.02;for(const z of [-.46,.46]){h.box(hx-.1,supportBottom-.03,z,3.0,.08,.12,'silver');for(const x of [hx-.72,hx+.72])h.box(x,(supportBottom+supportTop)/2,z,.28,Math.max(.08,supportTop-supportBottom),.27,'silver')}h.box(hx,supportTop,0,2.65,.075,1.25,'silver');
 const axisY=Y(hood[3])+.39;
 h.cyl(X(hood[0])-.68,axisY,0,1.38,.14,'teal');for(const z of [-.3,.3])h.cyl(X(hood[0])-.62,axisY,z,1.18,.046,'bright');
 const housing=h.add(series==='MA'?'ma-hood':'ea-hood',hx,hy,0,(hood[2]-hood[0])/s,(hood[3]-hood[1])/s,1.5,series==='MA'?teal:paint);housing.material='paint';housing.tag='series-injection-hood';
 if(mode==='power'){housing.opacity=.15;const a=surface(hood,.77,series==='MA'?'ma-hood-face':'ea-hood-face');a.opacity=.16;
  for(const x of [hx-.62,hx-.04,hx+.53]){const band=h.add('band',x,axisY,0,.32,.25,.25,'warm');band.emission=.35+.18*Math.sin(time*3);h.box(x,axisY+.3,.13,.16,.12,.17,'dark')}
  if(series==='MA')for(const z of [-.39,.39])h.cyl(hx+.2,axisY,z,1.2,.19,'silver');else{h.box(hx+.35,axisY+.42,0,.67,.49,.57,'dark');for(let j=0;j<5;j++)h.box(hx+.35,axisY+.24+j*.1,.31,.67,.025,.04,'black')}
 }else surface(hood,.77,series==='MA'?'ma-hood-face':'ea-hood-face','injection-cover-face');
 const bandHeight=(hood[3]-hood[1])*.3;const frontZ=.792;
 if(series==='MA'){const topBand=[hood[0]+9,hood[1]+4,hood[2]-8,hood[1]+bandHeight];surface(topBand,frontZ,'panel','white-pressure-panel');}
 else{const ventBand=[hood[0]+24,hood[1]+8,hood[2]-10,hood[1]+bandHeight];const g=surface(ventBand,frontZ,'panel','teal-vent-panel');g.color=teal;for(let i=0;i<25;i++){const x=X(ventBand[0]+7+i*(ventBand[2]-ventBand[0]-14)/24);h.box(x,Y((ventBand[1]+ventBand[3])/2),frontZ+.004,.009,(ventBand[3]-ventBand[1]-9)/s,.009,'dark',[0,0,-.3]);}}
 const nameRect=[hood[0]+(hood[2]-hood[0])*.50,hood[1]+(series==='MA'?4:bandHeight+5),hood[2]-8,hood[1]+(series==='MA'?bandHeight-4:bandHeight+26)];decal(nameRect,.81,series==='MA'?[512,128,1024,238]:[512,0,1024,110],'model-nameplate');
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
 if(mode==='showroom')detailAssembly(h,p,series,{X,Y,zf,axisY,hx,hy});
 if(mode==='showroom'){
  const q=p.chute,cx=(X(q[0])+X(q[2]))/2,cy=(Y(q[1])+Y(q[3]))/2,w=(q[2]-q[0])/s,hh=(q[3]-q[1])/s;
  const tray=h.add('panel',cx,cy,1.04,w-.08,hh-.07,1,[.36,.39,.43]);tray.material='steel';tray.roughness=.23;tray.tag='takeout-tray-back';
  for(const sign of [-1,1]){const fold=h.add('panel',cx+sign*w*.32,cy,1.07,w*.27,hh-.08,1,[.61,.64,.68],[0,sign*.48,sign*.18]);fold.material='steel';fold.tag='takeout-tray-fold';}
  h.box(cx,Y(q[3])+.065,1.13,w-.04,.04,.10,'bright',null,'takeout-tray-lip');
 }
 // Cabinet leaves are physical panels; no pre-lit whole-photo billboards.
 const whiteStart=series==='MA'?p.console[2]+8:p.console[2]-52,end=p.base[2]-120;for(let i=0;i<3;i++){const x1=whiteStart+(end-whiteStart)*i/3+1,x2=whiteStart+(end-whiteStart)*(i+1)/3-1;surface([x1,p.base[1]+9,x2,p.base[3]-13],zf*.91+.035,'panel','electrical-cabinet-door');}
 decal([whiteStart+8,p.base[1]+12,whiteStart+46,p.base[1]+32],zf*.91+.041,[512,320,832,476],'cabinet-safety-label');
 for(const n of h.nodes){n.machine=true;if(!n.texture&&[paint,teal,cabinet].includes(n.color)){n.material='paint';n.roughness=.34;}if(mode==='showroom'){if(n.color===paint)n.color=[.95,.954,.974];else if(n.color===teal)n.color=[.008,.72,.747];else if(n.color===cabinet)n.color=[.411,.428,.462];}if(n.tag==='cover-fastener')n.roughness=.26;}
 return {supports,bounds:{min:[-5,-1.21,-depth/2],max:[5,top+.023,depth/2+.27]},electrical:[(X(console[0])+X(console[2]))/2,(Y(console[1])+Y(console[3]))/2,zf+.29],powerInlet:[X(base[2]-60),Y(base[1]+47),zf*.91+.02],injection:[hx,axisY+.25,.83],heat:[hx-.56,axisY,.8],base:[.4,-.7,1.35],feet:[3.8,-1.16,1.02],hopper:[cx,top+.023,0],profile:p};
}
// Independent cabinet skins, service doors, mold bay and injection assembly.
// Exterior proportions use company photographs; hidden construction is a study.
function detailAssembly(h,p,series,{X,Y,zf,axisY,hx,hy}){
 const {box,cyl,ring,line}=h,s=p.scale,b=p.base,c=p.cover,d=p.door,hh=p.hood;
 const tag=(n,t)=>{n.tag=t;return n};
 // Replace photographed window/interior with a true transparent glazing panel.
 for(const n of h.nodes)if(n.tag==='glass-window'){n.color=[.26,.3,.32];n.opacity=.48;n.color=[.075,.09,.11];n.tag='front-safety-glass';}
 const xl=X(c[0]),xr=X(c[2]),yt=Y(c[1]),yb=Y(c[3]),doorL=X(d[0]),doorR=X(d[2]),doorTop=Y(d[1]),doorBot=Y(d[3]);
 // Rear service cover mirrors the cabinet boundary, with louvres and latches.
 // The main white and chamfered teal solids already close the rear silhouette.
 for(const z of [-zf-.04,zf+.06])for(const side of [0,1])for(const y of [yt-.12,yb+.16]){const x=side?xr-.12:xl+(y<yb+.2?(xr-xl)*.2:.12);tag(cyl(x,y,z,.028,.022,'dark',[0,PI/2,0]),'cover-fastener');}
 for(let j=0;j<14;j++)box(xl+.38,(yt+yb)/2+.22-j*.05,-zf-.025,.4,.017,.018,'dark');
 // Actual sliding door tracks and back glazing: mold remains visible from both sides.
 for(const z of [-zf,zf]){
  for(const y of [doorBot-.05,doorTop+.05])box((doorL+doorR)/2,y,z,doorR-doorL+.15,.065,.08,'dark');
  for(const x of [doorL+.055,doorR-.055])box(x,(doorTop+doorBot)/2,z,.08,doorTop-doorBot,.09,'silver');
  if(z<0){const glass=h.add('panel',(doorL+doorR)/2,(doorTop+doorBot)/2,z,doorR-doorL-.16,doorTop-doorBot-.13,1,[.26,.3,.32]);glass.opacity=.13;glass.roughness=.12;glass.tag='rear-safety-glass';}
 }
 const bayY=(doorTop+doorBot)/2,moving=doorL+.85,fixed=doorR-.23,rear=xl+.65;
 for(const y of [bayY-.67,bayY+.67])for(const z of [-.77,.77])tag(cyl((rear+fixed)/2,y,z,fixed-rear+.35,.048,'bright'),'tie-bar');
 for(const [x,kind]of [[rear,'rear-platen'],[moving,'moving-platen'],[fixed,'fixed-platen']]){
  const n=h.add(kind==='rear-platen'?'rear-casting':kind==='moving-platen'?'moving-casting':'platen',x,bayY,0,.17,.76,.85,'silver');n.tag=kind;
  for(const y of [-.66,.66])for(const z of [-.75,.75]){ring(x+.1,bayY+y,z,.065,.083,'dark');cyl(x+.14,bayY+y,z,.05,.064,'bright');}
 }
 box((moving+fixed)/2,bayY,0,fixed-moving-.2,1.04,1.13,'silver',null,'mold-tool');
 box((moving+fixed)/2,bayY,0,.018,1.07,1.16,'dark',null,'mold-parting-line');
 for(const z of [-.54,.54])for(const sy of [-1,1]){
  const a=[rear+.14,bayY+sy*.54,z],k=[(rear+moving)/2,bayY+sy*.27,z],e=[moving-.12,bayY+sy*.54,z];
  for(const [v,w]of [[a,k],[k,e]])tag(line(v,w,'silver',.075),'toggle-link');
  for(const v of [a,k,e])cyl(...v,.14,.1,'dark',[0,PI/2,0]);
 }
 // Mold ejector and carriage rails remain separate for future exploded studies.
 box(moving-.25,bayY,0,.08,.52,.65,'dark',null,'ejector-plate');
 for(const z of [-.22,.22])cyl(moving-.15,bayY,z,.44,.028,'bright');
 for(const z of [-.91,.91])box((rear+fixed)/2,doorBot-.09,z,fixed-rear+.6,.12,.12,'silver');
 // Injection protective top is teal, with physical cooling slots, not printed stripes.
 const hoodW=(hh[2]-hh[0])/s,hoodH=(hh[3]-hh[1])/s;
 box(hx,hy+hoodH*.5+.012,0,hoodW*.94,.055,1.47,series==='MA'?paint:teal,null,'injection-roof');
 for(let j=0;j<23;j++){const x=hx-hoodW*.43+j*hoodW*.86/22;box(x,hy+hoodH*.5+.046,0,.025,.009,1.01,'dark');}
 box(hx,hy,-.78,hoodW,hoodH,.04,series==='MA'?teal:paint,null,'rear-injection-skin');
 for(let j=0;j<14;j++)box(hx+hoodW*.32,hy+.24-j*.043,-.806,.29,.018,.018,'dark');

 // Two gauges and end-cap hardware project from the front skin.
 for(const x of [hx-hoodW*.39,hx-hoodW*.29]){cyl(x,hy+.16,.795,.035,.075,'bright',[0,PI/2,0]);cyl(x,hy+.16,.818,.012,.057,'white',[0,PI/2,0]);line([x,hy+.16,.827],[x+.026,hy+.197,.827],'dark',.005);}
 for(const x of [hx-hoodW*.44,hx+hoodW*.44])for(const y of [hy-hoodH*.36,hy+hoodH*.36])cyl(x,y,.8,.018,.017,'dark',[0,PI/2,0]);
 // Internal injection: distinct single/twin cylinders, feed barrel and servomotor.
 const motorZ=series==='MA'?-.36:0;
 for(const z of series==='MA'?[-.4,.4]:[motorZ]){cyl(hx+.35,axisY,z,1.35,series==='MA'?.17:.21,'silver',null,series+'-drive-cylinder');ring(hx+.99,axisY,z,.08,.21,'dark');}
 box(hx+.2,axisY+.45,-.12,.72,.48,.6,'dark',null,'plasticizing-servo');
 for(let j=0;j<7;j++)box(hx+.2,axisY+.26+j*.06,.197,.75,.021,.035,'black');
 cyl(hx-.7,axisY,0,1.6,.135,'teal',null,'barrel');
 for(let j=0;j<4;j++){const n=h.add('band',hx-1.24+j*.34,axisY,0,.25,.17,.17,teal);n.material='paint';n.tag='barrel-heater';}
 h.screw(hx-.65,axisY,0,.39,0,.4);
 // Cabinet door partitions, rear electrical panels, switch, hinges and underframe.
 const bx0=X(b[0]),bx1=X(b[2]),by0=Y(b[1]),by1=Y(b[3]),cw=bx1-bx0;
 for(const z of [-zf*.91,zf*.91]){
  if(z<0)box((bx0+bx1)/2,(by0+by1)/2,z,cw,by0-by1,.04,cabinet);
  for(const f of [.51,.65,.79]){const x=bx0+cw*f;box(x,(by0+by1)/2,z+(z>0?.025:-.025),.018,by0-by1-.08,.015,'dark');for(const y of [by0-.15,by1+.15])box(x+.045,y,z+(z>0?.03:-.03),.055,.07,.045,'dark');}
  if(z<0)for(let j=0;j<12;j++)box(bx1-.65,by0-.22-j*.045,z-.03,.7,.019,.012,'black');
 }
 box(bx1-.48,by0-.35,zf*.91+.04,.2,.2,.04,'gold',null,'isolator-switch');cyl(bx1-.48,by0-.35,zf*.91+.084,.04,.068,'warm',[0,PI/2,0]);
 for(const z of [-1.03,1.03])box((bx0+bx1)/2,by1-.025,z,cw+.12,.09,.15,'dark');
 for(const x of [bx0+.2,(bx0+bx1)/2,bx1-.18])for(const z of [-1.03,1.03]){cyl(x,-1.16,z,.06,.045,'silver',[0,0,PI/2]);cyl(x,-1.1875,z,.045,.13,'dark',[0,0,PI/2]);}
 // Electrical HMI support and external safety hoses follow visible reference routing.
 const con=p.console,ccx=(X(con[0])+X(con[2]))/2,ccy=(Y(con[1])+Y(con[3]))/2;
 box(ccx,ccy,zf+.03,(con[2]-con[0])/s+.035,(con[3]-con[1])/s+.03,.23,'silver',null,'HMI-housing');
 // Keep the actual face texture ahead of its solid housing.
 for(const n of h.nodes)if(n.tag==='control-face')n.pos[2]=zf+.285;
 line([ccx,ccy-.58,zf],[ccx,by0+.1,zf-.06],'dark',.055);
 line([ccx,by0+.1,zf-.06],[ccx+.35,by0+.02,.7],'dark',.055);
 for(const n of h.nodes){if(n.tag==='cover-fastener')n.metal=.7;if(n.tag==='front-safety-glass'||n.tag==='rear-safety-glass')n.metal=.25;}
}
module.exports={profiles,productNodes};
