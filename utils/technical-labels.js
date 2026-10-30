// Keep captions outside the projected part envelope. Values remain visible in
// the reserved in-picture parameter band even while the user zooms into a part.
function layoutLabels(labels,bounds,width,height){
 if(!bounds||!width||!height)return labels;
 const pad=7,occupied=[],part={l:bounds.left*width/100-pad,r:bounds.right*width/100+pad,t:bounds.top*height/100-pad,b:bounds.bottom*height/100+pad};
 const hit=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
 const glyphs=t=>Array.from(t).reduce((n,c)=>n+(/[\u2e80-\uffff]/.test(c)?1:.57),0);
 return labels.slice().sort((a,b)=>(b.kind==='force')-(a.kind==='force')).flatMap(p=>{
  const w=Math.min(width-16,Math.ceil(glyphs(p.text)*(p.kind==='force'?29:14)+(p.kind==='force'?24:20))),h=p.kind==='force'?50:32,ax=p.x*width/100,ay=p.y*height/100;
  const candidates=[[ax,ay],[ax,part.t-h/2-4],[ax,part.b+h/2+4],[part.l-w/2-4,ay],[part.r+w/2+4,ay]];
  for(const y of [h/2+5,height-h/2-5])for(const x of [ax,width/2,w/2+5,width-w/2-5])candidates.push([x,y]);
  for(const [cx,cy]of candidates){const x=Math.max(w/2+4,Math.min(width-w/2-4,cx)),y=Math.max(h/2+4,Math.min(height-h/2-4,cy)),r={l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2};
   if(hit(r,part)||occupied.some(q=>hit(r,q)))continue;occupied.push({l:r.l-4,r:r.r+4,t:r.t-4,b:r.b+4});
   const dx=x-ax,dy=y-ay,length=Math.hypot(dx,dy);
   return [{...p,x:Math.round(x/width*1000)/10,y:Math.round(y/height*1000)/10,leader:length>14,anchorX:p.x,anchorY:p.y,leaderLength:Math.round(length),leaderAngle:Math.atan2(dy,dx)*180/Math.PI}];
  }
  return [];
 });
}
module.exports={layoutLabels};
