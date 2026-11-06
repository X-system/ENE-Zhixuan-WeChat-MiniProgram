const assert=require('node:assert/strict'),{layoutMeasurements}=require('../../../utils/technical-labels');
const overlaps=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
let cases=0;const started=Date.now();
for(const width of [288,361,700])for(const pitch of [-1.4,-1,-.6,-.2,0,.2,.6,1,1.4])for(let turn=0;turn<72;turn++){
 const yaw=turn*Math.PI/36,height=width===700?420:276,lo=[-5.12,-1.2,-1.29],hi=[5.26,3.05,1.29],span=Math.max(15,7.2*width/height),project=p=>{const x=p[0]*Math.cos(yaw)-p[2]*Math.sin(yaw),z=p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw),y=(p[1]-.75)*Math.cos(pitch)-z*Math.sin(pitch);return {x:50+x/span*100,y:50-y/span*width/height*100};},outline=[];
 for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])outline.push(project([x,y,z]));
 const rulers=[['L',0,'长 4.9 m','blue'],['W',2,'宽 1.3 m','cyan'],['H',1,'高 1.8 m','warm']].map(([key,k,text,tone])=>{const axes=[0,1,2].filter(i=>i!==k),alternatives=[];for(const u of [0,1])for(const v of [0,1]){const a=lo.slice(),b=lo.slice();for(const [i,s]of [[axes[0],u],[axes[1],v]])a[i]=b[i]=s?hi[i]:lo[i];b[k]=hi[k];const pa=project(a),pb=project(b);alternatives.push({a:pa,b:pb,anchors:[pa,pb],groundEdge:k===1||a[1]===lo[1],foreshortening:Math.hypot((pa.x-pb.x)*width/100,(pa.y-pb.y)*height/100)/((hi[k]-lo[k])*width/span)});}return {key,text,tone,machineSize:true,footprint:true,alternatives,...alternatives[0]};});
 const out=layoutMeasurements(rulers,{outline},width,height);assert.deepEqual(out.map(x=>x.key),['L','W','H']);for(const a of out){assert.ok(a.angle>=-90&&a.angle<=90,'dimensions remain upright on their own axis');assert.equal(a.fontSize,13);assert.ok(a.textBox.l>=0&&a.textBox.r<=width&&a.textBox.t>=0&&a.textBox.b<=height);for(const b of out.filter(b=>b!==a))assert.ok(!overlaps(a.textBox,b.textBox),'labels overlap '+JSON.stringify({width,pitch,turn,a,b}));}
 const end=s=>[{x:s.x,y:s.y},{x:s.x+Math.cos(s.angle*Math.PI/180)*s.length,y:s.y+Math.sin(s.angle*Math.PI/180)*s.length}],cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++)if(out[i].segments.length&&out[j].segments.length){const [a,b]=end(out[i].segments[0]),[c,d]=end(out[j].segments[0]);assert.ok(!(cross(a,b,c)*cross(a,b,d)<-1&&cross(c,d,a)*cross(c,d,b)<-1),'main rulers cross '+JSON.stringify({width,pitch,turn}));}
 cases++;
}
console.log('PASS',cases,'simultaneous L/W/H projections including exact end views; upright 13px footprint labels/no overlap/no clipping;',Date.now()-started,'ms');
