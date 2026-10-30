// R81: dimensions stay attached to their projected measurement line.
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
function layoutMeasurements(measurements,bounds,width,height){
 if(!width||!height)return [];
 const occupied=[],lanes={},pad=10,clip=p=>({x:bound(p.x,pad,width-pad),y:bound(p.y,pad,height-pad)});
 const px=p=>({x:p.x*width/100,y:p.y*height/100});
 const part=bounds?[[bounds.left,bounds.top],[bounds.right,bounds.top],[bounds.right,bounds.bottom],[bounds.left,bounds.bottom]].map(([x,y])=>({x:x*width/100,y:y*height/100})):[];
 return measurements.filter(r=>finite(r.a)&&finite(r.b)).map(r=>{
  let a=px(r.a),b=px(r.b);const anchors=(r.anchors||[r.a,r.b]).map(px),tone=r.tone||'blue',font=13,text=r.text||r.key;
  let dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  if(r.foreshortening<.10||length<1){const label=text+' · 端视',w=Math.min(width-24,glyphs(label)*font+12),x=bound(mid.x,w/2+8,width-w/2-8),y=bound(mid.y,20,height-20);return {key:r.key,text:label,tone,depth:true,x,y,angle:0,fontSize:font,segments:[],ticks:[],textBox:{l:x-w/2,r:x+w/2,t:y-11,b:y+11}};}
  if(dx<0||(Math.abs(dx)<.01&&dy<0)){[a,b]=[b,a];[anchors[0],anchors[1]]=[anchors[1],anchors[0]];dx=-dx;dy=-dy;}
  const u={x:dx/length,y:dy/length},n={x:-u.y,y:u.x},preferred=({top:[0,-1],bottom:[0,1],left:[-1,0],right:[1,0]})[r.placement]||[0,1];
  if(n.x*preferred[0]+n.y*preferred[1]<0){n.x=-n.x;n.y=-n.y;}
  const lane=lanes[r.placement]||0;lanes[r.placement]=lane+1;
  // A complete ruler moves parallel to itself; its true endpoints remain linked
  // by short extension lines. It never becomes a detached floating badge.
  let offset=Math.max(0,...part.map(p=>(p.x-mid.x)*n.x+(p.y-mid.y)*n.y+17))+lane*16;
  const textWidth=Math.min(width-24,glyphs(text)*font+10),angle=Math.atan2(u.y,u.x)*180/Math.PI;
  let placed;
  for(let attempt=0;attempt<4;attempt++){
   const shift=offset+attempt*20;
   let p={x:a.x+n.x*shift,y:a.y+n.y*shift},q={x:b.x+n.x*shift,y:b.y+n.y*shift};
   const tx=bound((p.x+q.x)/2+n.x*12,textWidth/2+7,width-textWidth/2-7),ty=bound((p.y+q.y)/2+n.y*12,16,height-16);
   const mx=(p.x+q.x)/2+n.x*12,my=(p.y+q.y)/2+n.y*12;
   p={x:p.x+tx-mx,y:p.y+ty-my};q={x:q.x+tx-mx,y:q.y+ty-my};p=clip(p);q=clip(q);
   const theta=angle*Math.PI/180,hw=Math.abs(Math.cos(theta))*textWidth/2+Math.abs(Math.sin(theta))*9,hh=Math.abs(Math.sin(theta))*textWidth/2+Math.abs(Math.cos(theta))*9;
   const x=bound((p.x+q.x)/2+n.x*12,hw+5,width-hw-5),y=bound((p.y+q.y)/2+n.y*12,hh+5,height-hh-5),box={l:x-hw,r:x+hw,t:y-hh,b:y+hh};
   placed={p,q,x,y,box};if(!occupied.some(o=>intersects(o,box)))break;
  }
  occupied.push(placed.box);
  const main=segment(placed.p,placed.q,tone),tickAngle=main.angle+90;
  return {key:r.key,text,tone,depth:false,x:placed.x,y:placed.y,angle:main.angle,fontSize:font,textBox:placed.box,segments:[main,...[placed.p,placed.q].map((p,i)=>segment(clip(anchors[i]),p,tone,true)).filter(s=>s.length>3)],ticks:[placed.p,placed.q].map(p=>({...p,angle:tickAngle}))};
 });
}
function loadChevrons(effect,bounds){
 if(!effect)return [];
 const y=bound(bounds?(bounds.top+bounds.bottom)/2:50,30,65),left=bound(bounds?bounds.left-4:6,5,15),right=bound(bounds?bounds.right+4:94,85,95);
 const items=[0,1,2].map(i=>{const q=(effect.flow-i*.2+1)%1;return {id:i,opacity:.15+.85*Math.pow((1+Math.cos(q*Math.PI*2))/2,2),offset:effect.flow*7};});
 return [{side:'left',x:left,y,items},{side:'right',x:right,y,items}];
}
module.exports={layoutLabels,layoutMeasurements,loadChevrons};
