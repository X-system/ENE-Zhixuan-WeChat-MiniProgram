// Rectify the photographed artwork in texture coordinates; original pixels stay intact.
const pixel=(x,y)=>[x/1024,1-y/1024];
const warning={top:[...pixel(529,350),...pixel(624,332)],bottom:[...pixel(522,473),...pixel(621,455)]};
const glsl=`uniform float uDetailWarp;uniform vec4 uUVTop;uniform vec4 uUVBottom;
vec2 detailUV(vec2 uv){
 if(uDetailWarp>1.5){vec2 q=clamp(vLocal+vec2(.5),0.,1.);return mix(mix(uUVBottom.xy,uUVBottom.zw,q.x),mix(uUVTop.xy,uUVTop.zw,q.x),q.y);}
 if(uDetailWarp<.5)return uv;
 vec2 p=vec2(uv.x,1.-uv.y)*1024.;float y=clamp(p.y,0.,704.);vec2 a,b,c,d;
 if(y<46.){float t=y/46.;a=mix(vec2(4.,25.),vec2(4.,68.),t);b=mix(vec2(42.,20.),vec2(43.,65.),t);c=mix(vec2(308.,-3.),vec2(308.,40.),t);d=mix(vec2(350.,0.),vec2(350.,38.),t);}
 else if(y<296.){float t=(y-46.)/250.;a=mix(vec2(4.,68.),vec2(4.,303.),t);b=mix(vec2(43.,65.),vec2(41.,301.),t);c=mix(vec2(308.,40.),vec2(304.,286.),t);d=mix(vec2(350.,38.),vec2(350.,284.),t);}
 else if(y<334.){float t=(y-296.)/38.;a=mix(vec2(4.,303.),vec2(10.,334.),t);b=mix(vec2(41.,301.),vec2(42.,334.),t);c=mix(vec2(304.,286.),vec2(307.,330.),t);d=mix(vec2(350.,284.),vec2(350.,330.),t);}
 else {float t=(y-334.)/370.;a=mix(vec2(10.,334.),vec2(1.,703.),t);b=mix(vec2(42.,334.),vec2(42.,703.),t);c=mix(vec2(307.,330.),vec2(308.,701.),t);d=mix(vec2(350.,330.),vec2(350.,701.),t);}
 vec2 s=p.x<42.?mix(a,b,clamp(p.x/42.,0.,1.)):p.x<308.?mix(b,c,(p.x-42.)/266.):mix(c,d,clamp((p.x-308.)/44.,0.,1.));return vec2(s.x,1024.-s.y)/1024.;
}`;
function shader(s){return {...s,frag:s.frag.replace('void main(){vec4 tex=',glsl+'void main(){vec4 tex=').replace('texture2D(uTex,vUV)','texture2D(uTex,detailUV(vUV))')}}
module.exports={warning,shader};
