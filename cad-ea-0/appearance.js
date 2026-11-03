// R77: presentation finish measured against the supplied EA renders.
// CAD002 and its complete packet are retained. Z0170T is an overlaid alternative
// assembly, not a second mechanism to display inside the MA0160-based cabinet.
const at=(x,y,z)=>[-(z-2.41271966991411)*2,(y+.08)*2-1.2,(x-.0675)*2];
const hidden=id=>(id>=520&&id<=789)||[122,127,139,1128,1129].includes(id);
const roles=[
 {name:'injection-panel',ids:[1100,1101],style:{color:[.954,.958,.965],material:'paint',roughness:.32,cleanOuterPanel:true}},
 {name:'cabinet-white',ids:[130,131,132],style:{color:[.954,.958,.965],material:'paint',roughness:.32,cleanOuterPanel:true}},
 {name:'cabinet-gray',ids:[133],style:{color:[.455,.47,.485],material:'paint',roughness:.36,cleanOuterPanel:true}},
 {name:'chute',ids:[165],style:{color:[.83,.85,.87],material:'steel',roughness:.14}},
 {name:'guard',ids:[796,807],style:{color:[.105,.115,.12],material:'paint',roughness:.25}},
 {name:'glass',ids:[797,804],style:{color:[.48,.51,.52],material:'paint',roughness:.12,opacity:.18,surface:1}},
 {name:'chrome',ids:[799,806,1104,1105],style:{color:[.79,.81,.82],material:'steel',roughness:.16}},
 {name:'hopper',ids:[1070,1072],style:{color:[.87,.88,.89],material:'paint',roughness:.55}},
 {name:'level',ids:[1073],style:{color:[.08,.095,.10],material:'paint',roughness:.16,opacity:.9}},
 {name:'nozzle-guard',ids:[902],style:{color:[.48,.50,.52],material:'paint',roughness:.32}},
 {name:'nozzle-handle',ids:[903],style:{color:[.28,.30,.31],material:'steel',roughness:.25}},
 {name:'front-cylinder',ids:[848,849,850,1097,1098,1099],style:{color:[.27,.29,.30],material:'steel',roughness:.3}},
 {name:'barrel-cover',ids:[1115,1116],style:{color:[0,.718,.704],material:'paint',roughness:.28}}
];
function groups(header,input=[{key:'all',ids:header.primitives.map(p=>p.id)}]){
 const output=[];
 for(const group of input){const ids=(group.ids||header.primitives.map(p=>p.id)).filter(id=>!hidden(id)),used=new Set();
  for(const r of roles){const selected=ids.filter(id=>r.ids.includes(id));if(selected.length){selected.forEach(id=>used.add(id));output.push({...group,key:group.key+'-'+r.name,tag:group.key,ids:selected,finish:r.style})}}
  output.push({...group,key:group.key+'-body',tag:group.key,ids:ids.filter(id=>!used.has(id)),finish:{calibrated:true}});
 }return output;
}
function finishMaterial(n){
 if(n.finish&&n.finish.calibrated){
  if(n.mesh.endsWith('-teal')){n.color=[0,.718,.704];n.material='paint';n.roughness=.28}
  if(n.mesh.endsWith('-gray')){n.color=[.455,.47,.485];n.material='paint';n.roughness=.36}
  if(n.mesh.endsWith('-white')){n.color=[.954,.958,.965];n.material='paint';n.roughness=.32}
 }
 if(n.finish){const {calibrated,...style}=n.finish;Object.assign(n,style);delete n.finish}
}
function finishMesh(n,vertices){
 // These exterior panels inherited occlusion from a superimposed alternative assembly.
 // Remove that baked shadow only on the flat exterior, keeping the CAD and its normals.
 if(!n.cleanOuterPanel)return;
 for(let j=0;j<vertices.length;j+=18){
  const ax=vertices[j+6]-vertices[j],ay=vertices[j+7]-vertices[j+1],az=vertices[j+8]-vertices[j+2],bx=vertices[j+12]-vertices[j],by=vertices[j+13]-vertices[j+1],bz=vertices[j+14]-vertices[j+2];
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  if(Math.abs(nz)<Math.hypot(nx,ny,nz)*.9)continue;
  for(let i=j;i<j+18;i+=6){const l=Math.hypot(vertices[i+3],vertices[i+4],vertices[i+5]);if(l>.01)for(let k=3;k<6;k++)vertices[i+k]/=l;}
 }
}
function additions(){
 const injectionOffset=require('./assembly').injectionOffset;
 const nodes=[],meshes={},add=(mesh,pos,scale,color,rot=[0,0,0],more={})=>{const n={mesh,pos,scale,color,rot,material:'paint',roughness:.3,effect:true,cosmetic:true,tag:'photo-finish',...more};nodes.push(n);return n},box=(x,y,z,l,h,w,c,more)=>add('box',at(x,y,z),[l*2,h*2,w*2],c,[0,0,0],more);
 const decal=(p,w,h,uv,rot=[0,0,0],texture='finish')=>add('panel',at(...p),[w*2,h*2,1],[1,1,1],rot,{texture,uv,decal:true,unlit:1});
 // Rectangular alpha decals preserve the full supplied ENE artwork and aspect.
 for(const [x,angle]of [[.7074,0],[-.576,Math.PI]])decal([x,1.463,4.66],.465,.465*1396/4493,[0,0,1,1],[0,angle,0],'logo');
 decal([.05,1.244,4.972],.60,.104,[0,.5,1,.22],[0,-Math.PI/2,0]);
 const modelName=decal([.3395,1.238,.48],.415,.065,[.5,.79,.5,.21]);modelName.pos[0]+=injectionOffset;modelName.carriageTravel=true;
 // Actual CAD gauge bodies are retained; these are their dial faces and lenses.
 for(const z of [1.10,.99]){const n=decal([.339,1.235,z],.071,.071,[0,0,.5,.5]);n.pos[0]+=injectionOffset;n.carriageTravel=true;}
 // Recessed lower cover visible in the supplied front and three-quarter views.
 for(const [x,angle]of [[.537,0],[-.417,Math.PI]]){
  box(x,.271,3.60,1.002,.453,.002,[.61,.63,.65]);
  for(const z of [3.105,4.095])box(x+.002*Math.cos(angle),.271,z,.012,.453,.004,[.53,.55,.57],{material:'steel',roughness:.27});
 }
 // Cabinet-mounted isolator and two industrial power sockets, from EA right render.
 const isolator=[4.32845,-.145,.988];
 add('box',isolator,[.24,.24,.012],[1,.80,.015],[0,0,0],{tag:'isolator-face'});
 add('cylinder',[isolator[0],isolator[1],1.024],[.06,.081,.081],[.89,.02,.012],[0,-Math.PI/2,0],{tag:'isolator-disc'});
 add('box',[isolator[0],isolator[1],1.059],[.196,.037,.027],[.72,.015,.01],[0,0,0],{tag:'isolator-handle'});
 for(const dx of [-.101,.101])for(const dy of [-.101,.101])add('cylinder',[isolator[0]+dx,isolator[1]+dy,.997],[.005,.008,.008],[.24,.25,.26],[0,-Math.PI/2,0],{material:'steel'});
 for(const x of [.40,.51]){
  box(x,.35,-.010,.097,.106,.018,[.15,.16,.17]);
  add('cylinder',at(x,.35,-.028),[.045,.046,.046],[.78,.018,.015],[0,0,0]);
  add('ring',at(x,.35,-.052),[.008,.037,.037],[.95,.035,.025],[0,0,0]);
 }
 // Signal tower is fitted on the same cabinet position as the reference.
 const x=4.65,z=.45;for(const [y,length,r,color]of [[1.69,.09,.022,[.73,.75,.78]],[1.744,.018,.029,[.89,.90,.91]],[1.768,.030,.029,[.04,.72,.18]],[1.786,.006,.029,[.89,.90,.91]],[1.804,.030,.029,[1,.64,.015]],[1.822,.006,.029,[.89,.90,.91]],[1.840,.030,.029,[.88,.025,.015]],[1.858,.006,.029,[.89,.90,.91]]])add('cylinder',at(z,y,x),[length*2,r*2,r*2],color,[0,0,Math.PI/2],{material:y>1.7?'paint':'steel',roughness:.2,emission:y>1.7?.035:0});
 const warning=require('./decal-uv').warning;
 const warningPair=(p,w,h,angle=0)=>{for(const sign of [-1,1]){const q=p.slice();q[2]+=sign*w*.32;const n=decal(q,h*99/123,h,[0,0,1,1],[0,angle,0],'details');n.detailWarp=2;n.uvTop=warning.top;n.uvBottom=warning.bottom;n.tag='rectified-warning';}};
 for(const z of [1.82,1.04])warningPair([.563,.59,z],.18,.07);
 for(const [x,z,angle]of [[.665,3.34,0],[.665,2.32,0],[-.53,3.34,Math.PI],[-.53,2.32,Math.PI]])warningPair([x,1.519,z],.15,.047,angle);
 // Fine raised chequer plate, batched into one mesh rather than many draw calls.
 const tread=[];function tri(a,b,c){for(const p of [a,b,c])tread.push(...p,0,1,0)}
 for(let row=0;row<78;row++)for(let col=0;col<9;col++){
  const z=.02+row*.025,x=.307+col*.029;if(x>.556)continue;const angle=(row%2?1:-1)*Math.PI/4,cy=.6545,points=[];
  for(const [u,v]of [[-.010,-.002],[.010,-.002],[.012,0],[.010,.002],[-.010,.002],[-.012,0]])points.push(at(x+u*Math.sin(angle)+v*Math.cos(angle),cy,z+u*Math.cos(angle)-v*Math.sin(angle)));
  for(let i=1;i<points.length-1;i++)tri(points[0],points[i],points[i+1]);
 }
 meshes['photo-tread']=new Float32Array(tread);add('photo-tread',[0,0,0],[1,1,1],[.79,.81,.83],[0,0,0],{material:'steel',roughness:.21});
 // Contact shadow follows the machine; the photographic room stays stationary.
 add('panel',[0,-1.205,0],[11.2,2.65,1],[0,0,0],[-Math.PI/2,0,0],{fx:'shadow',opacity:.18,unlit:1});
 return {nodes,meshes};
}
function shader(shaders){
 let frag=shaders.frag.replace('uniform float uFx;','uniform float uFx;uniform float uSurface;uniform sampler2D uEnv;uniform float uHasEnv;');
 const start=frag.indexOf('vec3 lit='),end=frag.indexOf('vec3 shaded=',start);
 frag=frag.slice(0,start)+`float saturation=max(srgb.r,max(srgb.g,srgb.b))-min(srgb.r,min(srgb.g,srgb.b));
 float env=.13+.68*smoothstep(-.22,.65,R.y);float envStrip=pow(max(0.,dot(R,normalize(vec3(.35,.8,1.)))),12.);
 vec2 envUV=vec2(atan(R.z,R.x)/6.2831853+.5,asin(clamp(R.y,-1.,1.))/3.14159265+.5);
 vec3 environment=uHasEnv>.5?pow(texture2D(uEnv,envUV,uRough*4.).rgb,vec3(2.2)):vec3(env);
 vec3 lit=base*(.49+.43*key+.12*fill+.055*top)*(1.-.28*uMetal)+base*uMetal*(.06+environment*.78)+vec3((spec*(.025+.42*uMetal)+softbox*(.015+.17*uMetal)+strip*.09*uMetal+envStrip*.13*uMetal)*max(.09,1.-saturation*2.));
 lit+=vec3(fresnel*(.008+.06*uMetal));lit*=mix(.20,1.,vAO);
 if(uSurface>.5){lit=mix(lit,environment,.30+fresnel*.6);}
 `+frag.slice(end);
 return {...shaders,frag};
}
module.exports={groups,finishMaterial,finishMesh,additions,shader,hidden};
