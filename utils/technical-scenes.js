const {productNodes}=require('./ene-product');
const PI=Math.PI,TAU=PI*2;
const C={silver:[.64,.7,.76],bright:[.86,.91,.95],dark:[.14,.19,.24],black:[.045,.065,.085],teal:[0,.57,.54],white:[.91,.94,.96],blue:[.035,.43,.91],cyan:[.05,.7,.88],warm:[1,.36,.055],gold:[.72,.53,.23],purple:[.53,.32,.82]};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)},mix=(a,b,t)=>a+(b-a)*t;
function kit(){const nodes=[],pins=[],rulers=[],metrics=[];
 function add(mesh,x,y,z,sx,sy,sz,c='silver',rot=[0,0,0],tag=''){const n={mesh,pos:[x,y,z],scale:[sx,sy,sz],color:C[c]||c,rot:rot||[0,0,0],metal:1,tag};nodes.push(n);return n}
 const box=(x,y,z,w,h,d,c,rot,tag)=>add('box',x,y,z,w,h,d,c,rot,tag),cyl=(x,y,z,l,r,c,rot,tag)=>add('cylinder',x,y,z,l,r,r,c,rot,tag),ring=(x,y,z,l,r,c,rot,tag)=>add('ring',x,y,z,l,r,r,c,rot,tag);
 function line(a,b,c='blue',r=.025,tag=''){const v=b.map((p,i)=>p-a[i]),l=Math.hypot(...v);if(l<.00001)return;const n=add('cylinder',...a.map((p,i)=>(p+b[i])/2),l,r,r,c,[0,-Math.atan2(v[2],Math.hypot(v[0],v[1])),Math.atan2(v[1],v[0])],tag);n.metal=0;return n}
 function head(p,v,c,size=.18){const l=Math.hypot(...v)||1,dir=v.map(x=>x/l),q=p.map((x,i)=>x-dir[i]*size*.5);const n=add('arrowhead',...q,size,size*.4,size*.4,c,[0,-Math.atan2(v[2],Math.hypot(v[0],v[1])),Math.atan2(v[1],v[0])]);n.unlit=.35;return n}
 function arrow(a,b,c='blue',r=.04,size=.23){line(a,b,c,r);head(b,b.map((p,i)=>p-a[i]),c,size)}
 function label(text,pos,tone='blue',kind='callout'){pins.push({text,pos,tone,kind})}
 function dim(key,labelText,a,b,witness=[],tone='blue',radius=.028){const n=line(a,b,tone,radius,'ruler-'+key);if(n)n.overlay=true;for(const[p,q]of witness){const n=line(p,q,tone,.01,'witness-'+key);if(n)n.overlay=true}for(const[p,q]of [[a,b],[b,a]]){const n=head(p,p.map((v,i)=>v-q[i]),tone,.16);n.overlay=true}rulers.push({key,a,b,witness,label:labelText});}
 function ground(width=8,z=3.8,y=-1.42){box(0,y-.035,0,width,.07,z,[.92,.94,.955]);const n=add('panel',0,y+.012,0,width*.85,z*.8,1,'black',[-PI/2,0,0]);n.opacity=.16;n.fx='shadow';n.unlit=1;return y}
 function plate(x,y=0,z=0,scale=1,tag='platen'){add(tag==='rear-platen'?'rear-casting':tag==='moving-platen'?'moving-casting':'platen',x,y,z,(tag==='rear-platen'?.32:tag==='moving-platen'?.28:.24)*scale,1.05*scale,.94*scale,'silver',[0,0,0],tag);for(const yy of [-.78,.78])for(const zz of [-.7,.7]){ring(x+.02,y+yy*scale,z+zz*scale,.31*scale,.12*scale,'dark');cyl(x+.18*scale,y+yy*scale,z+zz*scale,.08*scale,.102*scale,'bright')}
  for(const zz of [-.66,.66]){box(x-.18*scale,y,z+zz*scale,.12*scale,1.7*scale,.12*scale,'silver');for(const yy of [-.54,.54])box(x-.2*scale,y+yy*scale,z+zz*scale,.16*scale,.1*scale,.38*scale,'silver')}
  for(const yy of [-.48,.48])box(x+.135*scale,y+yy*scale,z,.018*scale,.018*scale,1.26*scale,'dark');for(const zz of [-.72,.72])box(x,y-1.16*scale,z+zz*scale,.53*scale,.16*scale,.3*scale,'dark');
 }
 function screw(x,y,z,s=1,spin=0,r=s){add('screw-root',x,y,z,3.65*s,.205*r,.205*r,'silver',[spin,0,0],'screw-core');add('helix',x,y,z,s,r,r,'bright',[spin,0,0],'screw-flight');cyl(x-1.91*s,y,z,.15*s,.26*r,'silver');ring(x-2.0*s,y,z,.06*s,.28*r,'dark');add('cone',x-2.15*s,y,z,.23*s,.24*r,.24*r,'bright',[0,PI,0],'screw-tip')}
 function glow(pos,r=.18,color='warm',alpha=.35){const n=add('panel',...pos,r*2,r*2,1,color);n.fx='glow';n.unlit=1;n.opacity=alpha;return n}
 return {nodes,pins,rulers,metrics,add,box,cyl,ring,line,arrow,label,dim,ground,plate,screw,glow};
}
const showroomCache={};
const camera=(yaw,pitch,center=[0,0,0])=>({yaw,pitch,center});
const technicalInfo={
 clamp:{title:'合模贴紧，再建立锁模力',parts:['活动模板向前合模','锁模力由 1 快速累加','白色模具逐渐变红表示受力'],phases:['活动模板向前合模','贴紧后快速建立锁模力','保持额定锁模力'],view:6.3,camera:camera(.35,.16)},
 spacing:{title:'拉杆内侧到内侧的净距',parts:['水平净距 W','垂直净距 H','四根拉杆'],phases:['四根拉杆的正视图','横向标尺贴住左右内侧','纵向标尺贴住上下内侧'],view:4.6,camera:camera(-PI/2,0,[-.6,-.08,0])},
 speed:{title:'快速推进 · 喷嘴高速排料',parts:['螺杆快速前进','喷嘴出口','熔料向前飞出'],phases:['蓄料准备','快速注射','排料后等待下一次示意'],view:8.6,camera:camera(-.15,.08,[-.45,.06,0])},
 stroke:{title:'注射行程 = 同一基准点的轴向位移',parts:['A 螺杆起点','B 螺杆终点','S 轴向移动距离'],phases:['A：记录螺杆尾端基准点','螺杆向前移动，标尺累计','B：起点到终点即注射行程'],view:6.7,camera:camera(0,.06,[.05,-.03,0])},
 'clamp-stroke':{title:'开合模行程与后板调模分开观察',parts:['固定模板不动','活动模板开合模','后板调模后移'],phases:['活动模板完成开合模行程','后板向后调模，安装空间增加','两种动作的用途分别标明'],view:7.7,camera:camera(-.24,.16,[-.15,.02,0])},
 mold:{title:'两副闭合模具的安装厚度对比',parts:['较薄闭合模具','较厚闭合模具','厚度沿注塑轴线量取'],phases:['对照最小容模厚度','对照最大容模厚度','模具厚度不是开模行程'],view:5.9,camera:camera(.06,.1,[0,.05,0])},
 ejector:{title:'顶出板推动顶针，制品脱模落下',parts:['顶出板','穿过动模的顶针','脱模后落下的板状制品'],phases:['制品留在动模上','顶针推出制品','制品落下，顶出机构复位'],view:5.9,camera:camera(.5,.16,[.2,-.05,0])},
 power:{title:'整机用电组成与电能传递',parts:['电气控制面板','驱动与射台','料筒电热单元'],phases:['主电源接入与电气控制','驱动部分带动射台执行','加热回路向料筒供热'],view:12.4,camera:camera(-.36,.2,[0,.78,0])},
 heat:{title:'加热圈发热与向内供热',parts:['通电的加热圈','发热亮点与热浪','料筒向内部物料传热'],phases:['接线端向加热圈供电','发热亮点与热浪出现','热量向料筒内部传递'],view:6.6,camera:camera(-.22,.12,[0,.03,0])},
 dimension:{title:'ENE 产品外形 · 长 / 宽 / 高',parts:['蓝色 L：机身长度','青色 W：机身宽度','橙色 H：机身高度'],phases:['L：沿机身纵向量长度','W：沿机身横向量宽度','H：从底面到最高点量高度'],view:12.9,camera:camera(-.38,.18,[0,.8,0])},
 weight:{title:'重力向下，经机座与支脚传给基础',parts:['重力方向向下','机座与支脚承载','基础承受向下的载荷'],phases:['整机重力始终向下','机座与支脚传递载荷','基础承载，压力区域突出'],view:12.4,camera:camera(.4,.3,[0,.5,0])},
 material:{title:'料斗进料 · 螺杆旋转塑化',parts:['料斗与计量送料箱','旋转的塑化螺杆','前端汇集的物料'],phases:['颗粒从料斗进入','螺杆旋转输送并塑化','物料在料筒前端汇集'],view:6.2,camera:camera(-.18,.27,[0,.18,0])}
};
for(const [id,info]of Object.entries(technicalInfo))info.minHeight=['power','dimension','weight'].includes(id)?6.4:3.5;
function technicalSceneAt(id,t=0,series='EA',ctx={}){
 if(id==='showroom'){if(!showroomCache[series]){const h=kit();productNodes(h,series,'showroom');h.ground(12.4,4.7,-1.43);showroomCache[series]={nodes:h.nodes,pins:[],phase:0,progress:0,info:{title:'ENE 整机',phases:['整机展示'],parts:[],view:11.8,minHeight:4.8,camera:camera(-.42,.15,[0,.63,0])}}}return showroomCache[series];}
 if(!technicalInfo[id])return null;const h=kit(),period=id==='speed'?3.4:id==='ejector'?5.8:id==='clamp-stroke'?9.6:7.2,seconds=((t%period)+period)%period,m=seconds/period,wave=.5-.5*Math.cos(m*TAU);let phase=Math.min(2,Math.floor(m*3)),phaseLabel='',annotation='',note='',info=technicalInfo[id];
 const numbers=String(ctx.specValue||'').match(/\d+(?:\.\d+)?/g)||[],v=(i,unit,fallback)=>numbers[i]?numbers[i]+' '+unit:fallback;
 const metric=(label,value,tone='blue')=>h.metrics.push({label,value,tone});
 const {add,box,cyl,ring,line,arrow,label,dim,plate,screw,glow}=h;
 function barrel(x=0,y=.1,z=0,len=3.2,r=.31){add('shell',x,y,z,len,r,r,'silver');for(const xx of [x-len*.31,x,x+len*.31]){add('shell',xx,y,z,.32,r*1.16,r*1.16,'gold');for(const zz of [-r*1.08,r*1.08]){box(xx,y+.02,z+zz,.18,.12,.1,'silver');cyl(xx,y+.1,z+zz,.035,.027,'dark',[0,0,PI/2])}}ring(x-len/2-.06,y,z,.11,r*1.15,'silver');add('cone',x-len/2-.26,y,z,.3,r*.72,r*.72,'silver',[0,PI,0]);cyl(x-len/2-.46,y,z,.15,.053,'dark');}
 if(id==='spacing'){
  h.ground(4,3.6,-1.55);const front=-1.55,r=.105,cz=.83,ratio=numbers.length>=2?Number(numbers[1])/Number(numbers[0]):1,yy=(cz-r)*clamp(ratio,.5,1.5)+r,right=cz-r,top=yy-r;
  add('platen',.75,0,0,.2,1.13,1.12,'silver');for(const y of [-yy,yy])for(const z of [-cz,cz]){cyl(-.4,y,z,2.3,r,'bright');cyl(front-.005,y,z,.012,r,'bright')}
  // Exactly the tangent points at the front faces of the visible tie bars.
  const x=front-.012;dim('W','水平净距',[x,-1.18,-right],[x,-1.18,right],[[[x,-yy,-right],[x,-1.29,-right]],[[x,-yy,right],[x,-1.29,right]]],'blue',.025);
  dim('H','垂直净距',[x,-top,1.19],[x,top,1.19],[[[x,-top,cz],[x,-top,1.32]],[[x,top,cz],[x,top,1.32]]],'cyan',.025);
  label('W',[x,-1.39,0],'blue','dimension');label('H',[x+.02,0,1.39],'cyan','dimension');
  metric('水平净距 W',v(0,'mm','内侧 ↔ 内侧'));metric('垂直净距 H',v(1,'mm','内侧 ↕ 内侧'),'cyan');annotation='四根拉杆 · 正视测量';note='标尺端点对应拉杆内切面，细线连接实际量取位置。';
 }
 if(id==='speed'){
  h.ground(8.8,2.8,-1.03);const burst=ease((seconds-1.05)/.16),returning=ease((seconds-2.45)/.7),d=1.03*burst*(1-returning),sx=.68-d;
  barrel(.0,.16,0,3.2,.34);screw(sx,.16,0,.55,0,.85);box(1.85,-.44,0,2.1,.16,1.0,'white');for(const z of [-.36,.36])box(1.9,-.66,z,2.6,.1,.12,'dark');for(const z of series==='MA'?[-.36,.36]:[0]){cyl(1.9,.16,z,1.55,series==='MA'?.18:.26,'silver',undefined,series==='MA'?'MA-injection-cylinder':'EA-injection-cylinder');cyl(1.0-d*.5,.16,z,.75+d,.065,'bright')}
  box(2.73,.16,0,.18,.85,1.05,'silver');const collar=ring(1.87-d,.16,0,.12,.25,'blue');collar.tag='rapid-marker';
  if(seconds>=1.05&&seconds<2.18){let last=null;for(let i=0;i<16;i++){const age=seconds-1.05-i*.025;if(age<0||age>.52||i*.025>.32)continue;const p=[-2.12-age*5.5,.16-age*age*.75,.06*Math.sin(age*12)];if(last){const n=line(last,p,'warm',.055-age*.025,'melt-jet');n.emission=.25}const n=add('sphere',...p,.052,.048,.048,'warm');n.tag='molten-plastic';n.emission=.2;last=p}
   for(const y of [.69,.87,1.05]){const n=line([.85,.16+y,.15],[1.95,.16+y,.15],'blue',.014);n.opacity=.42}
  }
  arrow([1.15,1.12,0],[-.65,1.12,0],'blue',.045,.27);label('快速推进',[.3,1.38,0]);label('熔料飞出',[-2.83,-.43,.12],'warm');
  phase=seconds<1.05?0:seconds<1.55?1:2;annotation=phase===1?'快速注射':'准备 → 快速注射 → 排料';metric('注射速度',ctx.specValue||'沿轴线快速前进');
  note='用喷嘴排料突出速度感；正常生产时熔料注入闭合模具，演示节奏已增强。';
 }
 if(id==='stroke'){
  h.ground(7,2.5,-1.1);const q=ease((seconds-.7)/4.2),d=.95*q,tail=2.1-d;
  barrel(-.45,.15,0,3.25,.37);screw(.28-d,.15,0,.5,0,.93);cyl(1.2-d,.15,0,1.8,.11,'bright');ring(tail,.15,0,.12,.27,'blue',undefined,'stroke-marker');box(2.22,-.17,0,.16,.88,.85,'white');
  for(const x of [2.1,1.15]){const n=add('panel',x,.13,0,.76,.84,1,'blue',[0,PI/2,0]);n.opacity=.12;n.tag='fixed-reference-plane'}
  for(const x of [2.1,1.15])line([x,.68,0],[x,-.77,.65],'cyan',.01);
  dim('S','注射行程',[1.15,-.74,.68],[2.1,-.74,.68],[],'blue',.033);const track=line([tail,-.74,.69],[2.1,-.74,.69],'warm',.043,'live-stroke');if(track)track.overlay=true;
  label('A 起点',[2.1,.98,.1]);label('B 终点',[1.15,-1.2,.68]);label('S 注射行程',[1.61,-.35,.7],'blue','dimension');arrow([.8,1.13,0],[-.45,1.13,0],'blue',.03);
  phase=q<.01?0:q<.995?1:2;annotation='看螺杆同一基准点，从 A 移到 B';metric('注射行程 S',ctx.specValue||'A ↔ B');metric('当前位移',numbers[0]?Math.round(Number(numbers[0])*q)+' mm':'沿轴线移动','warm');note='料筒固定，蓝色起止面固定；橙色游标跟随螺杆尾端，不用喷料表示行程。';
 }
 if(id==='clamp-stroke'){
  h.ground(8,3.6);const section=seconds<4.8?0:1,local=section?seconds-4.8:seconds,open=section?1:Math.sin(clamp(local/3.8)*PI/2),adjust=section?.8*ease(local/3.8):0,back=-1.8-adjust,moving=.85-1.1*open-adjust,fixed=2.17;
  plate(back,0,0,1,'rear-platen');plate(moving,0,0,1,'moving-platen');plate(fixed,0,0,1,'fixed-platen');for(const y of [-.78,.78])for(const z of [-.7,.7])cyl(-.2,y,z,6.55,.07,'bright');for(const z of [-.72,.72])box(-.3,-1.29,z,6.8,.1,.16,'dark');
  const a=back+.28,b=moving-.24,kx=(a+b)/2,knee=.95-Math.sqrt(Math.max(0,1.07**2-((b-a)/2)**2)),cx=kx-Math.sqrt(Math.max(0,.95**2-knee**2));
  for(const z of [-.5,.5])for(const sy of [-1,1]){for(const[p,q]of [[[a,sy*.95,z],[kx,sy*knee,z]],[[kx,sy*knee,z],[b,sy*.95,z]],[[cx,0,z],[kx,sy*knee,z]]]){const n=line(p,q,'silver',.085,'fixed-toggle-link');n.length=Math.hypot(...q.map((v,i)=>v-p[i]))}for(const p of [[a,sy*.95,z],[kx,sy*knee,z],[b,sy*.95,z]])cyl(...p,.17,.115,'dark',[0,PI/2,0])}
  for(const z of [-.7,.7]){ring(back-.22,.78,z,.18,.15,'dark');ring(back-.22,-.78,z,.18,.15,'dark')}ring(back-.22,0,0,.08,.83,'silver');for(let j=0;j<32;j++){const a=j/32*TAU+(section?local*.8:0);box(back-.22,Math.cos(a)*.85,Math.sin(a)*.85,.08,.07,.08,'silver',[a,0,0])}
  if(!section){box(1.78,0,0,.5,1.17,1.08,'dark');box(moving+.39,0,0,.5,1.17,1.08,'silver');dim('opening','开合模行程',[-.25,-1.12,1.05],[.85,-1.12,1.05],[[[moving,-.5,1.05],[moving,-1.23,1.05]]]);arrow([.6,1.47,0],[-.45,1.47,0]);label('活动模板',[moving,.35,1.02]);annotation='动作 1 · 活动模板开合模';phase=0;metric('开合模行程',ctx.specValue||'活动模板移动距离')}
  else{const ref=line([-1.8,-1.11,1.05],[back,-1.11,1.05],'warm',.04);if(ref)ref.overlay=true;arrow([-1.65,1.47,0],[-2.7,1.47,0],'warm');label('后板向后调模',[back,1.2,.7],'warm');label('安装空间增大',[.8,.05,1.05],'warm');annotation='动作 2 · 后板后移，调模空间增加';phase=1;metric('后板调模','扩大安装空间','warm')}
  label('固定模板',[fixed,1.21,.7],'cyan');note='后板调模与每次开合模是两种动作；调模用于适应不同闭合模具厚度。';
 }
 if(id==='clamp'){
  const closed=seconds>=1.55,travel=ease(seconds/1.55),load=ease((seconds-1.55)/1.25),gap=1.22*(1-travel),target=Number(numbers[0])||0,force=closed&&target?Math.min(target,1+Math.floor((target-1)*load)):0;
  h.ground(6.5,3.5);for(const y of [-.84,.84])for(const z of [-.78,.78])cyl(-.35,y,z,4.9,.065,'bright');plate(-1.01-gap);plate(1.01);
  const tint=[mix(.96,.94,load),mix(.97,.055,load),mix(.98,.035,load)];
  box(-.45-gap,0,0,.9,1.4,1.28,tint,null,'force-moving-mold');box(.45,0,0,.9,1.4,1.28,tint,null,'force-fixed-mold');
  if(!closed)arrow([-2.0,1.12,.9],[-.7,1.12,.9],'blue',.035,.2);
  if(closed){label(target?force+' kN':'锁模力',[0,1.18,.5],load>.2?'warm':'blue','force');for(const side of [-1,1])arrow([side*1.85,-.05,.94],[side*.7,-.05,.94],'warm',.025+load*.025,.2);}
  phase=!closed?0:load<1?1:2;phaseLabel=info.phases[phase];annotation=closed?'贴紧后建立锁模力':'向前合模 · 模具贴紧';metric('当前锁模力',closed?(target?force+' kN':'以设备参数为准'):'合模中',closed?'warm':'blue');metric('设备锁模力',ctx.specValue||'以设备参数为准');note='白色 → 红色表示两半模具相互受力，不表示温度；贴紧后才开始累计锁模力。';
 }
 if(id==='mold'){
  h.ground(6,2.8);for(const [i,y]of [[0,.77],[1,-.66]]){const len=i?2.5:(numbers[1]?2.5*Number(numbers[0])/Number(numbers[1]):.95),x0=-1.55,x1=x0+len;box(x0-.12,y,0,.19,.98,1.17,'silver');box(x1+.12,y,0,.19,.98,1.17,'silver');box(x0+len*.25,y,0,len*.5,.85,1.08,i===phase?'teal':'silver');box(x0+len*.75,y,0,len*.5,.85,1.08,'dark');dim('thickness-'+i,'闭合模具厚度',[x0,y-.58,.7],[x1,y-.58,.7],[],'blue',.025);label(i?'B 较厚模具':'A 较薄模具',[1.75,y+.05,.65],i?'warm':'blue');}
  annotation='两副模具对比 · 沿轴向量总厚度';metric('最小容模',v(0,'mm','较薄模具'));metric('最大容模',v(1,'mm','较厚模具'),'warm');note='两个闭合模具同时展示，不把模具压缩变形，也不把容模厚度画成开模距离。';
 }
 if(id==='ejector'){
  const ground=h.ground(6,3.3,-1.43),q=ease((seconds-.6)/.6),retract=1-ease((seconds-2.65)/.7),push=.58*q*retract;
  for(const z of [-.58,.58]){box(-1.25,-1.04,z,.24,.72,.25,'white');box(-1.25,-1.39,z,.72,.08,.54,'silver')}box(-1.3,.15,0,.2,1.65,1.57,'silver');for(const z of [-.66,.66])box(-.66,.15,z,1.16,1.46,.18,'silver');box(.03,.15,0,.24,1.5,1.48,'dark');box(-.73+push,.15,0,.12,1.01,1.0,'silver',null,'ejector-plate');
  for(const y of [-.26,.48])for(const z of [-.36,0,.36])cyl(-.4+push,y,z,1.24,.038,'bright');cyl(-1.75,.15,0,.7,.22,'dark');cyl(-1.21+push*.5,.15,0,.7+push,.075,'bright');
  const free=Math.max(0,seconds-1.25),angle=Math.min(PI/2,free*1.7),halfY=.45*Math.cos(angle)+.065*Math.sin(angle),drop=.15-free*free*2.4,cy=Math.max(ground+halfY,drop),px=.24+.58*q+Math.min(.27,free*.26);box(px,free?cy:.15,0,.13,.9,.96,'teal',[0,0,-angle],'ejected-product');
  if(free>.7&&free<1.8){const n=ring(px,ground+.02,0,.014,.3+(free-.7)*.65,'warm',[0,0,PI/2]);n.opacity=clamp(1.8-free)*.5}
  if(seconds>.6&&seconds<1.35)arrow([-.9,1.22,.4],[.7,1.22,.4],'blue',.05,.25);
  label('顶出板',[-1.8,.45,.75]);line([-.73+push,.15,.55],[-1.64,.39,.75],'blue',.012);label('动模与顶针',[.05,.92,.58],'cyan');label(free>.7?'制品落地':'推出制品',[px+1,free?cy:.15,.7],'warm');line([px,free?cy:.15,.5],[px+.9,free?cy:.15,.7],'warm',.012);
  phase=seconds<.6?0:seconds<1.25?1:2;annotation=phase===2?'脱模 → 下落 → 落地':'顶出板带动顶针推出板状制品';metric('顶出行程',v(0,'mm','顶针轴向位移'));metric('顶出力',v(1,'kN','沿顶出方向作用'),'warm');note='制品先离开动模，再因重力下落；针板回缩与制品下落分别演示。';
 }
 if(id==='heat'){
  h.ground(7,3.0,-1.15);add('shell',-1.65,.1,0,.42,.37,.37,'silver');add('band',.16,.1,0,3.15,.37,.37,'silver');ring(-1.89,.1,0,.1,.39,'silver');add('cone',-2.12,.1,0,.3,.23,.23,'silver',[0,PI,0]);
  for(const x of [-1.02,0,.98]){const n=add('band',x,.1,0,.55,.43,.43,[.7,.36,.13]);n.emission=.16+.14*wave;box(x,.58,.1,.2,.12,.22,'silver');line([x,.65,.16],[x,.81,.62],'black',.022);line([x,.81,.62],[x,-.83,.81],'black',.022);line([x,-.83,.81],[1.89,-.83,.81],'dark',.02);
   for(let j=0;j<4;j++){const a=j*PI/2+t*.4,p=[x+.16*Math.sin(a*1.3),.1+Math.cos(a)*.45,Math.sin(a)*.45];glow(p,.14,'warm',.35+.2*Math.sin(t*2+j)**2);const dot=add('sphere',...p,.033,.033,.033,'warm');dot.emission=.6}
   // Sparse rising refraction-like wisps: heat haze, never smoke or flame.
   for(let j=0;j<3;j++){const f=(m*2+j/3)%1,start=[x+Math.sin(f*8+j)*.12,.69+f*.76,0];for(let k=0;k<3;k++){const a=[start[0]+Math.sin(k*1.7+f*6)*.035,start[1]+k*.09,.02],b=[start[0]+Math.sin((k+1)*1.7+f*6)*.035,start[1]+(k+1)*.09,.02];const n=line(a,b,'warm',.012);n.opacity=(1-f)*.34;n.unlit=1;n.tag='heat-haze'}}
   arrow([x,.1+.76,0],[x,.1+.45,0],'warm',.02,.12);
  }
  box(1.92,-.55,.8,.35,.65,.23,'dark');for(const x of [-1.5,1.4]){box(x,-.61,0,.12,.63,.55,'white');box(x,-.97,0,.5,.1,.85,'silver')}
  label('加热圈发热点',[.0,1.1,.56],'warm');line([0,.52,.45],[0,.96,.56],'warm',.012);label('向内供热',[-1.61,.11,.45],'warm');annotation='通电发热 · 亮点与热浪';metric('电热功率',ctx.specValue||'加热装置额定功率','warm');note='发热点与热浪仅增强供热视觉，不把正常加热画成冒烟故障，不代表实际温度。';
 }
 if(id==='material'){
  h.ground(6.8,3,-1.1);barrel(-.4,.0,0,3.3,.35);screw(-.23,0,0,.68,t*1.4,.88);cyl(1.1,.6,0,.7,.12,'silver',[0,0,PI/2]);add('cone',1.1,1.2,0,.65,.46,.46,'white',[0,0,-PI/2]);ring(1.1,1.55,0,.04,.47,'bright',[0,0,PI/2]);const metering=box(1.1,.64,0,.59,.38,.5,'white');metering.opacity=.18;add('screw-root',1.1,.64,0,.475,.031,.031,'silver');add('helix',1.1,.64,0,.13,.15,.15,'silver',[t*2,0,0]);box(1.55,.64,0,.28,.28,.32,'dark');for(const z of [-.23,.23])for(const x of [.84,1.36])box(x,.64,z,.03,.38,.03,'silver');
  for(let i=0;i<9;i++){const f=(m*3+i/9)%1;const n=add('sphere',1.1+Math.sin(i*2)*.11,1.43-f*1.12,Math.cos(i*2)*.1,.07,.07,.07,'blue');n.tag='feed-pellet'}for(let j=0;j<9;j++){const f=(m+j/9)%1;const n=add('sphere',.89-f*2.75,-.08,.15,.08,.065,.065,f>.6?'warm':'blue');n.tag='plasticising-flow'}
  label('计量送料',[2.1,1.25,0]);line([1.1,.64,.28],[2.02,1.12,.05],'blue',.012);label('旋转塑化',[-.5,.7,.22]);annotation='料斗进料 → 螺杆塑化 → 前端汇料';note='通用塑化路径示意；材料实际加工窗口取决于具体牌号与工艺。';
 }
 if(id==='power'||id==='dimension'||id==='weight'){
  const mode=id==='power'?'power':id==='weight'?'weight':'exterior',p=productNodes(h,series,mode,t),lo=p.bounds.min,hi=p.bounds.max;
  if(id==='dimension'){
   h.ground(12,4.5,-1.29);const L=[[-5,-1.64,1.78],[5,-1.64,1.78]],W=[[-5.22,-1.18,lo[2]],[-5.22,-1.18,hi[2]]],H=[[5.3,-1.21,1.12],[5.3,hi[1],1.12]];
   dim('L','长 L',...L,[[[-5,-1.2,1.32],L[0]],[[5,-1.2,1.32],L[1]]],'blue',.043);dim('W','宽 W',...W,[[[-5,-1.18,lo[2]],W[0]],[[.8,-1.18,hi[2]],W[1]]],'cyan',.043);dim('H','高 H',...H,[[p.hopper,[5.3,hi[1],1.12]],[[5,-1.21,1.12],H[0]]],'warm',.043);
   label('L 长度',[0,-1.97,1.78],'blue','dimension');label('W 宽度',[-5.23,-.9,0],'cyan','dimension');label('H 高度',[5.0,(hi[1]-1.21)/2,1.12],'warm','dimension');
   annotation='按产品正视图校准的 ENE 外形';metric('长度 L',v(0,'m','纵向长度'));metric('宽度 W',v(1,'m','横向宽度'),'cyan');metric('高度 H',v(2,'m','底面至最高点'),'warm');note='L/W/H 分色标注，端点贴合整机外包络；系列参考外观不替代厂家安装尺寸图。';
  }
  if(id==='power'){
   h.ground(12,4.4,-1.29);const points=[p.electrical,p.injection,p.heat];label('电气控制',[1.4,-1.73,1.8]);label('驱动与射台',[3.8,2.2,1],'cyan');label('电热单元',[-.35,1.55,1.2],'warm');line(p.electrical,[1.4,-1.55,1.8],'blue',.016);line(p.injection,[3.8,2.07,1],'cyan',.016);line(p.heat,[-.35,1.45,1.2],'warm',.016);
   const target=points[phase];const a=p.powerInlet,b=[target[0],target[1],target[2]+.22];line(a,b,phase===2?'warm':'blue',.035);for(let i=0;i<5;i++){const f=(m*3+i/5)%1;const n=add('sphere',...a.map((v,j)=>mix(v,b[j],f)),.075,.075,.075,phase===2?'warm':'blue');n.emission=.5}
   glow(target,.42,phase===2?'warm':'blue',.2+.1*wave);annotation='整机视角 · 电气 / 驱动 / 电热';metric('表列系统功率',ctx.specValue||'以技术参数口径为准');note='展示整机用电组成。系统功率与单列电热功率的统计口径按厂家技术文件，不擅自相加。';
  }
  if(id==='weight'){
   const ground=h.ground(12,5,-1.39);box(.4,-1.3,0,8.6,.14,3.0,'silver');const strength=.11*wave;
   // A dominant gravity vector plus individual support reactions, no size rulers.
   arrow([-.5,3.2,1.85],[-.5,1.25-strength,1.85],'warm',.12,.62);for(const x of p.supports)for(const z of [-1,1]){arrow([x,-.4,z],[x,-1.21,z],'warm',.045,.2);const n=ring(x,ground+.02,z,.018,.21+wave*.3,'warm',[0,0,PI/2]);n.opacity=.25+.3*wave}
   label('重力 G ↓',[-.5,2.95,1.85],'warm','dimension');label('机座与支脚承载',[-1.8,-.15,1.4],'warm');line(p.base,[-1.7,-.25,1.4],'warm',.012);label('基础承受压力',[1.6,-1.61,1.66],'warm');annotation='向下的重力 → 机座 → 支脚 → 基础';metric('机器重量',ctx.specValue||'以设备参数为准','warm');note='采用机座剖视与承载构图，向下箭头表示重力；基础光环仅突出受压位置。';
  }
 }
 for(const n of h.nodes)if(n.tag&&n.tag.startsWith('ruler-')){n.emission=.16+.1*Math.sin(t*2);if(id==='dimension')n.emission=n.tag==='ruler-'+['L','W','H'][phase]?.42:.08}
 return {nodes:h.nodes,pins:h.pins,rulers:h.rulers,metrics:h.metrics,phase,phaseLabel:phaseLabel||info.phases[phase],progress:m,info,annotation,note,period};
}
module.exports={technicalSceneAt,technicalInfo};
