// R83: simultaneous true-axis rulers choose noncrossing exterior edges.
const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
const glyphs=t=>Array.from(t).reduce((n,c)=>n+(/[\u2e80-\uffff]/.test(c)?1:.56),0);
const intersects=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function layoutLabels(labels,bounds,width,height){
 if(!width||!height)return [];
 const occupied=[],part=bounds?{l:bounds.left*width/100-5,r:bounds.right*width/100+5,t:bounds.top*height/100-5,b:bounds.bottom*height/100+5}:null;
 return labels.filter(finite).map(p=>{
  const large=p.kind==='force'||p.kind==='weight',w=Math.min(width-16,glyphs(p.text)*(large?24:13)+(large?24:10)),h=large?42:23;
  const ax=p.x*width/100,ay=p.y*height/100,candidates=[[ax,ay]];
  if(part)candidates.push([ax,part.t-h/2-8],[ax,part.b+h/2+8]);
  candidates.push([width/2,h/2+6],[width/2,height-h/2-6]);
  let chosen;
  for(const [cx,cy]of candidates){const x=bound(cx,w/2+5,width-w/2-5),y=bound(cy,h/2+5,height-h/2-5),r={l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2};
   if(!chosen)chosen={x,y,r};
   if((!part||!intersects(r,part))&&!occupied.some(o=>intersects(o,r))){chosen={x,y,r};break;}
  }
  occupied.push(chosen.r);return {...p,x:chosen.x/width*100,y:chosen.y/height*100,leader:false};
 });
}
function segment(a,b,tone,extension=false){const dx=b.x-a.x,dy=b.y-a.y;return {x:a.x,y:a.y,length:Math.hypot(dx,dy),angle:Math.atan2(dy,dx)*180/Math.PI,tone,extension};}
function layoutSet(measurements,bounds,width,height){
 if(!width||!height)return [];
 const occupied=[],pad=7,clip=p=>({x:bound(p.x,pad,width-pad),y:bound(p.y,pad,height-pad)}),px=p=>({x:p.x*width/100,y:p.y*height/100});
 return measurements.filter(r=>r.active!==false&&finite(r.a)&&finite(r.b)).map(r=>{
  let a=px(r.a),b=px(r.b);const anchors=(r.anchors||[r.a,r.b]).map(px),tone=r.tone||'blue',font=13,text=r.text||r.key;
  let dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  if(r.foreshortening<.10||length<1){const label=text+' · 端视',w=Math.min(width-24,glyphs(label)*font+22),x=bound(mid.x,w/2+8,width-w/2-8),y=bound(mid.y,20,height-20);return {key:r.key,text:label,tone,depth:true,x,y,angle:0,fontSize:font,segments:[],ticks:[],textBox:{l:x-w/2,r:x+w/2,t:y-11,b:y+11}};}
  if(dx<0||(Math.abs(dx)<.01&&dy<0)){[a,b]=[b,a];[anchors[0],anchors[1]]=[anchors[1],anchors[0]];dx=-dx;dy=-dy;}
  // Use the projected physical ruler exactly where it is. Moving every ruler
  // outside the whole-machine rectangle created the crossed, elongated leaders.
  const p=clip(a),q=clip(b),main=segment(p,q,tone),theta=main.angle*Math.PI/180,u={x:Math.cos(theta),y:Math.sin(theta)},n={x:-Math.sin(theta),y:Math.cos(theta)},preferred=({top:[0,-1],bottom:[0,1],left:[-1,0],right:[1,0]})[r.placement]||[0,1];
  if(n.x*preferred[0]+n.y*preferred[1]<0){n.x=-n.x;n.y=-n.y;}
  const w=Math.min(width-24,glyphs(text)*font+8),hw=Math.abs(u.x)*w/2+Math.abs(u.y)*9,hh=Math.abs(u.y)*w/2+Math.abs(u.x)*9;
  // Long dimensions carry their number directly in the line's centre. For a
  // short real stroke, keep the true span and put its number immediately beside it.
  let chosen;
  for(const t of [.5,.35,.65]){const offset=main.length<w+12?14:0,x=bound(p.x+(q.x-p.x)*t+n.x*offset,hw+5,width-hw-5),y=bound(p.y+(q.y-p.y)*t+n.y*offset,hh+5,height-hh-5),box={l:x-hw,r:x+hw,t:y-hh,b:y+hh};chosen={x,y,box};if(!occupied.some(o=>intersects(o,box)))break;}
  occupied.push(chosen.box);
  return {key:r.key,text,tone,depth:false,x:chosen.x,y:chosen.y,angle:main.angle,fontSize:font,textBox:chosen.box,segments:[main,...[p,q].map((v,i)=>segment(clip(anchors[i]),v,tone,true)).filter(s=>s.length>2)],ticks:[p,q].map(v=>({...v,angle:main.angle+90}))};
 });
}
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function hull(points){const p=points.filter(finite).slice().sort((a,b)=>a.x-b.x||a.y-b.y),half=a=>{const out=[];for(const p of a){while(out.length>1&&cross(out[out.length-2],out[out.length-1],p)<=0)out.pop();out.push(p);}return out.slice(0,-1)};return half(p).concat(half(p.slice().reverse()));}
function inside(p,poly){return poly.length>2&&poly.every((a,i)=>cross(a,poly[(i+1)%poly.length],p)>=-.01);}
const ends=s=>[{x:s.x,y:s.y},{x:s.x+Math.cos(s.angle*Math.PI/180)*s.length,y:s.y+Math.sin(s.angle*Math.PI/180)*s.length}];
function crossing(s,t){const [a,b]=ends(s),[c,d]=ends(t);return cross(a,b,c)*cross(a,b,d)<-1&&cross(c,d,a)*cross(c,d,b)<-1;}
function throughBox(s,r){const [a,b]=ends(s);if(a.x>r.l&&a.x<r.r&&a.y>r.t&&a.y<r.b||b.x>r.l&&b.x<r.r&&b.y>r.t&&b.y<r.b)return true;return [[r.l,r.t,r.r,r.t],[r.r,r.t,r.r,r.b],[r.r,r.b,r.l,r.b],[r.l,r.b,r.l,r.t]].some(([x,y,u,v])=>crossing(s,segment({x,y},{x:u,y:v},'')));}
function layoutMeasurements(measurements,bounds,width,height){
 const all=(measurements||[]).filter(r=>r.active!==false&&finite(r.a)&&finite(r.b));
 if(!width||!height)return [];
 if(!all.some(r=>r.alternatives&&r.alternatives.length))return layoutSet(all,bounds,width,height);
 const poly=hull((bounds&&bounds.outline||[]).map(p=>({x:p.x*width/100,y:p.y*height/100}))),cy=poly.length?poly.reduce((s,p)=>s+p.y,0)/poly.length:height/2;
 const choices=all.map(r=>(r.alternatives||[r]).map((a,index)=>{const q={...r,...a,alternatives:undefined},item=layoutSet([q],bounds,width,height)[0];let score=index*.001;
  if(item.depth&&poly.length){const cx=poly.reduce((s,p)=>s+p.x,0)/poly.length,dx=item.x-cx,dy=item.y-cy,l=Math.hypot(dx,dy)||1,box=item.textBox,x=bound(item.x+dx/l*18,(box.r-box.l)/2+5,width-(box.r-box.l)/2-5),y=bound(item.y+dy/l*18,16,height-16),sx=x-item.x,sy=y-item.y;item.x=x;item.y=y;item.textBox={l:box.l+sx,r:box.r+sx,t:box.t+sy,b:box.b+sy};}
  for(const p of [q.a,q.b]){const x=p.x*width/100,y=p.y*height/100;score+=Math.max(0,8-x,x-width+8,8-y,y-height+8)*60;}
  for(const s of item.segments.filter(s=>!s.extension)){const [a,b]=ends(s);for(const t of [.15,.35,.5,.65,.85])if(inside({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},poly))score+=400;}
  if(inside({x:item.x,y:item.y},poly))score+=300;
  if(r.key==='L'&&item.y<cy)score+=50;if(item.depth)score+=25;
  return {item,score};}));
 let best=null;
 const visit=(row,picked,score)=>{if(best&&score>best.score)return;if(row===choices.length){best={score,items:picked.map(c=>c.item)};return;}
  for(const c of choices[row]){let extra=c.score;for(const p of picked){const a=c.item,b=p.item;if(intersects(a.textBox,b.textBox))extra+=5000;for(const s of a.segments){if(throughBox(s,b.textBox))extra+=700;for(const t of b.segments)if(crossing(s,t))extra+=s.extension||t.extension?160:1600;}for(const t of b.segments)if(throughBox(t,a.textBox))extra+=700;}visit(row+1,picked.concat(c),score+extra);}
 };visit(0,[],0);return best?best.items:layoutSet(all,bounds,width,height);
}
function loadChevrons(effect,bounds){
 if(!effect)return [];
 const y=bound(bounds?(bounds.top+bounds.bottom)/2:50,30,65),left=bound(bounds?bounds.left-4:6,5,15),right=bound(bounds?bounds.right+4:94,85,95);
 const items=[0,1,2].map(i=>{const q=(effect.flow-i*.2+1)%1;return {id:i,opacity:.15+.85*Math.pow((1+Math.cos(q*Math.PI*2))/2,2),offset:effect.flow*7};});
 return [{side:'left',x:left,y,items},{side:'right',x:right,y,items}];
}
module.exports={layoutLabels,layoutMeasurements,loadChevrons};
