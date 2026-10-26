/* ENE procedural 3D study. Meshes are derived from the supplied EA silhouette,
 * company EA/MA injection-unit photos, exposed screw and toggle photographs.
 * This is a conceptual assembly, not CAD or a dimensioned engineering model.
 * No network, external library, image capture, or page-data access is used. */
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
function cradleMesh(){const g=geometry(),a=[[-.5,-.5],[.5,-.5],[.5,.5],[.35,.5],[.22,-.12],[-.26,-.12],[-.38,.3],[-.5,.3]];const p=(i,z)=>[a[i][0],a[i][1],z];for(let i=0;i<a.length;i++){const j=(i+1)%a.length;g.quad(p(i,-.5),p(j,-.5),p(j,.5),p(i,.5))} // Concave U profile: triangulate the bottom and two rising shoulders.
 for(const [i,j,k]of [[0,1,4],[0,4,5],[1,2,3],[1,3,4],[0,5,6],[0,6,7]])for(const z of [-.5,.5])g.tri(p(i,z),p(j,z),p(k,z),[0,0,z<0?-1:1]);return new Float32Array(g.a)}
function beltMesh(){const g=geometry(),a=[],b=[];for(const [y,r,start]of [[.81,.22,-PI/2],[0,.34,PI/2]])for(let i=0;i<=24;i++){const t=start+i/24*PI;a.push([y+Math.cos(t)*r,Math.sin(t)*r]);b.push([y+Math.cos(t)*(r-.035),Math.sin(t)*(r-.035)])}const p=(x,i,inside)=>[x,...(inside?b:a)[i]];for(let i=0;i<a.length;i++){const j=(i+1)%a.length;g.quad(p(-.5,i,0),p(.5,i,0),p(.5,j,0),p(-.5,j,0));g.quad(p(-.5,j,1),p(.5,j,1),p(.5,i,1),p(-.5,i,1));for(const x of [-.5,.5])g.quad(p(x,i,0),p(x,i,1),p(x,j,1),p(x,j,0))}return new Float32Array(g.a)}
const meshFactories={box:boxMesh,cylinder:()=>cylinderMesh(),cone:()=>cylinderMesh(.22),'screw-root':()=>cylinderMesh(.63),ring:()=>ringMesh(),shell:()=>ringMesh(.81,PI/2,PI*1.5),band:()=>ringMesh(.85),platen:platenMesh,cradle:cradleMesh,belt:beltMesh,helix:helixMesh};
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
const applicationInfo=[
 {name:'电子连接器',parts:['塑料绝缘壳体','针位孔槽与隔墙','连接器壳体示例'],note:'塑料壳体示例，不含金属端子'},
 {name:'眼镜/光学',parts:['镜框外形','镜圈与鼻梁连接','镜腿结构'],note:'镜框制品示例'},
 {name:'3C 数码',parts:['数码外壳','开口与加强筋','内部安装柱'],note:'数码产品壳体示例'},
 {name:'玩具制品',parts:['积木外形','顶部凸点','底部空腔'],note:'积木类玩具示例'},
 {name:'粉末冶金',parts:['注射坯件外形','齿形与中心孔','后续脱脂、烧结'],note:'注射坯件示例，仍需脱脂与烧结'},
 {name:'通用制品',parts:['容器外形','开口与薄壁','配套盖体'],note:'容器与盖体示例'}
];
function sceneAt(id,t=0,series='EA',context={}){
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
 function floor(w=8){box(0,-1.48,0,w,.07,3.8,'white');for(let x=-3;x<=3;x++)box(x,-1.44,0,.006,.003,3.4,[.86,.9,.93]);for(let z=-1;z<=1;z++)box(0,-1.439,z,Math.min(w,7),.003,.006,[.86,.9,.93])}
 function plate(x,moving=false){add('platen',x,0,0,.29,1.18,1.02,'silver');add('platen',x+.16,0,0,.045,1.08,.94,'bright'); // Raised machined face, central nozzle bore remains open.
  for(const y of [-.88,.88])for(const z of [-.78,.78]){ring(x,y,z,.38,.123,'dark');cyl(x+.22,y,z,.08,.113,'silver')}
  for(const z of [-.7,.7]){box(x-.2,0,z,.19,1.88,.12,'silver');box(x-.27,0,z,.08,1.48,.06,'dark');for(const y of [-.64,0,.64])box(x-.24,y,z,.12,.075,.43,'silver')}
  for(const y of [-.56,.56]){box(x+.19,y,0,.016,.022,1.34,'dark');for(const z of [-.48,0,.48])bolt(x+.21,y+.12,z,.027)}
  for(const z of [-.77,.77]){box(x,-1.24,z,.66,.16,.3,'dark');if(moving)box(x,-1.34,z,.44,.12,.28,'silver')}
 }
 function clamping(){floor(7);for(const y of [-.88,.88])for(const z of [-.78,.78]){cyl(.22,y,z,4.62,.085,'bright');ring(-2.03,y,z,.13,.14,'dark');cyl(-2.15,y,z,.18,.13,'silver')}
  const opening=id==='clamp'?(m<.4?1-m/.4:m>.85?(m-.85)/.15:0):wave,moving=1-opening;
  plate(-1.55);plate(2.2);plate(moving,true);
  // Two equal links keep their length through the complete motion. The centre
  // crosshead follows the intersection of fixed-length coupling links.
  const rear=-1.23,end=moving-.27,kx=(rear+end)/2,knee=.9-Math.sqrt(Math.max(0,1-((end-rear)/2)**2)),crossX=kx-Math.sqrt(Math.max(0,.8*.8-knee*knee));
  for(const z of [-.59,.59]){for(const sign of [-1,1]){const a=[rear,sign*.9,z],b=[kx,sign*knee,z],c=[end,sign*.9,z];link(a,b);link(b,c);link([crossX,0,z],b,.095);for(const p of [a,b,c]){cyl(...p,.22,.12,'dark',[0,PI/2,0]);cyl(p[0],p[1],p[2]+.12,.018,.058,'bright',[0,PI/2,0])}}
   box(crossX,0,z,.17,.28,.22,'dark')}
  cyl(-2.02,0,0,.64,.22,'dark');cyl((crossX-2.05)/2,0,0,crossX+2.05,.075,'bright');
  for(const z of [-.8,.8])box(.1,-1.34,z,4.8,.09,.15,'dark');
  box(1.8,0,0,.4,1.25,1.2,'dark');box(moving+.4,0,0,.4,1.25,1.2,'silver'); // Both mold halves meet at x=1.6 when closed.
  for(const y of [-.45,.45])for(const z of [-.4,.4])bolt(moving+.61,y,z,.033);
  if(id==='clamp'&&phase===2){arrow([.65,1.48,0],[1.35,1.48,0]);arrow([2.4,1.48,0],[1.7,1.48,0])}
  if(id==='clamp-stroke'){measure([moving,-1.16,1.14],[1,-1.16,1.14]);line([1,-.6,1.14],[1,-1.29,1.14],'cyan',.012)}
  pin(1,[-1.15,.8,.66]);pin(2,[moving,1.23,.8]);pin(3,[2.2,1.23,.8]);
 }
 function spacing(){floor(5);plate(1);for(const y of [-.88,.88])for(const z of [-.78,.78]){cyl(-.38,y,z,2.8,.085,'bright');ring(-1.8,y,z,.1,.13,'dark')}
  // Dimension endpoints touch the inner tangent planes, not tie-bar centres.
  measure([-1.86,-.44,-.695],[-1.86,-.44,.695],phase===1?'warm':'blue');measure([-1.86,-.795,-.32],[-1.86,.795,-.32],phase===2?'warm':'blue');
  pin(1,[-1.9,-.52,0]);pin(2,[-1.9,.38,-.38]);pin(3,[-1.75,.9,.81]);
 }
 function mold(){floor(6);const thick=phase===0?.65:1.35,front=1.55,moving=front-thick-.3;
  plate(1.85);plate(moving,true);box(front-thick*.25,0,0,thick*.5,1.35,1.25,'dark');box(front-thick*.75,0,0,thick*.5,1.35,1.25,'silver');
  measure([front-thick,1.06,.85],[front,1.06,.85],phase===2?'warm':'blue');for(const x of [front-thick,front])line([x,.7,.65],[x,1.21,.85],'cyan',.012);
  pin(1,[moving,1.22,.9]);pin(2,[(front-thick/2),1.12,.9]);pin(3,[1.85,1.22,.9]);note='两种闭合模具示例交替展示，模具不会被压缩';
 }
 function screwCore(x,y,z,scale=1,spin=0,tag='screw-core'){add('screw-root',x,y,z,3.65*scale,.205*scale,.205*scale,'silver',[spin,0,0],1,tag);add('helix',x,y,z,scale,scale,scale,'bright',[spin,0,0],1,'screw-flight');cyl(x-1.92*scale,y,z,.16*scale,.26*scale,'silver');ring(x-2.01*scale,y,z,.07*scale,.28*scale,'dark');add('cone',x-2.15*scale,y,z,.23*scale,.24*scale,.24*scale,'bright',[0,PI,0],1,'screw-tip')}
 function cradle(){for(const z of [-.65,.65]){box(1,-1.15,z,4.4,.12,.15,'dark');for(const x of [.1,2]){box(x,-1.03,z,.48,.2,.28,'silver');for(const dx of [-.14,.14])cyl(x+dx,-.91,z,.026,.035,'dark',[0,0,PI/2])}add('cradle',1.1,-.58,z,3.2,1.1,.16,'white')}
  box(1.1,-.94,0,3.35,.14,1.42,'white');add('platen',-.48,.12,0,.24,.53,.67,'silver');if(series==='MA'){add('platen',2.65,.12,0,.32,.66,.76,'silver');bolts(2.84,.12,0,.44,.54)}else box(2.5,-.53,0,.34,.57,1.4,'white');
 }
 function drive(){cradle();cyl(1.6,.12,0,1.65,.11,'bright');cyl(.64,.12,0,.25,.25,'silver');ring(.48,.12,0,.09,.29,'dark');
  if(series==='MA'){for(const z of [-.53,.53]){cyl(1.65,.12,z,1.7,.28,'silver',undefined,'ma-cylinder');for(const x of [.76,2.53]){cyl(x,.12,z,.12,.3,'silver');bolts(x+.07,.12,z,.19,.19)}cyl(.35,.12,z,.78,.105,'bright');box(1.7,-.22,z,1.8,.12,.4,'silver')}
   cyl(2.86,.12,0,.56,.35,'dark');for(let k=0;k<9;k++)ring(2.64+k*.05,.12,0,.02,.36,'dark');
  }else{ // EA reference: rectangular axial fins, upper servo, lower transmission.
   box(1.92,.93,0,1.12,.65,.72,'dark',undefined,'ea-servo');for(let j=0;j<7;j++){box(1.92,.62+j*.1,.39,1.12,.025,.065,'black');box(1.92,.62+j*.1,-.39,1.12,.025,.065,'black')}for(const x of [1.32,2.52]){box(x,.93,0,.1,.73,.82,'silver');bolts(x+.06,.93,0,.25,.29)}
   box(1.24,.52,0,.14,1.5,.87,'silver');for(const y of [.12,.93]){const r=y<.5?.29:.175;cyl(1.1,y,0,.2,r,'dark');ring(.98,y,0,.025,r*.85,'silver');cyl(.94,y,0,.07,.08,'bright');for(let j=0;j<24;j++){const a=j/24*TAU;box(1.1,y+Math.cos(a)*r,Math.sin(a)*r,.17,.025,.035,'dark',[a,0,0])}}add('belt',1.1,.12,0,.15,1,1,'black');
   cyl(2.3,.12,0,1.5,.26,'dark');for(const x of [1.52,3.09])cyl(x,.12,0,.12,.3,'silver');for(const y of [-.1,.34])for(const z of [-.22,.22])cyl(2.3,y,z,1.58,.027,'silver');
  }
 }
 function injection(){floor(8);drive();const advancing=id==='speed'||id==='stroke',advance=advancing?Math.min(1,m/.8)*.18:0,spin=id==='material'?t*1.25:0;
  screwCore(-.25-advance,.12,0,.77,spin);
  // Open lower half barrel: circular wall thickness and flanges remain visible.
  add('shell',-.75,.12,0,2.92,.31,.31,'silver');for(const x of [-1.7,-.85,0]){add('shell',x,.12,0,.32,.37,.37,'gold');for(const z of [-.34,.34]){box(x,.14,z,.19,.14,.1,'silver');cyl(x,.23,z,.06,.028,'dark',[0,0,PI/2])}}
  ring(-2.18,.12,0,.16,.34,'silver');add('cone',-2.43,.12,0,.35,.22,.22,'silver',[0,PI,0]);cyl(-2.66,.12,0,.18,.05,'dark');
  cyl(.54,.65,0,.64,.13,'silver',[0,0,PI/2]);add('cone',.54,1.22,0,.64,.45,.45,'white',[0,0,-PI/2]);ring(.54,1.55,0,.04,.46,'bright',[0,0,PI/2]);box(.54,.31,0,.4,.2,.44,'silver');
  if(advancing){arrow([-.8,.87,.35],[-1.6,.87,.35]);if(id==='stroke'){measure([-.3-advance,-.65,.94],[-.3,-.65,.94]);line([-.3,-.2,.94],[-.3,-.78,.94],'cyan',.012)}
   for(let j=0;j<3;j++){const f=(m*3+j/3)%1;cyl(-2.81-f*.12,.12,0,.06,.032,'warm')}
  }
  if(id==='material'){for(let i=0;i<6;i++){const f=(m*2+i/6)%1;box(.54+Math.sin(i*2)*.08,1.36-f*.99,Math.cos(i*2)*.08,.075,.075,.075,'blue',[f,f,0])}for(let i=0;i<5;i++){const f=(m+i/5)%1;box(.25-f*2.2,.04,.13,.09,.07,.07,'warm',[0,f,0])}}
  if(id==='power'){const motorX=series==='MA'?2.9:2;for(let i=0;i<3;i++){const a=t*1.5+i*TAU/3;line([.7,.12,0],[.7,.12+Math.cos(a)*.2,Math.sin(a)*.2],'blue',.032)}pin(1,[motorX,series==='MA'?.56:1.36,.38]);pin(2,[.65,.4,.37]);pin(3,[1,-1,.8]);note='展示驱动位置与传动关系，不表示系统功率只来自这一个部件'}else{pin(1,[-.25-advance,.53,.24]);pin(2,[-1.45,-.12,.37]);pin(3,[-2.65,.37,.03])}
 }
 function heating(){floor(7);const y=.13; // Stationary barrel and heater bands; no injection/rotation animation.
  add('shell',-1.9,y,0,.38,.34,.34,'silver');add('band',-.07,y,0,3.25,.34,.34,'silver');ring(-1.73,y,0,.12,.39,'silver');ring(1.6,y,0,.16,.4,'silver');
  for(const x of [-1.15,-.2,.75]){const c=[.76+.15*wave,.44+.06*wave,.21];add('band',x,y,0,.55,.4,.4,c);box(x,.5,.14,.25,.14,.28,'silver');for(const dz of [-.07,.07])cyl(x,.6,.14+dz,.045,.028,'dark',[0,0,PI/2]);
   line([x,.57,.23],[x,.85,.48],'black',.026);line([x,.85,.48],[x,-.94,.83],'black',.026);line([x,-.94,.83],[1.94,-.94,.83],'dark',.024);
   // Inward arrows show heat crossing the barrel wall, rather than moving axially.
   const f=(m*3)%1;for(const sign of [-1,1])arrow([x,y+sign*(.75-f*.15),0],[x,y+sign*.43,0],'warm',.023);
  }
  box(1.96,-.65,.83,.43,.72,.25,'dark');for(const x of [1.86,2.04])box(x,-.51,.974,.08,.2,.018,'blue');
  const f=(m*2)%1;arrow([1.65-f*.65,-.92,.88],[1.38-f*.65,-.92,.88],'blue');
  add('cone',-2.23,y,0,.35,.24,.24,'silver',[0,PI,0]);cyl(-2.46,y,0,.13,.055,'dark');for(const x of [-1.5,1.35]){box(x,-.57,0,.14,.75,.65,'white');box(x,-.98,0,.55,.11,.88,'silver')}
  pin(1,[1.96,-.25,1]);pin(2,[-.25,.6,.2]);pin(3,[-1.95,.13,.31]);annotation='电能 → 加热圈 → 料筒';note='橙色与箭头只表示供热，不表示温度或实际耗电量';
 }
 function diameter(){floor(7);screwCore(-.25,.08,0,1.18,0);const r=.32*1.18,x=.8; // The radius comes from the actual flight mesh, not the barrel.
  // Fine outline marks the nominal outer envelope through opposing flight crests.
  const n=48;for(let j=0;j<n;j++){const a=j/n*TAU,b=(j+1)/n*TAU;line([x,.08+Math.cos(a)*r,Math.sin(a)*r],[x,.08+Math.cos(b)*r,Math.sin(b)*r],phase===1?'warm':'blue',.012)}
  for(const sign of [-1,1]){line([x,.08+sign*r,0],[1.66,.08+sign*r,0],'blue',.014);box(x,.08+sign*(r+.025),0,.15,.04,.2,'blue')}
  measure([1.57,.08-r,0],[1.57,.08+r,0],phase===2?'warm':'blue');
  const d=Number(context.diameter);annotation=(d>0?'Ø '+d+' mm':'螺杆螺纹外径');note='标尺跨越螺纹外缘，数值对应当前选项；不表示料筒外径';
  pin(1,[-.8,.52,.19]);pin(2,[1.58,.12,.04]);pin(3,[1.5,.85,.04]);
 }
 function eject(){floor(6);box(-1.22,0,0,.24,1.7,1.65,'silver');for(const z of [-.64,.64])box(-.5,0,z,1.2,1.44,.18,'silver');box(.21,0,0,.24,1.55,1.55,'dark'); // Stationary open moving-mold assembly.
  const d=wave*.52;box(-.65+d,0,0,.14,1.03,1.02,'silver');for(const y of [-.3,.3])for(const z of [-.31,.31])cyl(-.2+d,y,z,1.23,.038,'bright');
  box(.43+d,0,0,.12,.81,.8,'teal');cyl(-1.8,0,0,.8,.23,'dark');cyl(-1.18+d/2,0,0,.76+d,.075,'bright');measure([.48,-1.06,1.01],[.48+d,-1.06,1.01]);
  pin(1,[-.65+d,.59,.59]);pin(2,[.14,.37,.35]);pin(3,[.5+d,.5,.49]);
 }
 function entire(){floor(11);box(0,-.89,0,8.7,.83,1.95,'dark');for(let x=-3.5;x<4;x+=1.25){box(x,-.84,1,1.19,.68,.045,'white');cyl(x+.38,-.68,1.03,.02,.028,'dark',[0,PI/2,0])}
  box(-2.92,.25,0,2.25,1.7,1.9,'teal');box(-2.92,1.04,0,2.25,.28,1.91,'white');box(-1.08,.24,0,1.37,1.78,1.92,'dark');box(-1.08,.29,.98,1.16,1.41,.035,'silver');box(-1.08,.37,1.01,1.0,1.16,.025,'black');box(-1.08,.37,1.029,.86,1.01,.008,[.29,.36,.39]);box(-.61,.3,1.055,.035,.6,.05,'silver');
  box(1.87,.19,0,3.5,1.25,1.12,'white');box(1.87,.92,0,3.5,.24,1.18,'white');box(1.87,.77,.59,3.5,.16,.035,'teal');for(let x=.45;x<3.3;x+=.15)box(x,1.06,0,.032,.025,.83,'dark');
  for(const z of [-.36,.36]){cyl(.05,.05,z,1.15,.065,'bright');box(.1,-.4,z,1.5,.12,.1,'dark')}cyl(.1,.12,0,1.12,.18,'teal');
  box(.12,.35,1.1,.48,1.16,.18,'white');box(.12,.63,1.21,.36,.4,.02,'black');box(.12,.63,1.225,.29,.32,.008,'cyan');for(let j=0;j<3;j++)cyl(.12,.25-j*.12,1.22,.02,.038,j===0?'warm':'dark',[0,PI/2,0]);
  cyl(3.98,.19,0,.6,.25,'dark');if(series==='MA')for(const z of [-.37,.37])cyl(3.82,.19,z,.78,.23,'silver');
  cyl(.83,1.25,0,.3,.12,'silver',[0,0,PI/2]);add('cone',.83,1.72,0,.65,.39,.39,'white',[0,0,-PI/2]);cyl(.83,2.1,0,.13,.4,'silver',[0,0,PI/2]);ring(.83,2.17,0,.035,.4,'bright',[0,0,PI/2]);
  cyl(-3.78,1.35,0,.34,.03,'dark',[0,0,PI/2]);for(let j=0;j<3;j++)cyl(-3.78,1.53+j*.08,0,.07,.05,j===0?'teal':j===1?'gold':'warm',[0,0,PI/2]);
  for(const x of [-3.45,-.12,3.5])for(const z of [-.72,.72]){box(x,-1.37,z,.36,.17,.31,'black');if(id==='weight')arrow([x,-1.0-wave*.12,z],[x,-1.3-wave*.06,z],'blue')}
  if(id==='dimension'){measure([-4.4,-1.17,1.58],[4.4,-1.17,1.58],phase===0?'warm':'blue');measure([4.6,-1.1,-.98],[4.6,-1.1,.98],phase===1?'warm':'blue');measure([4.61,-1.1,1.2],[4.61,2.22,1.2],phase===2?'warm':'blue')}
  if(id==='weight'){pin(1,[0,-.82,1.04]);pin(2,[3.5,-1.3,.72]);pin(3,[-3,-1.46,1.2])}else{pin(1,[-2,-1.18,1.59]);pin(2,[4.54,-1.1,.1]);pin(3,[4.54,1.94,1.2])}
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
 if(id==='clamp'||id==='clamp-stroke')clamping();else if(id==='spacing')spacing();else if(id==='mold')mold();else if(id==='ejector')eject();else if(id==='heat')heating();else if(id==='screw')diameter();else if(id==='application')application();else if(id==='dimension'||id==='weight')entire();else injection();
 return {nodes,pins,phase,progress:m,info,annotation,note};
}
const vert=`attribute vec3 aP;attribute vec3 aN;uniform mat4 uM;uniform vec3 uS;uniform mat4 uVP;varying vec3 vN;varying vec3 vP;void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=normalize(mat3(uM)*(aN/(uS*uS)));gl_Position=uVP*w;}`;
const frag=`precision mediump float;uniform vec3 uC;uniform vec3 uEye;uniform float uMetal;varying vec3 vN;varying vec3 vP;void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);vec3 L=normalize(vec3(-.4,1.,1.4));float key=max(0.,dot(N,L));float fill=max(0.,dot(N,normalize(vec3(.8,.4,-1.))));float top=max(0.,N.y);vec3 H=normalize(L+V);float spec=pow(max(0.,dot(N,H)),45.);float rim=pow(1.-max(0.,dot(N,V)),3.);vec3 c=uC*(.38+.45*key+.18*fill+.09*top)+vec3(.7,.8,.9)*spec*.48*uMetal+vec3(.16,.23,.3)*rim*.13*uMetal;gl_FragColor=vec4(c,1.);}`;
function createMachineRenderer(canvas,options={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:!!options.capture});if(!gl)throw Error('3D canvas unavailable');
 const shaders=[];function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg)}shaders.push(s);return s}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('3D shader link failed');
 const attr={p:gl.getAttribLocation(program,'aP'),n:gl.getAttribLocation(program,'aN')},uni={};for(const key of ['uM','uS','uVP','uC','uEye','uMetal'])uni[key]=gl.getUniformLocation(program,key);
 const buffers={};let disposed=false,yaw=.42,pitch=.28,zoom=1,width=360,height=260,lastVP=identity();
 function projectPoint(p){const v=p.concat(1),clip=[0,0,0,0];for(let r=0;r<4;r++)for(let c=0;c<4;c++)clip[r]+=lastVP[c*4+r]*v[c];return {x:(clip[0]/clip[3]+1)*50,y:(1-clip[1]/clip[3])*50}}
 function resize(w,h,dpr=1){width=Math.max(1,w);height=Math.max(1,h);canvas.width=Math.round(width*Math.min(dpr,2));canvas.height=Math.round(height*Math.min(dpr,2));gl.viewport(0,0,canvas.width,canvas.height)}
 resize(options.width||360,options.height||260,options.dpr||1);
 function draw(id,time=0,series='EA',context={}){
  if(disposed)return null;const scene=sceneAt(id,time,series,context),info=scene.info;const ay=yaw+(info.yaw||0),ap=pitch+(info.pitch||0),eye=[Math.sin(ay)*12,Math.sin(ap)*10,Math.cos(ay)*12];const view=lookAt(eye,[0,.12,0]),w=info.view/zoom,h=w*height/width;const vp=mul(ortho(w,h),view);lastVP=vp;
  gl.clearColor(.95,.97,.985,1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniformMatrix4fv(uni.uVP,false,vp);gl.uniform3fv(uni.uEye,eye);
  for(const node of scene.nodes){if(!buffers[node.mesh]){const vertices=meshFactories[node.mesh]();const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);buffers[node.mesh]={buffer:b,count:vertices.length/6}}
   const mesh=buffers[node.mesh];gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);gl.enableVertexAttribArray(attr.p);gl.enableVertexAttribArray(attr.n);gl.vertexAttribPointer(attr.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(attr.n,3,gl.FLOAT,false,24,12);
   let matrix=model(node.pos,node.scale,node.rot);if(node.groupYaw)matrix=mul(model([0,0,0],[1,1,1],[0,node.groupYaw,0]),matrix);
   gl.uniformMatrix4fv(uni.uM,false,matrix);gl.uniform3fv(uni.uS,node.scale);gl.uniform3fv(uni.uC,node.color);gl.uniform1f(uni.uMetal,node.metal);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }return {phase:scene.phase,phaseLabel:info.phases[scene.phase],progress:scene.progress,parts:info.parts,title:info.title,annotation:scene.annotation,note:scene.note,labels:scene.pins.map(p=>{const s=projectPoint(p.pos);return {text:p.text,x:Math.round(s.x*10)/10,y:Math.round(s.y*10)/10}}).filter(p=>p.x>3&&p.x<97&&p.y>7&&p.y<88)};
 }
 return {draw,resize,projectPoint,orbit(dx,dy){yaw=Math.max(-1.2,Math.min(1.2,yaw-dx*.009));pitch=Math.max(.05,Math.min(.8,pitch+dy*.006))},resetView(){yaw=.42;pitch=.28;zoom=1},setZoom(v){zoom=Math.max(.75,Math.min(1.35,v))},dispose(){if(disposed)return;disposed=true;for(const m of Object.values(buffers))gl.deleteBuffer(m.buffer);for(const s of shaders)gl.deleteShader(s);gl.deleteProgram(program)},getStats(){return {meshCount:Object.keys(buffers).length,triangles:Object.values(buffers).reduce((s,m)=>s+m.count/3,0),disposed}}};
}
module.exports={createMachineRenderer,sceneAt,sceneInfo,applicationInfo,ids,meshFactories};
