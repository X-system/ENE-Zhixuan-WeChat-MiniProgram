// R91, selected proposal 5: L/W on the footprint; H on an outside upright.
// Geometry remains the real projected span; short/end-on views never fake length.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const overlap=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
const glyphs=t=>Array.from(t).reduce((n,c)=>n+(/[\u2e80-\uffff]/.test(c)?1:.56),0);
function hull(points){const a=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y),side=ps=>{const q=[];for(const p of ps){while(q.length>1&&cross(q[q.length-2],q[q.length-1],p)<=0)q.pop();q.push(p);}return q.slice(0,-1)};return side(a).concat(side(a.slice().reverse()));}
const line=(a,b,tone,extension=false)=>({x:a.x,y:a.y,length:Math.hypot(b.x-a.x,b.y-a.y),angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,tone,extension});
const ends=s=>[{x:s.x,y:s.y},{x:s.x+Math.cos(s.angle*Math.PI/180)*s.length,y:s.y+Math.sin(s.angle*Math.PI/180)*s.length}];
function crossing(s,t){const [a,b]=ends(s),[c,d]=ends(t);return cross(a,b,c)*cross(a,b,d)<-1&&cross(c,d,a)*cross(c,d,b)<-1;}
function hits(s,r){const [a,b]=ends(s);return [a,b].some(p=>p.x>r.l&&p.x<r.r&&p.y>r.t&&p.y<r.b)||[[r.l,r.t,r.r,r.t],[r.r,r.t,r.r,r.b],[r.r,r.b,r.l,r.b],[r.l,r.b,r.l,r.t]].some(([x,y,u,v])=>crossing(s,line({x,y},{x:u,y:v},'')));}
const rect=(x,y,w,h,angle=0)=>{const a=angle*Math.PI/180,hw=(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*h)/2,hh=(Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*h)/2;return {l:x-hw,r:x+hw,t:y-hh,b:y+hh};};
const upright=a=>a>90?a-180:a< -90?a+180:a;
function labelPolygon(x,y,w,h,angle){const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>({x:x+u*w/2*c-v*h/2*s,y:y+u*w/2*s+v*h/2*c}));}
// The same convex regions are tested many times in one view. Prepare their
// axes once, then reject with a spatial broad phase before exact SAT tests.
function prepare(poly){return {poly,axes:poly.map((p,i)=>{const q=poly[(i+1)%poly.length],nx=q.y-p.y,ny=p.x-q.x;let lo=Infinity,hi=-Infinity;for(const v of poly){const d=v.x*nx+v.y*ny;lo=Math.min(lo,d);hi=Math.max(hi,d);}return {nx,ny,lo,hi,pad:Math.hypot(nx,ny)};})};}
function separated(a,b){for(const axis of a.axes){let lo=Infinity,hi=-Infinity;for(const p of b.poly){const d=p.x*axis.nx+p.y*axis.ny;lo=Math.min(lo,d);hi=Math.max(hi,d);}if(axis.hi<lo-axis.pad||hi<axis.lo-axis.pad)return true;}return false;}
const polygonOverlap=(a,b)=>!separated(a,b)&&!separated(b,a);
function spatialIndex(obstacles,width,height){
 const size=32,cols=Math.max(1,Math.ceil(width/size)),rows=Math.max(1,Math.ceil(height/size)),cells=Array.from({length:cols*rows},()=>[]);let stamp=0;
 const range=box=>[clamp(Math.floor(box.l/size),0,cols-1),clamp(Math.floor(box.r/size),0,cols-1),clamp(Math.floor(box.t/size),0,rows-1),clamp(Math.floor(box.b/size),0,rows-1)];
 for(const o of obstacles){const [l,r,t,b]=range(o);for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)cells[y*cols+x].push(o);}
 return (box,test)=>{const [l,r,t,b]=range(box),id=++stamp;for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)for(const o of cells[y*cols+x]){if(o.stamp===id)continue;o.stamp=id;if(overlap(o,box)&&test(o))return true;}return false;};
}
let memo;
function layout(input,bounds,width,height){
 if(!width||!height)return [];
 const signature=JSON.stringify([width,height,input,bounds&&bounds.outline]);if(memo&&memo.signature===signature&&memo.obstacles===(bounds&&bounds.obstacles))return memo.result;
 const px=p=>({x:p.x*width/100,y:p.y*height/100}),rulers=input.filter(r=>r.machineSize),poly=hull((bounds&&bounds.outline||[]).filter(finite).map(px)),ground=[];
 for(const r of rulers.filter(r=>r.key!=='H'))for(const a of r.alternatives||[r])if(a.groundEdge!==false&&finite(a.a)&&finite(a.b))ground.push(px(a.a),px(a.b));
 const middle=ps=>ps.length?ps.reduce((a,p)=>({x:a.x+p.x/ps.length,y:a.y+p.y/ps.length}),{x:0,y:0}):{x:width/2,y:height/2},groundCenter=middle(ground),center=middle(poly),inside=p=>poly.length>2&&poly.every((q,i)=>cross(q,poly[(i+1)%poly.length],p)>=-.01);
 const obstacles=(bounds&&bounds.obstacles||[]).map(r=>({l:r.left*width/100-2,r:r.right*width/100+2,t:r.top*height/100-2,b:r.bottom*height/100+2,outline:r.outline})).filter(r=>r.r-r.l>.5&&r.b-r.t>.5),query=spatialIndex(obstacles,width,height);
 const shapeOf=o=>{if(o.shape===undefined)o.shape=o.outline?prepare(hull(o.outline.map(px))):null;return o.shape;};
 const leaderHits=(p,u)=>{if(Math.hypot(u.x-p.x,u.y-p.y)<=12)return false;for(const f of [.3,.6,.9]){const at={x:p.x+(u.x-p.x)*f,y:p.y+(u.y-p.y)*f};if(query({l:at.x-.001,r:at.x+.001,t:at.y-.001,b:at.y+.001},o=>{const s=shapeOf(o);return s&&s.poly.length>2&&s.poly.every((v,i)=>cross(v,s.poly[(i+1)%s.poly.length],at)>0);}))return true;}return false;};
 const choices=rulers.map(r=>{
  const items=[],text=r.text||r.key,tone=r.tone||'blue',font=13,tw=glyphs(text)*font+8,th=19;
  for(const a of r.alternatives||[r]){
   if(r.footprint&&r.key!=='H'&&a.groundEdge===false)continue;
   if(!finite(a.a)||!finite(a.b))continue;
   const p=px(a.a),q=px(a.b),dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy),mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2},c=r.key==='H'?center:groundCenter;
   if(a.foreshortening<.10||len<2){
    const label=text+' · 端视',w=glyphs(label)*font+18;
    for(const [x,y]of [[mid.x,mid.y+23],[mid.x,mid.y-23],[width/2,18],[width/2,height-18]]){
     const xx=clamp(x,w/2+7,width-w/2-7),yy=clamp(y,18,height-18),box=rect(xx,yy,w,20);
     items.push({key:r.key,text:label,tone,depth:true,x:xx,y:yy,angle:0,fontSize:font,textBox:box,segments:[],ticks:[],arrowheads:[],cost:30+(inside({x:xx,y:yy})?300:0)});
    }continue;
   }
   let nx=-dy/len,ny=dx/len;if(nx*(mid.x-c.x)+ny*(mid.y-c.y)<-.001||(Math.abs(nx*(mid.x-c.x)+ny*(mid.y-c.y))<.001&&ny<0)){nx=-nx;ny=-ny;}
   for(const gap of [10,18,28,40,56]){
    const u={x:p.x+nx*gap,y:p.y+ny*gap},v={x:q.x+nx*gap,y:q.y+ny*gap},main=line(u,v,tone),angle=upright(main.angle),short=len<tw+16;
    // Extension geometry is identical for every text candidate on this line.
    const leadersBlocked=obstacles.length&&(leaderHits(p,u)||leaderHits(q,v));
    for(const fraction of (short?[.5,.15,.85,-.15,1.15]:[.5,.3,.7]))for(const away of (short?[th/2+6,-th-9]:[0])){
     const x=u.x+dx*fraction+nx*away,y=u.y+dy*fraction+ny*away,box=rect(x,y,tw,th,angle),outside=Math.max(0,6-box.l,box.r-width+6,6-box.t,box.b-height+6,...[u,v].flatMap(t=>[6-t.x,t.x-width+6,6-t.y,t.y-height+6]));
     const endpointBodies=[{x:u.x+nx*4,y:u.y+ny*4},{x:v.x+nx*4,y:v.y+ny*4}];
     let shape;const bodyPenalty=obstacles.length?(query(box,r=>{const other=shapeOf(r);return !other||polygonOverlap(shape||(shape=prepare(labelPolygon(x,y,tw,th,angle))),other);})?1000000:0):(inside({x,y})?1200:0),nearSidePenalty=r.key==='H'?Math.max(0,width/2-mid.x)*.03:Math.max(0,groundCenter.y-mid.y)*.4;
     items.push({key:r.key,text,tone,depth:false,x,y,angle,fontSize:font,textBox:box,segments:[main,line(p,u,tone,true),line(q,v,tone,true)],ticks:[],arrowheads:[{...u,angle:main.angle},{...v,angle:main.angle+180}],cost:gap+Math.abs(.5-fraction)*14+(away<0?6:0)+outside*1000000000+bodyPenalty+(leadersBlocked?1000000:0)+nearSidePenalty+(endpointBodies.some(inside)?30:0),outside});
    }
   }
  }
  return items.sort((a,b)=>a.cost-b.cost).slice(0,10);
 });
 const collision=(a,b)=>{let cost=overlap(a.textBox,b.textBox)?100000000:0;
  for(const s of a.segments){if(hits(s,b.textBox))cost+=100000;for(const t of b.segments)if(crossing(s,t))cost+=s.extension||t.extension?3000:10000000;}
  for(const s of b.segments)if(hits(s,a.textBox))cost+=100000;return cost;
 };
 const pairs={};for(let i=0;i<choices.length;i++)for(let j=0;j<i;j++)pairs[i+'-'+j]=choices[i].map(a=>choices[j].map(b=>collision(a,b)));
 let best;const visit=(i,picked,indices,score)=>{if(best&&score>=best.score)return;if(i===choices.length){best={items:picked,score};return;}for(let k=0;k<choices[i].length;k++){const a=choices[i][k];let cost=a.cost;for(let j=0;j<i;j++)cost+=pairs[i+'-'+j][k][indices[j]];visit(i+1,picked.concat(a),indices.concat(k),score+cost);}};visit(0,[],[],0);
 let result=best&&best.items;
 // At an extreme zoom/pan, full true dimensions cannot fit. Never clamp their
 // endpoints into false spans. Keep all three values in a compact explicit key.
 if(!result||result.length!==rulers.length||result.some(m=>m.outside>0)||result.some((a,i)=>result.slice(i+1).some(b=>overlap(a.textBox,b.textBox)||a.segments.length&&b.segments.length&&crossing(a.segments[0],b.segments[0])))){
  const atTop=!bounds||bounds.top>23;
  result=rulers.map((r,i)=>{const text=r.text+' · 局部视图',w=Math.min(width-16,glyphs(text)*13+12),x=width/2,y=atTop?18+i*25:height-68+i*25;return {key:r.key,text,tone:r.tone,depth:true,x,y,angle:0,fontSize:13,textBox:rect(x,y,w,20),segments:[],ticks:[],arrowheads:[]};});
 }
 result=result.map(({cost,outside,...r})=>r);memo={signature,obstacles:bounds&&bounds.obstacles,result};return result;
}
module.exports={layout};
