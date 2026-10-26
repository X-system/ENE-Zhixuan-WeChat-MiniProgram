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
function ringMesh(){const g=geometry(),n=40,r=.66;for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;const p=(x,t,k=1)=>[x,Math.cos(t)*k,Math.sin(t)*k];g.quad(p(-.5,b),p(.5,b),p(.5,a),p(-.5,a));g.quad(p(.5,b,r),p(-.5,b,r),p(-.5,a,r),p(.5,a,r));g.quad(p(-.5,a,r),p(-.5,a),p(-.5,b),p(-.5,b,r));g.quad(p(.5,a),p(.5,a,r),p(.5,b,r),p(.5,b))}return new Float32Array(g.a)}
function helixMesh(){const g=geometry(),count=288,turns=7.5,r=.19,R=.32;for(let i=0;i<count;i++){const at=(s,k,offset=0)=>[s/count*3.6-1.8+offset,Math.cos(s/count*TAU*turns)*k,Math.sin(s/count*TAU*turns)*k];g.quad(at(i,r),at(i,R),at(i+1,R),at(i+1,r));g.quad(at(i+1,r,.055),at(i+1,R,.055),at(i,R,.055),at(i,r,.055));g.quad(at(i,R),at(i,R,.055),at(i+1,R,.055),at(i+1,R));}return new Float32Array(g.a)}
const meshFactories={box:boxMesh,cylinder:()=>cylinderMesh(),cone:()=>cylinderMesh(.22),ring:ringMesh,helix:helixMesh};
const sceneInfo={
 clamp:{title:'锁模机构',parts:['尾板与机铰','活动模板','固定模板'],phases:['开模位置','模板合拢','建立锁模力'],view:7.4},
 spacing:{title:'四根拉杆',parts:['水平净距','垂直净距','安装区域'],phases:['模具安装区域','观察水平净距','观察垂直净距'],view:5.4,yaw:.15,pitch:.2},
 'clamp-stroke':{title:'开合模行程',parts:['活动模板','开模距离','固定模板'],phases:['合模起点','活动模板后移','到达开模位置'],view:7.4},
 mold:{title:'模具安装厚度',parts:['调模装置','闭合模具','固定模板'],phases:['薄模安装示例','厚模安装示例','调节安装空间'],view:7.4},
 speed:{title:'注射单元',parts:['螺杆轴向前进','料筒剖面','喷嘴'],phases:['注射准备','螺杆向前推进','材料进入模具'],view:7.4},
 stroke:{title:'螺杆轴向行程',parts:['螺杆起点','行程标尺','注射终点'],phases:['轴向起点','螺杆向前移动','到达行程终点'],view:7.4},
 heat:{title:'料筒加热分区',parts:['前段加热圈','中段加热圈','后段加热圈'],phases:['前段加热示意','中段加热示意','后段加热示意'],view:7.4},
 ejector:{title:'模具顶出机构',parts:['顶出板','顶针','成型制品'],phases:['开模后','顶针推动制品','顶出机构复位'],view:5.8},
 power:{title:'动力与传动',parts:['驱动电机','联轴器','注射单元'],phases:['动力输入','电机与联轴器转动','传递至执行机构'],view:7.4},
 dimension:{title:'ENE 整机外形',parts:['机身长度','机身宽度','机身高度'],phases:['设备整体外形','长宽高三个方向','预留安装与维护空间'],view:11.5},
 weight:{title:'机座与支撑',parts:['设备机座','支撑脚','承载基础'],phases:['整机载荷','支撑传递载荷','安装基础承载'],view:11.5},
 screw:{title:'剖面螺杆',parts:['螺旋结构','料筒剖面','注射方向'],phases:['旋转塑化示意','轴向前进注射','回到准备位置'],view:7.4},
 application:{title:'模具成型过程',parts:['活动模','固定模','制品位置'],phases:['模具闭合','保压成型示意','开模取件'],view:6.6},
 material:{title:'上料与塑化',parts:['上料料斗','塑化螺杆','熔料输送'],phases:['颗粒进入料斗','螺杆旋转塑化','材料沿料筒输送'],view:7.6}
};
function sceneAt(id,t=0,series='EA'){
 id=ids.includes(id)?id:'dimension';const nodes=[],m=(t%7.5)/7.5,phase=Math.min(2,Math.floor(m*3));const wave=.5-.5*Math.cos(m*TAU);
 function add(kind,x,y,z,sx,sy,sz,c='silver',rot=[0,0,0],metal=1){nodes.push({mesh:kind,pos:[x,y,z],scale:[sx,sy,sz],rot,color:colors[c]||c,metal})}
 const box=(x,y,z,w,h,d,c,rot)=>add('box',x,y,z,w,h,d,c,rot);
 const cyl=(x,y,z,l,r,c,rot)=>add('cylinder',x,y,z,l,r,r,c,rot);
 const ring=(x,y,z,l,r,c,rot)=>add('ring',x,y,z,l,r,r,c,rot);
 function rod(x,y,z,l,r=.07,c='bright'){cyl(x,y,z,l,r,c)}
 function bolts(x,cy,cz,sy,sz){for(const y of [-1,1])for(const z of [-1,1]){cyl(x,cy+y*sy,cz+z*sz,.07,.07,'dark');cyl(x+.045,cy+y*sy,cz+z*sz,.012,.033,'black')}}
 function arrow(x,y,z,dir=1,c='blue'){cyl(x,y,z,.48,.035,c);add('cone',x+dir*.26,y,z,.22,.1,.1,c,dir<0?[0,0,PI]:[0,0,0],0)}
 function line(a,b,c='blue',r=.018){const v=sub(b,a),l=Math.hypot(...v);add('cylinder',...(a.map((p,i)=>(p+b[i])/2)),l,r,r,c,[0,-Math.atan2(v[2],Math.hypot(v[0],v[1])),Math.atan2(v[1],v[0])],0)}
 function measure(a,b,c='blue'){line(a,b,c);const v=norm(sub(b,a)),side=Math.abs(v[1])>.8?[.12,0,0]:[0,.12,0];for(const p of [a,b])line(sub(p,side),p.map((n,i)=>n+side[i]),c,.024)}
 function floor(w=9){box(0,-1.25,0,w,.07,4.4,'white');for(let x=-3;x<=3;x++)box(x,-1.21,0,.008,.003,3.6,[.83,.87,.9]);for(let z=-1;z<=1;z++)box(0,-1.205,z,7,.003,.008,[.83,.87,.9])}
 function plate(x,c='silver',half=false){for(const y of [-.67,.67])box(x,y,0,.33,.66,1.7,c);for(const z of [-.57,.57])box(x,0,z,.33,.72,.56,c);ring(x+.03,0,0,.4,.42,c);ring(x+.25,0,0,.035,.32,'dark');bolts(x+.2,0,0,.78,.63);if(!half)for(const z of [-.72,.72])box(x,-.93,z,.6,.2,.26,'dark')}
 function clamping(){floor();for(const y of [-.73,.73])for(const z of [-.65,.65])rod(0,y,z,5.6,.065);plate(-2.55,'dark');plate(2.3,'silver');const open=id==='clamp'?(m<.4?1-Math.min(1,m/.4):m>.8?(m-.8)/.2:0):wave;const thickness=id==='mold'?(phase===0?.42:.85):.56;const moving=id==='mold'?1.85-.42-thickness:.87-open*1.9;plate(moving,'silver');box(1.85,0,0,thickness,1.14,1.12,'dark');box(moving+.42,0,0,thickness,1.14,1.12,'silver');for(const z of [-.42,.42]){const hinge=-1.45;const dy=.12+open*.57;line([-2.35,0,z],[hinge,dy,z],'silver',.11);line([hinge,dy,z],[moving-.2,0,z],'silver',.11);for(const[x,y]of [[-2.35,0],[hinge,dy],[moving-.2,0]])cyl(x,y,z,.2,.16,'dark',[0,PI/2,0])}cyl(-2.7,0,0,.5,.28,'dark');if(id==='clamp'&&phase===1){arrow(.8,1.23,0,1);arrow(1.95,1.23,0,-1)}if(id==='clamp-stroke')measure([moving,-1.06,1.13],[1.3,-1.06,1.13]);if(id==='mold')measure([1.85-thickness/2,1.23,0],[1.85+thickness/2,1.23,0]);}
 function spacing(){floor(6);plate(1,'silver');for(const y of [-.73,.73])for(const z of [-.65,.65]){rod(-.3,y,z,2.6,.075);ring(-1.58,y,z,.13,.12,'dark')}box(-.2,0,0,.45,1.06,.93,'teal');measure([-1.67,-.73,-.55],[-1.67,.73,-.55],phase===2?'warm':'blue');measure([-1.67,-.6,-.65],[-1.67,-.6,.65],phase===1?'warm':'blue');}
 function injection(){floor();for(const z of [-.58,.58]){box(0,-.91,z,6.2,.12,.16,'dark');box(.9,-.64,z,2.1,.45,.18,'white')}const travel=['speed','stroke','screw'].includes(id)?-wave*.62:0;box(1.8,-.2,0,.45,1.3,1.2,'silver');bolts(1.53,-.2,0,.5,.47);cyl(2.2,.15,0,1,.48,'dark');for(let k=0;k<10;k++)ring(1.8+k*.075,.15,0,.025,.5,'dark');cyl(2.85,.15,0,.25,.3,'bright');cyl(.05+travel,.15,0,3.9,.145,'bright');add('helix',-.13+travel,.15,0,.96,.86,.86,'bright',[(id==='stroke'||id==='speed')?0:t*1.3,0,0]);
 // Lower half of the open barrel: ring segments reveal the complete helical core.
 for(let j=0;j<8;j++){const x=-1.7+j*.45;box(x,-.21,0,.41,.17,.69,'silver');for(const z of [-.36]){box(x,.03,z,.41,.42,.09,'silver');cyl(x,.29,z,.04,.033,'dark',[0,0,PI/2])}}
 for(let i=0;i<4;i++){let c=id==='heat'&&phase===i%3?'warm':'silver';box(-1.45+i*.95,-.33,0,.2,.08,.82,c);for(const z of [-.45])box(-1.45+i*.95,.02,z,.2,.62,.08,c)}
 cyl(-2.02,.15,0,.3,.35,'silver');add('cone',-2.3,.15,0,.38,.11,.11,'bright',[0,0,PI]);cyl(-2.57,.15,0,.18,.055,'dark');
 cyl(1.15,.72,0,.6,.14,'bright',[0,0,PI/2]);add('cone',1.15,1.25,0,.75,.48,.48,'white',[0,0,-PI/2]);ring(1.15,1.64,0,.045,.49,'bright',[0,0,PI/2]);
 if(series==='MA'){for(const z of [-.62,.62]){cyl(1.75,.16,z,1.5,.23,'silver');cyl(.66,.16,z,.8,.09,'bright');cyl(2.53,.16,z,.12,.26,'dark')}}
 if(id==='stroke')measure([-1.55+travel,-.65,1.01],[-.6,-.65,1.01]);
 if(id==='speed'||id==='screw')arrow(-1+travel,.89,.45,-1);
 if(id==='material')for(let i=0;i<7;i++){const f=(m*2+i/7)%1;box(1.15+Math.sin(i*2.4)*.12,1.4-f*1.05,Math.cos(i*3)*.14,.09,.09,.09,'blue',[f,0,f]);}
 if(id==='power'){for(let n=0;n<4;n++){const angle=t*2+n*PI/2;box(2.89,.15+Math.cos(angle)*.27,Math.sin(angle)*.27,.08,.1,.15,'blue',[angle,0,0])}arrow(1.25,-.7,.9,-1)}
 }
 function eject(){floor(6);box(-.9,0,0,.3,1.65,1.6,'silver');box(.1,0,0,.44,1.45,1.4,'dark');const d=wave*.85;box(-.6+d,0,0,.16,1.1,1.1,'silver');for(const y of [-.38,.38])for(const z of [-.38,.38])rod(-.13+d,y,z,1.45,.055);box(.65+d,0,0,.16,.8,.8,'teal');cyl(-1.55,0,0,.9,.3,'dark');cyl(-1,0,0,.7,.1,'bright');measure([.46,-.98,1],[.46+d,-.98,1]);arrow(1.6,.65,0,1)}
 function entire(){floor(11);box(0,-.72,0,8.8,.82,2,'dark');box(-1.9,.04,0,3.7,1.75,1.85,'teal');box(-1.9,.9,0,3.7,.45,1.85,'white');box(.05,.1,0,1.9,1.65,1.9,'silver');box(.05,.16,.98,1.6,1.3,.055,'black');box(.05,.18,1.02,1.27,.92,.025,[.29,.36,.4]);box(2.55,.26,0,2.4,1.35,1.35,'white');box(2.55,.98,0,2.4,.2,1.35,'teal');for(let x=1.6;x<3.65;x+=.17)box(x,1.1,0,.065,.02,.96,'dark');box(1.2,.38,1,.47,1.05,.2,'white');box(1.2,.6,1.13,.35,.37,.025,'cyan');for(let k=0;k<3;k++)cyl(1.2,.28-k*.1,1.135,.03,.035,'dark',[0,PI/2,0]);add('cone',1.65,1.68,0,.9,.45,.45,'white',[0,0,-PI/2]);cyl(1.65,1.13,0,.4,.13,'silver',[0,0,PI/2]);cyl(3.95,.37,0,.55,.24,'dark');for(const x of [-3.6,0,3.6])for(const z of [-.7,.7]){box(x,-1.15,z,.38,.18,.34,'black');if(id==='weight'){line([x,-.83,z],[x,-.98-wave*.17,z],'blue',.045);add('cone',x,-.98-wave*.17,z,.2,.1,.1,'blue',[0,0,-PI/2],0)}}
 for(let x=-3.1;x<=3.7;x+=1.3)box(x,-.65,1.015,1.23,.65,.04,'white');if(id==='dimension'){measure([-4.45,-1.15,1.6],[4.45,-1.15,1.6],phase===0?'warm':'blue');measure([4.65,-1.1,-.96],[4.65,-1.1,.96],phase===1?'warm':'blue');measure([4.7,-1.1,1.2],[4.7,2.15,1.2],phase===2?'warm':'blue')}if(id==='weight')for(const x of [-3,0,3]){line([x,-.94,1.35],[x,-1.22,1.35],'blue',.04);box(x,-1.21,1.35,.45,.025,.35,'blue')}}
 if(['clamp','clamp-stroke','mold','application'].includes(id))clamping();else if(id==='spacing')spacing();else if(id==='ejector')eject();else if(id==='dimension'||id==='weight')entire();else injection();
 return {nodes,phase,progress:m,info:sceneInfo[id]};
}
const vert=`attribute vec3 aP;attribute vec3 aN;uniform mat4 uM;uniform vec3 uS;uniform mat4 uVP;varying vec3 vN;varying vec3 vP;void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=normalize(mat3(uM)*(aN/(uS*uS)));gl_Position=uVP*w;}`;
const frag=`precision mediump float;uniform vec3 uC;uniform vec3 uEye;uniform float uMetal;varying vec3 vN;varying vec3 vP;void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);vec3 L=normalize(vec3(-.4,1.,1.4));float key=max(0.,dot(N,L));float fill=max(0.,dot(N,normalize(vec3(.8,.4,-1.))));float top=max(0.,N.y);vec3 H=normalize(L+V);float spec=pow(max(0.,dot(N,H)),45.);float rim=pow(1.-max(0.,dot(N,V)),3.);vec3 c=uC*(.38+.45*key+.18*fill+.09*top)+vec3(.7,.8,.9)*spec*.48*uMetal+vec3(.16,.23,.3)*rim*.13*uMetal;gl_FragColor=vec4(c,1.);}`;
function createMachineRenderer(canvas,options={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:!!options.capture});if(!gl)throw Error('3D canvas unavailable');
 const shaders=[];function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg)}shaders.push(s);return s}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('3D shader link failed');
 const attr={p:gl.getAttribLocation(program,'aP'),n:gl.getAttribLocation(program,'aN')},uni={};for(const key of ['uM','uS','uVP','uC','uEye','uMetal'])uni[key]=gl.getUniformLocation(program,key);
 const buffers={};let disposed=false,yaw=.42,pitch=.28,zoom=1,width=360,height=260;
 function resize(w,h,dpr=1){width=Math.max(1,w);height=Math.max(1,h);canvas.width=Math.round(width*Math.min(dpr,2));canvas.height=Math.round(height*Math.min(dpr,2));gl.viewport(0,0,canvas.width,canvas.height)}
 resize(options.width||360,options.height||260,options.dpr||1);
 function draw(id,time=0,series='EA'){
  if(disposed)return null;const scene=sceneAt(id,time,series),info=scene.info;const ay=yaw+(info.yaw||0),ap=pitch+(info.pitch||0),eye=[Math.sin(ay)*12,Math.sin(ap)*10,Math.cos(ay)*12];const view=lookAt(eye,[0,.12,0]),w=info.view/zoom,h=w*height/width;const vp=mul(ortho(w,h),view);
  gl.clearColor(.95,.97,.985,1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniformMatrix4fv(uni.uVP,false,vp);gl.uniform3fv(uni.uEye,eye);
  for(const node of scene.nodes){if(!buffers[node.mesh]){const vertices=meshFactories[node.mesh]();const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);buffers[node.mesh]={buffer:b,count:vertices.length/6}}
   const mesh=buffers[node.mesh];gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);gl.enableVertexAttribArray(attr.p);gl.enableVertexAttribArray(attr.n);gl.vertexAttribPointer(attr.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(attr.n,3,gl.FLOAT,false,24,12);
   gl.uniformMatrix4fv(uni.uM,false,model(node.pos,node.scale,node.rot));gl.uniform3fv(uni.uS,node.scale);gl.uniform3fv(uni.uC,node.color);gl.uniform1f(uni.uMetal,node.metal);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }return {phase:scene.phase,progress:scene.progress,parts:info.parts,title:info.title};
 }
 return {draw,resize,orbit(dx,dy){yaw=Math.max(-1.2,Math.min(1.2,yaw+dx*.009));pitch=Math.max(.05,Math.min(.8,pitch+dy*.006))},resetView(){yaw=.42;pitch=.28;zoom=1},setZoom(v){zoom=Math.max(.75,Math.min(1.35,v))},dispose(){if(disposed)return;disposed=true;for(const m of Object.values(buffers))gl.deleteBuffer(m.buffer);for(const s of shaders)gl.deleteShader(s);gl.deleteProgram(program)},getStats(){return {meshCount:Object.keys(buffers).length,triangles:Object.values(buffers).reduce((s,m)=>s+m.count/3,0),disposed}}};
}
module.exports={createMachineRenderer,sceneAt,sceneInfo,ids,meshFactories};
