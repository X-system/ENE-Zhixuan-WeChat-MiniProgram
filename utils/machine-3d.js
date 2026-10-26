/* ENE procedural 3D study. Meshes are derived from the supplied EA silhouette,
 * company EA/MA injection-unit photos, exposed screw and toggle photographs.
 * This is a conceptual assembly, not CAD or a dimensioned engineering model.
 * No network, external library, image capture, or page-data access is used. */
const {technicalSceneAt,technicalInfo}=require('./technical-scenes');
const PI=Math.PI,TAU=PI*2;
const colors={silver:[.66,.72,.77],bright:[.86,.9,.94],dark:[.16,.21,.26],black:[.065,.09,.12],teal:[.015,.51,.49],white:[.88,.92,.95],blue:[.03,.43,.85],cyan:[.13,.7,.9],warm:[.94,.43,.13],gold:[.68,.5,.23]};
const ids=['clamp','spacing','speed','stroke','clamp-stroke','mold','ejector','power','heat','dimension','weight','screw','application','material'];
const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function model(pos,scale,rot=[0,0,0]){const [x,y,z]=rot,cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);const rx=new Float32Array([1,0,0,0,0,cx,sx,0,0,-sx,cx,0,0,0,0,1]),ry=new Float32Array([cy,0,-sy,0,0,1,0,0,sy,0,cy,0,0,0,0,1]),rz=new Float32Array([cz,sz,0,0,-sz,cz,0,0,0,0,1,0,0,0,0,1]);const m=mul(mul(rz,ry),rx);for(let i=0;i<3;i++)for(let j=0;j<3;j++)m[i*4+j]*=scale[i];m[12]=pos[0];m[13]=pos[1];m[14]=pos[2];return m}
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=a=>{const s=Math.hypot(...a)||1;return a.map(v=>v/s)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function lookAt(eye,target){const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function ortho(w,h){return new Float32Array([2/w,0,0,0,0,2/h,0,0,0,0,-2/60,0,0,0,-1,1])}
function geometry(){const a=[];function tri(p,q,r,n){const normal=n||norm(cross(sub(q,p),sub(r,p)));for(const v of [p,q,r])a.push(...v,...normal)}function quad(p,q,r,s){tri(p,q,r);tri(p,r,s)}return {a,tri,quad}}
function boxMesh(){const g=geometry(),rings=[],e=.065,outline=[[-.5+e,-.5], [.5-e,-.5],[.5,-.5+e],[.5,.5-e],[.5-e,.5],[-.5+e,.5],[-.5,.5-e],[-.5,-.5+e]];for(const[x,k]of [[-.5,1-e],[-.5+e,1],[.5-e,1],[.5,1-e]])rings.push(outline.map(([y,z])=>[x,y*k,z*k]));for(let k=0;k<3;k++)for(let j=0;j<8;j++){let n=(j+1)%8;g.quad(rings[k][n],rings[k+1][n],rings[k+1][j],rings[k][j])}for(let j=1;j<7;j++){g.tri(rings[0][0],rings[0][j],rings[0][j+1],[-1,0,0]);g.tri(rings[3][0],rings[3][j+1],rings[3][j],[1,0,0])}return new Float32Array(g.a)}
function cylinderMesh(ratio=1,open=false){const g=geometry(),n=40;for(let i=0;i<n;i++){const t=i/n*TAU,u=(i+1)/n*TAU,p=[-.5,Math.cos(t),Math.sin(t)],q=[.5,Math.cos(t)*ratio,Math.sin(t)*ratio],r=[.5,Math.cos(u)*ratio,Math.sin(u)*ratio],s=[-.5,Math.cos(u),Math.sin(u)];const n1=norm([1-ratio,Math.cos(t),Math.sin(t)]),n2=norm([1-ratio,Math.cos(u),Math.sin(u)]);for(const[v,nm]of [[p,n1],[q,n1],[r,n2],[p,n1],[r,n2],[s,n2]])g.a.push(...v,...nm);if(!open){g.tri([-.5,0,0],s,p,[-1,0,0]);g.tri([.5,0,0],q,r,[1,0,0])}}return new Float32Array(g.a)}
function ringMesh(inner=.78,start=0,end=TAU){const g=geometry(),n=48;const p=(x,t,k=1)=>[x,Math.cos(t)*k,Math.sin(t)*k];for(let i=0;i<n;i++){const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n;g.quad(p(-.5,b),p(.5,b),p(.5,a),p(-.5,a));g.quad(p(.5,b,inner),p(-.5,b,inner),p(-.5,a,inner),p(.5,a,inner));g.quad(p(-.5,a,inner),p(-.5,a),p(-.5,b),p(-.5,b,inner));g.quad(p(.5,a),p(.5,a,inner),p(.5,b,inner),p(.5,b))}if(end-start<TAU-.01)for(const a of [start,end])g.quad(p(-.5,a),p(.5,a),p(.5,a,inner),p(-.5,a,inner));return new Float32Array(g.a)}
function helixMesh(){const g=geometry(),count=384,turns=8;for(let i=0;i<count;i++){const root=s=>.205-.075*s/count,at=(s,k,offset=0)=>[s/count*3.6-1.8+offset,Math.cos(s/count*TAU*turns)*k,Math.sin(s/count*TAU*turns)*k];g.quad(at(i,root(i)),at(i,.32),at(i+1,.32),at(i+1,root(i+1)));g.quad(at(i+1,root(i+1),.045),at(i+1,.32,.045),at(i,.32,.045),at(i,root(i),.045));g.quad(at(i,.32),at(i,.32,.045),at(i+1,.32,.045),at(i+1,.32));}return new Float32Array(g.a)}
// Machined face with a genuine through bore, rather than a dark disk on a box.
function platenMesh(){const g=geometry(),n=64;const p=(x,i,hole)=>{const t=i/n*TAU,c=Math.cos(t),s=Math.sin(t),r=hole?.24:1/Math.max(Math.abs(c),Math.abs(s));return [x,c*r,s*r]};for(let i=0;i<n;i++){for(const x of [-.5,.5])g.quad(p(x,i,0),p(x,i+1,0),p(x,i+1,1),p(x,i,1));g.quad(p(-.5,i,0),p(.5,i,0),p(.5,i+1,0),p(-.5,i+1,0));g.quad(p(.5,i,1),p(-.5,i,1),p(-.5,i+1,1),p(.5,i+1,1))}return new Float32Array(g.a)}
function profileMesh(points,frontOnly=false){const g=geometry();for(let i=1;i<points.length-1;i++){g.tri([...points[0],frontOnly?0:.5],[...points[i],frontOnly?0:.5],[...points[i+1],frontOnly?0:.5],[0,0,1]);if(!frontOnly)g.tri([...points[0],-.5],[...points[i+1],-.5],[...points[i],-.5],[0,0,-1])}if(!frontOnly)for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];g.quad([...a,-.5],[...b,-.5],[...b,.5],[...a,.5])}return new Float32Array(g.a)}
function sphereMesh(){const g=geometry(),n=24,k=16,p=(i,j)=>{const a=i/n*TAU,b=j/k*PI;return [Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)]};function tri(a,b,c){for(const v of [a,b,c])g.a.push(...v,...v)}for(let j=0;j<k;j++)for(let i=0;i<n;i++){if(j)tri(p(i,j),p(i+1,j),p(i+1,j+1));if(j<k-1)tri(p(i,j),p(i+1,j+1),p(i,j+1))}return new Float32Array(g.a)}
const cover=[[-.5,.5],[.5,.5],[.5,-.5],[-.34,-.5],[-.5,-.1]],eaHood=[[-.5,-.5],[.5,-.5],[.5,.5],[-.38,.5],[-.5,.1]],maHood=[[-.5,-.5],[.26,-.5],[.5,-.12],[.5,.5],[-.5,.5]];
function castingMesh(iy,iz){const g=geometry(),a=[[-1,-1],[1,-1],[1,1],[-1,1]],b=a.map(([y,z])=>[y*iy,z*iz]),p=(x,i,inner)=>[x,...(inner?b:a)[i]];for(let i=0;i<4;i++){const j=(i+1)%4;for(const x of [-.5,.5])g.quad(p(x,i,0),p(x,j,0),p(x,j,1),p(x,i,1));g.quad(p(-.5,i,0),p(.5,i,0),p(.5,j,0),p(-.5,j,0));g.quad(p(.5,i,1),p(-.5,i,1),p(-.5,j,1),p(.5,j,1))}return new Float32Array(g.a)}
const meshFactories={'rear-casting':()=>castingMesh(.38,.3),'moving-casting':()=>castingMesh(.28,.22),arrowhead:()=>cylinderMesh(0),panel:()=>profileMesh([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],true),sphere:sphereMesh,'cover-lower':()=>profileMesh(cover),'cover-face':()=>profileMesh(cover,true),'ea-hood':()=>profileMesh(eaHood),'ea-hood-face':()=>profileMesh(eaHood,true),'ma-hood':()=>profileMesh(maHood),'ma-hood-face':()=>profileMesh(maHood,true),box:boxMesh,cylinder:()=>cylinderMesh(),cone:()=>cylinderMesh(.22),'screw-root':()=>cylinderMesh(.63),ring:()=>ringMesh(),shell:()=>ringMesh(.81,PI/2,PI*1.5),band:()=>ringMesh(.85),platen:platenMesh,helix:helixMesh};
const sceneInfo={
 clamp:{title:'双肘杆锁模机构',parts:['尾板与固定长度机铰','活动模板','固定模板与模具'],phases:['活动模板处于开模位置','机铰展开，模板合拢','模具闭合，建立锁模力'],view:6.7},
 spacing:{title:'拉杆之间的净空间',parts:['水平净距','垂直净距','四根拉杆'],phases:['模具从四根拉杆之间安装','水平净距：内侧到内侧','垂直净距：内侧到内侧'],view:5.1,yaw:-1.35,pitch:.02},
 'clamp-stroke':{title:'活动模板的移动距离',parts:['活动模板','开模行程标尺','固定模板'],phases:['闭模位置作为起点','活动模板后移','到达开模示意位置'],view:6.7},
 mold:{title:'闭合模具的总厚度',parts:['活动模板','两半模具合计厚度','固定模板'],phases:['薄模安装示例','换一副较厚的模具','核对闭合模具总厚度'],view:5.8},
 speed:{title:'螺杆向喷嘴方向推进',parts:['螺杆轴向推进','料筒剖开观察','喷嘴出口'],phases:['注射起点，螺杆不旋转','螺杆沿轴向向前推进','熔料经喷嘴进入模具'],view:7.6,yaw:-.8},
 stroke:{title:'螺杆的轴向位移',parts:['螺杆起始位置','轴向行程标尺','喷嘴方向'],phases:['螺杆起始位置','向喷嘴方向移动','对照起点与终点的距离'],view:7.6,yaw:-.8},
 heat:{title:'加热圈向料筒供热',parts:['电缆与接线端','环抱料筒的加热圈','热量向内传入料筒'],phases:['电缆向加热圈供电','加热圈将电能转成热量','热量经料筒传入内部物料'],view:6.7},
 ejector:{title:'开模后的模内顶出',parts:['顶出板与顶杆','动模内的顶针','脱离动模的制品'],phases:['开模后，制品留在动模侧','顶出板带动顶针向前','制品脱离，顶出机构复位'],view:5.9},
 power:{title:'射台驱动与传动示例',parts:['驱动部分','传动与注射单元','射台支座与导轨'],phases:['观察驱动部分的位置','动力经传动部分输出','系统功率统计以设备文件为准'],view:7.6,yaw:-.8},
 dimension:{title:'ENE 整机外形',parts:['机身长度','机身宽度','含料斗的机身高度'],phases:['机身长度方向','机身宽度方向','机身高度方向'],view:11.8},
 weight:{title:'机座与安装支承',parts:['设备机座','支撑脚','承载基础'],phases:['设备由机座承载','支撑脚向下传递载荷','基础承担设备载荷'],view:11.8},
 screw:{title:'螺杆螺纹外径',parts:['螺旋棱外缘','外径测量两端','所选直径，单位 mm'],phases:['观察螺纹棱的外缘','测量外缘之间的直径','蓝色标尺表示当前所选外径'],view:6.7,yaw:-.16,pitch:-.12},
 application:{title:'当前行业的制品示例',parts:['制品外形','主要成型特征','行业示例，需核对模具'],phases:['查看所选行业的制品示例','转动观察主要成型特征','结合模具、材料与工艺核对'],view:5.9,pitch:.08},
 material:{title:'进料与塑化路径',parts:['料斗与进料口','螺杆旋转塑化','物料朝喷嘴方向输送'],phases:['颗粒从料斗进入进料口','螺杆旋转，物料向前输送','塑化物料在前端汇集'],view:7.6,yaw:-.8}
};
Object.assign(sceneInfo,technicalInfo);
const applicationInfo=[
 {name:'电子连接器',parts:['塑料绝缘壳体','针位孔槽与隔墙','连接器壳体示例'],note:'塑料壳体示例，不含金属端子'},
 {name:'眼镜/光学',parts:['镜框外形','镜圈与鼻梁连接','镜腿结构'],note:'镜框制品示例'},
 {name:'3C 数码',parts:['数码外壳','开口与加强筋','内部安装柱'],note:'数码产品壳体示例'},
 {name:'玩具制品',parts:['积木外形','顶部凸点','底部空腔'],note:'积木类玩具示例'},
 {name:'粉末冶金',parts:['注射坯件外形','齿形与中心孔','后续脱脂、烧结'],note:'注射坯件示例，仍需脱脂与烧结'},
 {name:'通用制品',parts:['容器外形','开口与薄壁','配套盖体'],note:'容器与盖体示例'}
];
function sceneAt(id,t=0,series='EA',context={}){
 const scene=technicalSceneAt(id,t,series,context);if(scene)return scene;
 id=ids.includes(id)?id:'dimension';const nodes=[],pins=[],m=((t%7.5)+7.5)%7.5/7.5,phase=Math.min(2,Math.floor(m*3)),wave=.5-.5*Math.cos(m*TAU);let info=sceneInfo[id],annotation='',note='';
 function add(kind,x,y,z,sx,sy,sz,c='silver',rot=[0,0,0],metal=1,tag=''){nodes.push({mesh:kind,pos:[x,y,z],scale:[sx,sy,sz],rot,color:colors[c]||c,metal,tag})}
 const box=(x,y,z,w,h,d,c,rot,tag)=>add('box',x,y,z,w,h,d,c,rot,1,tag);
 const cyl=(x,y,z,l,r,c,rot,tag)=>add('cylinder',x,y,z,l,r,r,c,rot,1,tag);
 const ring=(x,y,z,l,r,c,rot)=>add('ring',x,y,z,l,r,r,c,rot);
 function line(a,b,c='blue',r=.018,tag=''){const v=sub(b,a),l=Math.hypot(...v);if(l<.0001)return;add('cylinder',...a.map((p,i)=>(p+b[i])/2),l,r,r,c,[0,-Math.atan2(v[2],Math.hypot(v[0],v[1])),Math.atan2(v[1],v[0])],0,tag)}
 function link(a,b,depth=.13){const v=sub(b,a),l=Math.hypot(...v);add('box',...a.map((p,i)=>(p+b[i])/2),l,.14,depth,'silver',[0,0,Math.atan2(v[1],v[0])],1,'toggle-link')}
 function arrow(a,b,c='blue',r=.025){line(a,b,c,r);const v=sub(b,a);add('cone',...b,.17,.075,.075,c,[0,-Math.atan2(v[2],Math.hypot(v[0],v[1])),Math.atan2(v[1],v[0])],0)}
 function measure(a,b,c='blue'){line(a,b,c,.018,'measure');const v=norm(sub(b,a)),side=Math.abs(v[1])>.8?[.13,0,0]:[0,.13,0];for(const p of [a,b])line(sub(p,side),p.map((n,i)=>n+side[i]),c,.023)}
 const pin=(n,p)=>pins.push({text:String(n),pos:p});
 function bolt(x,y,z,r=.045,rot=[0,0,0]){cyl(x,y,z,.045,r,'dark',rot);cyl(x+.024,y,z,.008,r*.47,'black',rot)}
 function bolts(x,cy,cz,sy,sz){for(const y of [-1,1])for(const z of [-1,1])bolt(x,cy+y*sy,cz+z*sz)}
 function floor(w=8){box(0,-1.25,0,w,.05,3.6,'white');const n={mesh:'panel',pos:[0,-1.218,0],scale:[w*.8,2.8,1],rot:[-PI/2,0,0],color:[0,0,0],metal:0,unlit:1,fx:'shadow',opacity:.15};nodes.push(n)}
 function screwCore(x,y,z,scale=1,spin=0,tag='screw-core'){add('screw-root',x,y,z,3.65*scale,.205*scale,.205*scale,'silver',[spin,0,0],1,tag);add('helix',x,y,z,scale,scale,scale,'bright',[spin,0,0],1,'screw-flight');cyl(x-1.92*scale,y,z,.16*scale,.26*scale,'silver');ring(x-2.01*scale,y,z,.07*scale,.28*scale,'dark');add('cone',x-2.15*scale,y,z,.23*scale,.24*scale,.24*scale,'bright',[0,PI,0],1,'screw-tip')}
 function diameter(){floor(7);screwCore(-.25,.08,0,1.18,0);const r=.32*1.18,x=.8; // The radius comes from the actual flight mesh, not the barrel.
  // Fine outline marks the nominal outer envelope through opposing flight crests.
  const n=48;for(let j=0;j<n;j++){const a=j/n*TAU,b=(j+1)/n*TAU;line([x,.08+Math.cos(a)*r,Math.sin(a)*r],[x,.08+Math.cos(b)*r,Math.sin(b)*r],phase===1?'warm':'blue',.012)}
  for(const sign of [-1,1]){line([x,.08+sign*r,0],[1.66,.08+sign*r,0],'blue',.014);box(x,.08+sign*(r+.025),0,.15,.04,.2,'blue')}
  measure([1.57,.08-r,0],[1.57,.08+r,0],phase===2?'warm':'blue');
  const d=Number(context.diameter);annotation=(d>0?'Ø '+d+' mm':'螺杆螺纹外径');note='标尺跨越螺纹外缘，数值对应当前选项；不表示料筒外径';
  pin(1,[-.8,.52,.19]);pin(2,[1.58,.12,.04]);pin(3,[1.5,.85,.04]);
 }
 function application(){const index=Math.max(0,Math.min(5,Number(context.industryIndex)||0)),app=applicationInfo[index];info={...sceneInfo.application,title:app.name+' · 制品示例',parts:app.parts};annotation=app.name;note=app.note;floor(6);
  const from=nodes.length;
  if(index===0){box(0,-.35,0,2.7,.2,1.25,'teal');for(const z of [-.56,.56])box(0,.14,z,2.7,.88,.13,'teal');for(const x of [-1.28,1.28])box(x,.14,0,.14,.88,1.15,'teal');for(let x=-.95;x<=1;x+=.38){box(x,.14,0,.09,.82,1.03,'teal');for(const z of [-.25,.25])box(x+.18,-.22,z,.23,.025,.3,'black')}box(0,.52,.63,.65,.12,.13,'teal');pin(1,[-1.1,.7,.56]);pin(2,[.2,.35,.12]);pin(3,[1.28,.7,.54])}
  if(index===1){for(const sign of [-1,1]){add('ring',sign*.84,.2,.25,.14,.61,.73,'teal',[0,PI/2,0]);line([sign*1.38,.4,.22],[sign*1.46,.4,-1.38],'dark',.065);line([sign*1.46,.4,-1.38],[sign*1.35,.13,-1.64],'dark',.062)}line([-.24,.35,.25],[.24,.35,.25],'teal',.065);pin(1,[-.85,.83,.25]);pin(2,[0,.43,.25]);pin(3,[1.46,.52,-1])}
  if(index===2){box(0,-.31,0,2.65,.13,1.62,'teal');for(const z of [-.79,.79])box(0,-.02,z,2.65,.52,.095,'teal');for(const x of [-1.28,1.28])box(x,-.02,0,.095,.52,1.54,'teal');for(const x of [-1.07,1.07])for(const z of [-.56,.56]){add('ring',x,-.05,z,.34,.095,.095,'silver',[0,0,PI/2]);box(x,-.18,z,.15,.2,.26,'teal')}for(let x=-.6;x<=.6;x+=.3)box(x,-.17,0,.075,.2,1.33,'teal');box(-1.29,0,0,.024,.18,.53,'black');pin(1,[-1.2,.37,.66]);pin(2,[-1.32,.14,0]);pin(3,[1.07,.24,.56])}
  if(index===3){box(0,-.12,0,2.6,.77,1.6,'teal');for(const x of [-.82,0,.82])for(const z of [-.42,.42]){cyl(x,.4,z,.28,.26,'teal',[0,0,PI/2]);ring(x,.55,z,.015,.2,'teal',[0,0,PI/2])}box(0,-.52,0,2.21,.015,1.22,'dark');pin(1,[-1.2,.28,.77]);pin(2,[.82,.64,.42]);pin(3,[.8,-.47,.78])}
  if(index===4){ring(0,-.02,0,.52,.95,'silver',[0,PI/2,0]);for(let j=0;j<16;j++){const a=j/16*TAU;box(Math.cos(a)*.98,Math.sin(a)*.98-.02,0,.29,.21,.52,'silver',[0,0,a])}ring(0,-.02,0,.62,.55,'silver',[0,PI/2,0]);pin(1,[-.8,.87,.25]);pin(2,[.34,.37,.34]);pin(3,[.86,-.45,.25])}
  if(index===5){box(-.35,-.6,0,2.07,.11,1.5,'teal');for(const z of [-.72,.72])box(-.35,-.05,z,2.07,1.0,.08,'teal');for(const x of [-1.34,.64])box(x,-.05,0,.08,1,1.5,'teal');box(1.31,-.65,.07,.98,.1,1.65,'white');for(const z of [-.74,.88])box(1.31,-.56,z,.98,.12,.05,'white');pin(1,[-1.26,.56,.67]);pin(2,[-.35,.45,.74]);pin(3,[1.48,-.4,.86])}
  const turn=Math.sin(m*TAU)*.16;for(const n of nodes.slice(from))n.groupYaw=turn;for(const p of pins){const[x,y,z]=p.pos;p.pos=[x*Math.cos(turn)+z*Math.sin(turn),y,-x*Math.sin(turn)+z*Math.cos(turn)]}
 }
 if(id==='screw')diameter();else application();
 return {nodes,pins,phase,progress:m,info,annotation,note};
}
const vert=`attribute vec3 aP;attribute vec3 aN;uniform mat4 uM;uniform vec3 uS;uniform mat4 uVP;uniform vec4 uUV;varying vec3 vN;varying vec3 vP;varying vec2 vUV;varying vec2 vLocal;void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=normalize(mat3(uM)*(aN/(uS*uS)));vUV=uUV.xy+(aP.xy+vec2(.5))*uUV.zw;vLocal=aP.xy;gl_Position=uVP*w;}`;
const frag=`precision mediump float;uniform vec3 uC;uniform vec3 uEye;uniform float uMetal;uniform float uOpacity;uniform float uEmission;uniform float uUnlit;uniform float uHasTex;uniform float uFx;uniform sampler2D uTex;varying vec3 vN;varying vec3 vP;varying vec2 vUV;varying vec2 vLocal;void main(){vec4 tex=uHasTex>.5?texture2D(uTex,vUV):vec4(1.);vec3 base=uC*tex.rgb;vec3 N=normalize(vN),V=normalize(uEye-vP),L=normalize(vec3(-.55,1.1,1.7));float key=max(0.,dot(N,L)),fill=max(0.,dot(N,normalize(vec3(.8,.45,-1.)))),top=max(0.,N.y);float spec=pow(max(0.,dot(N,normalize(L+V))),60.);float rim=pow(1.-max(0.,dot(N,V)),3.);vec3 lit=base*(.38+.43*key+.16*fill+.07*top)+vec3(.85,.92,1.)*spec*.45*uMetal+vec3(.1,.15,.2)*rim*.2*uMetal;vec3 color=mix(lit,base,uUnlit)+base*uEmission;float alpha=uOpacity*tex.a;if(uFx>.5){float r=dot(vLocal*2.,vLocal*2.);alpha*=exp(-r*(uFx>1.5?2.6:3.4))*(1.-smoothstep(.55,1.1,r));}if(alpha<.005)discard;gl_FragColor=vec4(color,alpha);}`;
const textureSources={ea:'/assets/technical-native/ene-ea-atlas.jpg',ma:'/assets/technical-native/ene-ma-atlas.jpg',logo:'/assets/technical-native/ene-mark.png'};
function createMachineRenderer(canvas,options={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:!!options.capture});if(!gl)throw Error('3D canvas unavailable');
 const shaders=[];function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg)}shaders.push(s);return s}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('3D shader link failed');
 const attr={p:gl.getAttribLocation(program,'aP'),n:gl.getAttribLocation(program,'aN')},uni={};for(const key of ['uM','uS','uVP','uC','uEye','uMetal','uUV','uTex','uOpacity','uEmission','uUnlit','uHasTex','uFx'])uni[key]=gl.getUniformLocation(program,key);
 const buffers={},textures={};let disposed=false,yaw=0,pitch=0,zoom=1,width=360,height=260,lastVP=identity();
 const whiteTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,whiteTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 function loadTexture(key){if(textures[key])return textures[key];const entry={texture:gl.createTexture(),ready:false,error:false};textures[key]=entry;let img;try{img=options.createImage?options.createImage():canvas.createImage?canvas.createImage():typeof Image!=='undefined'?new Image():null;if(!img)throw Error('Image decoder unavailable');entry.image=img;img.onload=()=>{if(disposed)return;gl.bindTexture(gl.TEXTURE_2D,entry.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);entry.ready=true;if(options.onAssetReady)options.onAssetReady()};img.onerror=()=>{if(disposed)return;entry.error=true;if(options.onAssetError)options.onAssetError()};img.src=(options.assetRoot||'')+textureSources[key]}catch(_){entry.error=true;if(options.onAssetError)options.onAssetError()}return entry}
 function projectPoint(p){const v=p.concat(1),clip=[0,0,0,0];for(let r=0;r<4;r++)for(let c=0;c<4;c++)clip[r]+=lastVP[c*4+r]*v[c];return {x:(clip[0]/clip[3]+1)*50,y:(1-clip[1]/clip[3])*50}}
 function resize(w,h,dpr=1){width=Math.max(1,w);height=Math.max(1,h);canvas.width=Math.round(width*Math.min(dpr,2));canvas.height=Math.round(height*Math.min(dpr,2));gl.viewport(0,0,canvas.width,canvas.height)}
 resize(options.width||360,options.height||260,options.dpr||1);
 function draw(id,time=0,series='EA',context={}){
  if(disposed)return null;const scene=sceneAt(id,time,series,context),info=scene.info,cam=info.camera||{};const ay=(cam.yaw===undefined?.42+(info.yaw||0):cam.yaw)+yaw,ap=Math.max(-.12,Math.min(1.1,(cam.pitch===undefined?.28+(info.pitch||0):cam.pitch)+pitch)),target=cam.center||[0,.12,0],eye=[target[0]+Math.sin(ay)*12, target[1]+Math.sin(ap)*10,target[2]+Math.cos(ay)*12];const view=lookAt(eye,target),w=Math.max(info.view,(info.minHeight||3.1)*width/height)/zoom,h=w*height/width;const vp=mul(ortho(w,h),view);lastVP=vp;
  gl.clearColor(.955,.972,.984,1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniformMatrix4fv(uni.uVP,false,vp);gl.uniform3fv(uni.uEye,eye);gl.uniform1i(uni.uTex,0);gl.activeTexture(gl.TEXTURE0);
  const translucent=n=>(n.opacity!==undefined&&n.opacity<1)||n.fx||n.texture==='logo';const sorted=scene.nodes.filter(n=>!translucent(n)).concat(scene.nodes.filter(translucent));
  for(const node of sorted){if(!buffers[node.mesh]){const vertices=meshFactories[node.mesh]();const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);buffers[node.mesh]={buffer:b,count:vertices.length/6}}
   const mesh=buffers[node.mesh];gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);gl.enableVertexAttribArray(attr.p);gl.enableVertexAttribArray(attr.n);gl.vertexAttribPointer(attr.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(attr.n,3,gl.FLOAT,false,24,12);
   let matrix=model(node.pos,node.scale,node.rot);if(node.groupYaw)matrix=mul(model([0,0,0],[1,1,1],[0,node.groupYaw,0]),matrix);
   const tex=node.texture?loadTexture(node.texture):null;if(disposed)return null;gl.bindTexture(gl.TEXTURE_2D,tex&&tex.ready?tex.texture:whiteTexture);gl.uniform1f(uni.uHasTex,tex&&tex.ready?1:0);gl.uniform4fv(uni.uUV,node.uv||[0,0,1,1]);
   if(translucent(node)){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}else{gl.disable(gl.BLEND);gl.depthMask(true)}if(node.overlay)gl.disable(gl.DEPTH_TEST);else gl.enable(gl.DEPTH_TEST);
   gl.uniformMatrix4fv(uni.uM,false,matrix);gl.uniform3fv(uni.uS,node.scale);gl.uniform3fv(uni.uC,node.color);gl.uniform1f(uni.uMetal,node.metal===undefined?1:node.metal);gl.uniform1f(uni.uOpacity,node.opacity===undefined?1:node.opacity);gl.uniform1f(uni.uEmission,node.emission||0);gl.uniform1f(uni.uUnlit,node.unlit||0);gl.uniform1f(uni.uFx,node.fx==='shadow'?2:node.fx==='glow'?1:0);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }gl.depthMask(true);
  return {phase:scene.phase,phaseLabel:scene.phaseLabel||info.phases[scene.phase],progress:scene.progress,parts:info.parts,title:info.title,annotation:scene.annotation,note:scene.note,metrics:scene.metrics||[],texturesReady:Object.values(textures).every(x=>x.ready),labels:scene.pins.map(p=>{const s=projectPoint(p.pos);return {text:p.text,kind:p.kind||'pin',tone:p.tone||'blue',x:Math.round(s.x*10)/10,y:Math.round(s.y*10)/10}}).filter(p=>p.x>2&&p.x<98&&p.y>5&&p.y<94)};
 }
 return {draw,resize,projectPoint,orbit(dx,dy){yaw=Math.max(-1.2,Math.min(1.2,yaw-dx*.009));pitch=Math.max(-.35,Math.min(.6,pitch+dy*.006))},resetView(){yaw=0;pitch=0;zoom=1},setZoom(v){if(!Number.isFinite(v))return;zoom=Math.max(.75,Math.min(2.4,v))},dispose(){if(disposed)return;disposed=true;for(const m of Object.values(buffers))gl.deleteBuffer(m.buffer);for(const s of shaders)gl.deleteShader(s);for(const tex of Object.values(textures))gl.deleteTexture(tex.texture);gl.deleteTexture(whiteTexture);gl.deleteProgram(program)},getStats(){return {meshCount:Object.keys(buffers).length,triangles:Object.values(buffers).reduce((s,m)=>s+m.count/3,0),textureCount:Object.keys(textures).length,texturesReady:Object.values(textures).every(x=>x.ready),disposed}}};
}
module.exports={createMachineRenderer,sceneAt,sceneInfo,applicationInfo,ids,meshFactories};
