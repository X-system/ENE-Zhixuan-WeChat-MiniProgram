// A generic two-plate teaching mold. It is not a supplied customer production mold.
// Backing faces seat on the measured CAD platens; the parting faces meet exactly.
const fixedFace=.2753983438014984,movingFace=-.8363683819770813,parting=(fixedFace+movingFace)/2;
function addMold(add,opening,load){
 const silver=[.72,.75,.78],steel=[.56,.61,.65],dark=[.14,.18,.21],hot=[.94,.055,.035],face=[.94,.96,.98].map((v,i)=>v+(hot[i]-v)*load);
 function n(mesh,x,y,z,scale,c=silver,moving=false,tag='mold-plate',rot=[0,0,0]){const p=add(mesh,[x-(moving?opening:0),y,z],scale,c,rot,tag);p.material='steel';p.roughness=.24;p.moldSide=moving?'moving':'fixed';return p;}
 const slab=(a,b,h,w,c,moving,tag)=>n('box',(a+b)/2,1.13,-.005,[b-a,h,w],c,moving,tag);
 slab(fixedFace-.085,fixedFace,.86,.88,silver,false,'mold-fixed-backing');
 slab(parting+.20,fixedFace-.085,.74,.78,steel,false,'mold-fixed-plate');
 n('platen',parting+.10,1.13,-.005,[.20,.31,.33],face,false,'mold-cavity');
 slab(movingFace,movingFace+.085,.86,.88,silver,true,'mold-moving-backing');
 for(const y of [.83,1.43])n('box',movingFace+.185,y,-.005,[.20,.10,.74],steel,true,'mold-spacer');
 n('box',movingFace+.19,1.13,-.005,[.036,.38,.49],[.82,.85,.87],true,'mold-ejector-plate');
 slab(movingFace+.285,parting-.05,.74,.78,steel,true,'mold-moving-plate');
 slab(parting-.05,parting,.60,.64,face,true,'mold-core-plate');
 n('cylinder',parting+.028,1.13,-.005,[.056,.066,.066],[.86,.88,.90],true,'mold-core');
 n('ring',fixedFace+.004,1.13,-.005,[.012,.09,.09],dark,false,'mold-sprue-seat');
 for(const y of [.88,1.38])for(const z of [-.265,.255]){
  n('cylinder',parting+.055,y,z,[.20,.024,.024],[.84,.87,.9],true,'mold-guide-pin');
  n('ring',parting+.103,y,z,[.202,.034,.034],[.66,.59,.34],false,'mold-guide-bush');
 }
 for(const moving of [false,true])for(const y of [.78,1.48])for(const z of [-.36,.35]){
  const x=moving?movingFace+.075:fixedFace-.075;
  n('cylinder',x,y,z,[.022,.019,.019],dark,moving,'mold-bolt');
  n('cylinder',x+(moving?.013:-.013),y,z,[.006,.008,.008],[.04,.05,.06],moving,'mold-bolt-socket');
 }
 for(const moving of [false,true])for(const y of [1.01,1.25]){
  const x=moving?parting-.12:parting+.26;
  n('cylinder',x,y,.405,[.065,.022,.022],[.60,.57,.40],moving,'mold-cooling-fitting',[0,-Math.PI/2,0]);
  n('ring',x,y,.441,[.018,.024,.024],dark,moving,'mold-cooling-port',[0,-Math.PI/2,0]);
 }
 return {fixedFace,movingFace: movingFace-opening,partingFixed:parting,partingMoving:parting-opening};
}
module.exports={addMold,fixedFace,movingFace,parting};
