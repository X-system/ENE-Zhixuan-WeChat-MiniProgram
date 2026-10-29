const {productNodes}=require('./ene-product');
const PI=Math.PI,TAU=PI*2;
const C={silver:[.68,.7,.72],bright:[.88,.9,.92],dark:[.18,.19,.2],black:[.045,.05,.055],teal:[0,.65,.63],white:[.95,.955,.96],blue:[.035,.43,.91],cyan:[.05,.7,.88],warm:[1,.36,.055],gold:[.72,.53,.23],purple:[.53,.32,.82]};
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
 clamp:{title:'合模贴紧，再建立锁模力',parts:['活动模板向前合模','锁模力由 1 快速累加','白色模板逐渐变红表示受力'],phases:['活动模板向前合模','贴紧后快速建立锁模力','保持额定锁模力'],view:6.3,camera:camera(.35,.16)},
 spacing:{title:'拉杆内侧到内侧的净距',parts:['水平净距 W','垂直净距 H','四根拉杆'],phases:['四根拉杆的正视图','横向标尺贴住左右内侧','纵向标尺贴住上下内侧'],view:4.6,camera:camera(-PI/2,0,[-.6,-.08,0])},
 speed:{title:'快速推进 · 喷嘴高速排料',parts:['螺杆快速前进','喷嘴出口','熔料向前飞出'],phases:['蓄料准备','快速注射','排料后等待下一次示意'],view:8.6,camera:camera(-.15,.08,[-.45,.06,0])},
 stroke:{title:'注射行程 = 同一基准点的轴向位移',parts:['A 螺杆起点','B 螺杆终点','S 轴向移动距离'],phases:['A：记录螺杆尾端基准点','螺杆向前移动，标尺累计','B：起点到终点即注射行程'],view:6.7,camera:camera(0,.06,[.05,-.03,0])},
 'clamp-stroke':{title:'开合模行程与后板调模分开观察',parts:['固定模板不动','活动模板开合模','后板调模后移'],phases:['活动模板完成开合模行程','后板向后调模，安装空间增加','两种动作的用途分别标明'],view:7.7,camera:camera(-.24,.16,[-.15,.02,0])},
 mold:{title:'真实模板的模具安装空间对比',parts:['较薄安装空间','较厚安装空间','厚度沿注塑轴线量取'],phases:['对照最小容模厚度','对照最大容模厚度','模具厚度不是开模行程'],view:5.9,camera:camera(.06,.1,[0,.05,0])},
 ejector:{title:'真实顶出机构推出脱模示意板',parts:['顶出板','穿过动模的顶针','脱模后落下的教学示意板'],phases:['制品留在动模上','顶针推出制品','制品落下，顶出机构复位'],view:5.9,camera:camera(.5,.16,[.2,-.05,0])},
 power:{title:'整机用电组成与电能传递',parts:['电气控制面板','驱动与射台','料筒电热单元'],phases:['主电源接入与电气控制','驱动部分带动射台执行','加热回路向料筒供热'],view:12.4,camera:camera(-.36,.2,[0,.78,0])},
 heat:{title:'加热圈发热与向内供热',parts:['通电的加热圈','发热亮点与热浪','料筒向内部物料传热'],phases:['接线端向加热圈供电','发热亮点与热浪出现','热量向料筒内部传递'],view:6.6,camera:camera(-.22,.12,[0,.03,0])},
 dimension:{title:'ENE 产品外形 · 长 / 宽 / 高',parts:['蓝色 L：机身长度','青色 W：机身宽度','橙色 H：机身高度'],phases:['L：沿机身纵向量长度','W：沿机身横向量宽度','H：从底面到最高点量高度'],view:12.9,camera:camera(-.38,.18,[0,.8,0])},
 weight:{title:'重力向下，经机座与支脚传给基础',parts:['重力方向向下','机座与支脚承载','基础承受向下的载荷'],phases:['整机重力始终向下','机座与支脚传递载荷','基础承载，压力区域突出'],view:12.4,camera:camera(.4,.3,[0,.5,0])},
 material:{title:'料斗进料 · 螺杆旋转塑化',parts:['真实料斗与进料口','旋转的塑化螺杆','前端汇集的物料'],phases:['颗粒从料斗进入','螺杆旋转输送并塑化','物料在料筒前端汇集'],view:6.2,camera:camera(-.18,.27,[0,.18,0])}
};
for(const [id,info]of Object.entries(technicalInfo))info.minHeight=['power','dimension','weight'].includes(id)?6.4:3.5;
technicalInfo.screw={title:'实机螺杆螺纹外径',parts:['真实螺纹棱外缘','外径测量两端','当前所选直径'],phases:['观察真实螺杆','测量螺纹外径','显示当前选择'],view:4,minHeight:2};
function technicalSceneAt(id,t=0,series='EA',ctx={}){
 if(id==='showroom'){if(!showroomCache[series]){const h=kit();productNodes(h,series,'showroom');showroomCache[series]={nodes:h.nodes,pins:[],phase:0,progress:0,info:{title:'ENE 整机',phases:['整机展示'],parts:[],view:11.8,minHeight:4.8,camera:camera(-.42,.15,[0,.63,0])}}}return showroomCache[series];}
 const info=technicalInfo[id];if(!info)return null;const period=id==='speed'?3.4:id==='ejector'?5.8:id==='clamp-stroke'?9.6:7.2,m=((t%period)+period)%period/period,phase=Math.min(2,Math.floor(m*3));
 return {nodes:[],pins:[],rulers:[],metrics:[],phase,progress:m,info,annotation:id==='screw'&&ctx.diameter?'Ø '+ctx.diameter+' mm':info.title,note:'实机结构正在加载，参数数值以当前设备为准。'};
}
module.exports={technicalSceneAt,technicalInfo};
