// Native screen pixels plus a bounded supersampled edge resolve. No CSS upscaling.
function drawingSize(width,height,dpr=1,maxSide=4096){
 const ratio=Math.min(4,Math.max(1,Number(dpr)||1)),scale=Math.min(ratio,maxSide/width,maxSide/height,Math.sqrt(4000000/(width*height)));
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale)),ratio:scale};
}
function createAntialias(gl){
 let target=null,texture=null,depth=null,program=null,buffer=null,shaders=[],w=0,h=0,outW=0,outH=0;
 const maxSide=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE)||4096,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||4096);
 const vertex='attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
 const fragment=`precision highp float;uniform sampler2D image;uniform vec2 stepPx;varying vec2 uv;
 float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){vec3 c=texture2D(image,uv).rgb,nw=texture2D(image,uv+vec2(-1.,1.)*stepPx).rgb,ne=texture2D(image,uv+stepPx).rgb,sw=texture2D(image,uv-stepPx).rgb,se=texture2D(image,uv+vec2(1.,-1.)*stepPx).rgb;
 float l=lum(c),a=lum(nw),b=lum(ne),d=lum(sw),e=lum(se),lo=min(l,min(min(a,b),min(d,e))),hi=max(l,max(max(a,b),max(d,e)));
 if(hi-lo<max(.018,hi*.09)){gl_FragColor=vec4(c,1.);return;}
 vec2 direction=vec2(-((a+b)-(d+e)),(a+d)-(b+e));float reduce=max((a+b+d+e)*.03125,.0078125);direction=clamp(direction/(min(abs(direction.x),abs(direction.y))+reduce),vec2(-6.),vec2(6.))*stepPx;
 vec3 inner=.5*(texture2D(image,uv+direction*(-1./6.)).rgb+texture2D(image,uv+direction*(1./6.)).rgb);
 vec3 outer=inner*.5+.25*(texture2D(image,uv-direction*.5).rgb+texture2D(image,uv+direction*.5).rgb);float v=lum(outer);gl_FragColor=vec4(v<lo||v>hi?inner:outer,1.);}`;
 function releaseTarget(){if(target)gl.deleteFramebuffer(target);if(texture)gl.deleteTexture(texture);if(depth)gl.deleteRenderbuffer(depth);target=texture=depth=null;}
 function dispose(){releaseTarget();if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);for(const s of shaders)gl.deleteShader(s);buffer=program=null;shaders=[];}
 try{
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('AA shader');}shaders.push(s);return s;}
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('AA link');
  buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 }catch(_){dispose();return null;}
 const p=gl.getAttribLocation(program,'p'),image=gl.getUniformLocation(program,'image'),stepPx=gl.getUniformLocation(program,'stepPx');
 return {
  resize(width,height){releaseTarget();outW=width;outH=height;const s=Math.max(1,Math.min(1.35,maxSide/width,maxSide/height,Math.sqrt(3000000/(width*height))));w=Math.round(width*s);h=Math.round(height*s);
   try{texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const [key,value]of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,key,value);
    depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);target=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('AA target');
   }catch(_){releaseTarget();}gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  },
  begin(){gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,target?w:outW,target?h:outH);},
  end(){if(!target)return;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,outW,outH);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(image,0);gl.uniform2f(stepPx,1/w,1/h);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,6);},
  stats(){return {edgeResolve:!!target,renderWidth:target?w:outW,renderHeight:target?h:outH};},dispose
 };
}
module.exports={drawingSize,createAntialias};
