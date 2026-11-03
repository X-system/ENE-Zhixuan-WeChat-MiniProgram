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
 if(measurements.some(r=>r.machineSize))return layoutMachineDimensions(measurements,bounds,width,height);
 if(!width||!height)return [];
 const occupied=[],pad=7,clip=p=>({x:bound(p.x,pad,width-pad),y:bound(p.y,pad,height-pad)}),px=p=>({x:p.x*width/100,y:p.y*height/100});
 return measurements.filter(r=>r.active!==false&&finite(r.a)&&finite(r.b)).map(r=>{
  let a=px(r.a),b=px(r.b);const anchors=(r.anchors||[r.a,r.b]).map(px),tone=r.tone||'blue',font=13,text=r.text||r.key;
  let dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  if(r.foreshortening<.10||length<1){const label=text+' · 端视',w=Math.min(width-24,glyphs(label)*font+12),x=bound(mid.x,w/2+8,width-w/2-8),y=bound(mid.y,20,height-20);return {key:r.key,text:label,tone,depth:true,x,y,angle:0,fontSize:font,segments:[],ticks:[],textBox:{l:x-w/2,r:x+w/2,t:y-11,b:y+11}};}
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
function loadChevrons(effect,bounds){
 if(!effect)return [];
 const y=bound(bounds?(bounds.top+bounds.bottom)/2:50,30,65),left=bound(bounds?bounds.left-4:6,5,15),right=bound(bounds?bounds.right+4:94,85,95);
 const items=[0,1,2].map(i=>{const q=(effect.flow-i*.2+1)%1;return {id:i,opacity:.15+.85*Math.pow((1+Math.cos(q*Math.PI*2))/2,2),offset:effect.flow*7};});
 return [{side:'left',x:left,y,items},{side:'right',x:right,y,items}];
}
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function convex(points){const a=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y),side=ps=>{const out=[];for(const p of ps){while(out.length>1&&cross(out[out.length-2],out[out.length-1],p)<=0)out.pop();out.push(p);}return out.slice(0,-1)};return side(a).concat(side(a.slice().reverse()));}
const ends=s=>[{x:s.x,y:s.y},{x:s.x+Math.cos(s.angle*Math.PI/180)*s.length,y:s.y+Math.sin(s.angle*Math.PI/180)*s.length}];
function crosses(s,t){const [a,b]=ends(s),[c,d]=ends(t);return cross(a,b,c)*cross(a,b,d)<-1&&cross(c,d,a)*cross(c,d,b)<-1;}
function hits(s,r){const [a,b]=ends(s);if([a,b].some(p=>p.x>r.l&&p.x<r.r&&p.y>r.t&&p.y<r.b))return true;return [[r.l,r.t,r.r,r.t],[r.r,r.t,r.r,r.b],[r.r,r.b,r.l,r.b],[r.l,r.b,r.l,r.t]].some(([x,y,u,v])=>crosses(s,segment({x,y},{x:u,y:v},'')));}
let machineDimensionMemo;
function layoutMachineDimensions(input,bounds,width,height){
 if(!width||!height)return [];
 const signature=JSON.stringify([width,height,input.map(r=>[r.text,r.alternatives||r]),bounds&&bounds.outline]);if(machineDimensionMemo&&machineDimensionMemo.signature===signature)return machineDimensionMemo.result;
 const px=p=>({x:p.x*width/100,y:p.y*height/100}),poly=convex((bounds&&bounds.outline||[]).filter(finite).map(px)),center=poly.length?poly.reduce((a,p)=>({x:a.x+p.x/poly.length,y:a.y+p.y/poly.length}),{x:0,y:0}):{x:width/2,y:height/2},inside=p=>poly.length>2&&poly.every((q,i)=>cross(q,poly[(i+1)%poly.length],p)>=-.01);
 const choices=input.filter(r=>r.machineSize).map(r=>{const items=[];for(const a of r.alternatives||[r]){const p=px(a.a),q=px(a.b),dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy),mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2},font=13,text=r.text||r.key,tone=r.tone||'blue';
   if(a.foreshortening<.11||length<15){const label=text+' · 端视',w=glyphs(label)*font+20,dx=mid.x-center.x,dy=mid.y-center.y,l=Math.hypot(dx,dy)||1;for(const shift of [22,38]){const x=bound(mid.x+dx/l*shift,w/2+7,width-w/2-7),y=bound(mid.y+dy/l*shift,18,height-18);items.push({key:r.key,text:label,tone,depth:true,x,y,angle:0,fontSize:font,segments:[],ticks:[],textBox:{l:x-w/2,r:x+w/2,t:y-10,b:y+10},cost:shift});}continue;}
   let nx=-dy/length,ny=dx/length;if(nx*(mid.x-center.x)+ny*(mid.y-center.y)<0){nx=-nx;ny=-ny;}
   const support=poly.length?Math.max(...poly.map(p=>p.x*nx+p.y*ny)):mid.x*nx+mid.y*ny;
   for(const gap of [16,32]){const offset=Math.max(gap,support-mid.x*nx-mid.y*ny+gap),u={x:p.x+nx*offset,y:p.y+ny*offset},v={x:q.x+nx*offset,y:q.y+ny*offset},line=segment(u,v,tone),w=glyphs(text)*font+8,h=20,nearHorizontal=Math.abs(dy)<Math.abs(dx)*.45;
    for(const fraction of [.5,.3,.7]){const away=nearHorizontal?0:Math.abs(nx)*w/2+Math.abs(ny)*h/2+7,x=u.x+(v.x-u.x)*fraction+nx*away,y=u.y+(v.y-u.y)*fraction+ny*away,box={l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2},outside=Math.max(0,7-box.l,box.r-width+7,7-box.t,box.b-height+7,...[u,v].flatMap(p=>[7-p.x,p.x-width+7,7-p.y,p.y-height+7]));
     const item={key:r.key,text,tone,depth:false,x,y,angle:0,fontSize:font,textBox:box,segments:[line,segment(p,u,tone,true),segment(q,v,tone,true)],ticks:[u,v].map(p=>({...p,angle:line.angle+90})),cost:offset+Math.abs(.5-fraction)*10+outside*10000};if(inside({x,y}))item.cost+=100000;items.push(item);
    }
   }
  }return items.sort((a,b)=>a.cost-b.cost).slice(0,8);});
 const collision=(a,b)=>{let score=0;if(intersects(a.textBox,b.textBox))score+=1000000;for(const s of a.segments){if(hits(s,b.textBox))score+=100000;for(const t of b.segments)if(crosses(s,t))score+=s.extension||t.extension?1000:100000;}for(const s of b.segments)if(hits(s,a.textBox))score+=100000;return score;};
 const pairs={};for(let i=0;i<choices.length;i++)for(let j=0;j<i;j++)pairs[i+'-'+j]=choices[i].map(a=>choices[j].map(b=>collision(a,b)));
 let best=null;const visit=(i,picked,indices,score)=>{if(best&&score>=best.score)return;if(i===choices.length){best={items:picked,score};return;}for(let k=0;k<choices[i].length;k++){const a=choices[i][k];let cost=a.cost;for(let j=0;j<i;j++)cost+=pairs[i+'-'+j][k][indices[j]];visit(i+1,picked.concat(a),indices.concat(k),score+cost);}};visit(0,[],[],0);
 if(!best)return [];
 // A heavily zoomed/panned crop cannot truthfully fit full-length rulers.
 // Keep all three readable values, explicitly flagging the partial view.
 if(best.items.some(m=>m.textBox.l<4||m.textBox.r>width-4||m.textBox.t<4||m.textBox.b>height-4))return input.filter(r=>r.machineSize).map((r,i)=>{const text=r.text+' · 局部视图',w=Math.min(width-20,glyphs(text)*13+12),x=width/2,y=18+i*25;return {key:r.key,text,tone:r.tone,depth:true,x,y,angle:0,fontSize:13,textBox:{l:x-w/2,r:x+w/2,t:y-10,b:y+10},segments:[],ticks:[]};});
 const result=best.items.map(({cost,...m})=>m);machineDimensionMemo={signature,result};return result;
}
module.exports={layoutLabels,layoutMeasurements,loadChevrons};
