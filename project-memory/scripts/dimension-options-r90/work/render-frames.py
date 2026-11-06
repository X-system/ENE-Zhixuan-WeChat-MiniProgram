import ctypes as C
import json,base64,io,os,sys
from pathlib import Path
from functools import cache
from PIL import Image
os.environ['EGL_PLATFORM']='surfaceless'
os.environ['LIBGL_ALWAYS_SOFTWARE']='1'
E=C.CDLL('libEGL.so.1')
I,U,P,F=C.c_int,C.c_uint,C.c_void_p,C.c_float
def api(name,ret,args):
 f=getattr(E,name);f.restype=ret;f.argtypes=args;return f
d=api('eglGetDisplay',P,[P])(None)
assert api('eglInitialize',U,[P,P,P])(d,None,None)
assert api('eglBindAPI',U,[U])(0x30A0)
cfg=P();num=I()
attrs=(I*15)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038)
assert api('eglChooseConfig',U,[P,P,P,I,P])(d,attrs,C.byref(cfg),1,C.byref(num)) and num.value
ctx=api('eglCreateContext',P,[P,P,P,P])(d,cfg,None,(I*3)(0x3098,2,0x3038))
get=api('eglGetProcAddress',P,[C.c_char_p])
@cache
def gl(name,ret,*args):
 fn=get(('gl'+name).encode());assert fn,name
 return C.CFUNCTYPE(ret,*args)(fn)
def compile_shader(typ,source):
 s=gl('CreateShader',U,U)(int(typ));p=C.c_char_p(source.encode())
 gl('ShaderSource',None,U,I,P,P)(s,1,C.byref(p),None);gl('CompileShader',None,U)(s)
 ok=I();gl('GetShaderiv',None,U,U,P)(s,0x8B81,C.byref(ok))
 if not ok.value:
  log=C.create_string_buffer(8192);gl('GetShaderInfoLog',None,U,I,P,P)(s,8192,None,log);raise RuntimeError(log.value)
 return s
for file in map(Path,sys.argv[1:]):
 frame=json.loads(file.read_text());w,h=frame['width'],frame['height'];prefix=file.stem.split('-')[0]
 surf=api('eglCreatePbufferSurface',P,[P,P,P])(d,cfg,(I*5)(0x3057,w,0x3056,h,0x3038))
 assert api('eglMakeCurrent',U,[P,P,P,P])(d,surf,surf,ctx)
 program=gl('CreateProgram',U)()
 for t,s in frame['shaders'].items():gl('AttachShader',None,U,U)(program,compile_shader(t,s))
 gl('LinkProgram',None,U)(program);ok=I();gl('GetProgramiv',None,U,U,P)(program,0x8B82,C.byref(ok));assert ok.value
 gl('UseProgram',None,U)(program)
 loc,buf,tex={},{},{}
 bindbuf=gl('BindBuffer',None,U,U);bindtex=gl('BindTexture',None,U,U)
 for k,uri in frame['textures'].items():
  g=U();gl('GenTextures',None,I,P)(1,C.byref(g));tex[int(k)]=g.value;bindtex(3553,g)
  img=Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))).convert('RGBA').transpose(Image.Transpose.FLIP_TOP_BOTTOM) if uri else Image.new('RGBA',(1,1),'white')
  gl('TexImage2D',None,U,I,I,I,I,I,U,U,P)(3553,0,6408,img.width,img.height,0,6408,5121,img.tobytes())
  for p,x in [(10241,9729),(10240,9729),(10242,33071),(10243,33071)]:gl('TexParameteri',None,U,U,I)(3553,p,x)
  if uri and img.width&(img.width-1)==0 and img.height&(img.height-1)==0:
   gl('GenerateMipmap',None,U)(3553);gl('TexParameteri',None,U,U,I)(3553,10241,9987)
 enable,disable=gl('Enable',None,U),gl('Disable',None,U)
 gl('Viewport',None,I,I,I,I)(0,0,w,h);gl('DepthMask',None,C.c_ubyte)(1);gl('ClearDepthf',None,F)(1)
 gl('ClearColor',None,F,F,F,F)(*frame['bg']);gl('Clear',None,U)(0x4100)
 gl('DepthFunc',None,U)(515);gl('BlendFuncSeparate',None,U,U,U,U)(770,771,1,771)
 attrs=[gl('GetAttribLocation',I,U,C.c_char_p)(program,k) for k in [b'aP',b'aN']]
 for call in frame['calls']:
  key=call['buffer']
  if key not in buf:
   g=U();gl('GenBuffers',None,I,P)(1,C.byref(g));buf[key]=g.value;bindbuf(34962,g)
   b=(file.parent/(prefix+'-'+str(key)+'.bin')).read_bytes()
   gl('BufferData',None,U,C.c_ssize_t,P,U)(34962,len(b),b,35044)
  bindbuf(34962,buf[key])
  for k,offset in zip(attrs,(0,12)):
   if k<0:continue
   gl('EnableVertexAttribArray',None,U)(k);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(k,3,5126,0,24,offset)
  for slot,t in call['bindings'].items():gl('ActiveTexture',None,U)(33984+int(slot));bindtex(3553,tex[t])
  for name,value in call['uniforms'].items():
   if name not in loc:loc[name]=gl('GetUniformLocation',I,U,C.c_char_p)(program,name.encode())
   k=loc[name]
   if k<0:continue
   if isinstance(value,list):
    a=(F*len(value))(*value)
    if len(value)==16:gl('UniformMatrix4fv',None,I,I,C.c_ubyte,P)(k,1,0,a)
    else:gl('Uniform'+str(len(value))+'fv',None,I,I,P)(k,1,a)
   elif name in ['uEnv','uTex']:gl('Uniform1i',None,I,I)(k,value)
   else:gl('Uniform1f',None,I,F)(k,value)
  (enable if call['blend'] else disable)(3042);(enable if call['depth'] else disable)(2929)
  gl('DepthMask',None,C.c_ubyte)(bool(call['writeDepth']))
  gl('DrawArrays',None,U,I,I)(4,call['first'],call['count'])
 pixels=C.create_string_buffer(w*h*4);gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,w,h,6408,5121,pixels)
 err=gl('GetError',U)();assert err==0,hex(err)
 img=Image.frombytes('RGBA',(w,h),pixels.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
 assert max(high-low for low,high in img.getextrema())>40,'blank render'
 img.save(file.with_suffix('.png'));print('PASS',file.stem,len(frame['calls']))
 for handles,typ in [(buf,'Buffers'),(tex,'Textures')]:
  arr=(U*len(handles))(*handles.values());gl('Delete'+typ,None,I,P)(len(handles),arr)
 gl('DeleteProgram',None,U)(program)
 api('eglDestroySurface',U,[P,P])(d,surf)
