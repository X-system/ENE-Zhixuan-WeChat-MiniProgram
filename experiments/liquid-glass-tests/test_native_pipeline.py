"""Replay actual renderer.js GL commands, including cropped FBOs and viewports."""
import base64,json,os,subprocess
from pathlib import Path
import moderngl,numpy as np
from PIL import Image
from test_offscreen import load_shader_sources,desktop_glsl
HERE=Path(__file__).resolve().parent
env=dict(os.environ,NODE_PATH=os.environ.get('CODEX_PRIMARY_RUNTIME_NODE_MODULES',''))
subprocess.run(['node',str(HERE/'record-render.cjs')],env=env,check=True)
trace=json.loads((HERE/'artifacts/render-trace.json').read_text())
ctx=moderngl.create_standalone_context(backend='egl')
vs,fs=desktop_glsl(*load_shader_sources());program=ctx.program(vertex_shader=vs,fragment_shader=fs)
vbo=ctx.buffer(np.array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1],dtype='f4').tobytes())
vao=ctx.simple_vertex_array(program,vbo,'a_position')
textures={}
for ident,t in trace['textures'].items():
 texture=ctx.texture((t['width'],t['height']),4,base64.b64decode(t['data']) if t['data'] else None)
 texture.filter=(moderngl.LINEAR,moderngl.LINEAR);texture.repeat_x=False;texture.repeat_y=False;textures[ident]=texture
fbos={k:ctx.framebuffer([textures[str(v)]]) for k,v in trace['attachments'].items()}
output=ctx.simple_framebuffer((1125,1950),components=4)
images={}
for frame in trace['frames']:
 for call in frame['calls']:
  target=fbos[str(call['fbo'])] if call['fbo'] else output
  target.use();ctx.viewport=tuple(call['viewport']);ctx.scissor=tuple(call['scissor']) if call['scissor'] else None
  for unit,ident in call['bindings'].items():
   if ident:textures[str(ident)].use(location=int(unit))
  for name,value in call['uniforms'].items():
   if name in program:program[name].value=tuple(value) if isinstance(value,list) else value
  vao.render(moderngl.TRIANGLES)
 ctx.scissor=None
 pixels=np.flipud(np.frombuffer(output.read(components=4),dtype=np.uint8).reshape(1950,1125,4)).copy()
 images[frame['name']]=pixels
 Image.fromarray(pixels[1488:1890]).save(HERE/'artifacts'/('crop-'+frame['name']+'.png'))
 assert np.all(pixels[:,:,3]==255)
# Region seams must remain a byte-exact background copy outside the navigation.
for name in ['rest','held','drag','edge']:
 a=images[name].astype(int);b=images['plain'].astype(int)
 assert np.abs(a[:1490]-b[:1490]).max()<=1,(name,'upper crop seam')
 assert np.abs(a[1875:]-b[1875:]).max()<=1,(name,'lower crop seam')
assert np.abs(images['rest'].astype(int)-images['held'].astype(int)).sum()>100000
print('PASS actual JS pipeline at DPR3: cropped FBOs, viewport/scissor alignment, no crop seams, atlas, rest/press/drag/endpoints')

# Directly exercise the actual adaptive-color shader on controlled dock colors.
color_output=ctx.simple_framebuffer((375,128),components=4)
empty_ink=ctx.texture((1,1),4,bytes([0,0,0,0]))
for color,expected_gray in [((218,218,218),.69),((253,253,253),.855),((80,155,220),.855)]:
 pixels=np.empty((128,375,4),dtype=np.uint8);pixels[:,:,:3]=color;pixels[:,:,3]=255
 surface=ctx.texture((375,128),4,pixels.tobytes());surface.filter=(moderngl.LINEAR,moderngl.LINEAR)
 surface.use(0);empty_ink.use(1);color_output.use();ctx.viewport=(0,0,375,128);ctx.scissor=None
 for name,value in {'u_input':0,'u_navContent':1,'u_mode':3.,'u_dock':0,'u_radius':28.,'u_rect':(102.25,36.,88.25,56.),'u_resolution':(375.,128.),'u_navRect':(16.,32.,343.,64.),'u_dpr':1.,'u_lift':0.,'u_squash':0.,'u_active':1.,'u_plain':0.}.items():
  if name in program:program[name].value=value
 vao.render(moderngl.TRIANGLES)
 rgb=np.frombuffer(color_output.read(components=4),dtype=np.uint8).reshape(128,375,4)[64,146,:3]
 expected=np.array(color)*.04+expected_gray*255*.96
 assert np.max(np.abs(rgb-expected))<2,(color,rgb,expected)
 surface.release()
print('PASS adaptive gray: similar gray switches dark; white/colored surfaces retain default gray')

# At both ends the optical pass converges to the endpoint image, without layer pop.
for endpoint,near in [('rest','transition-0.00001'),('held','transition-0.99999')]:
 delta=np.abs(images[endpoint].astype(int)-images[near].astype(int))
 assert delta.max() <= 2,(endpoint,delta.max())
for frame in trace['frames']:
 passes={call['uniforms']['u_mode']:call for call in frame['calls']}
 if 3 in passes:
  assert passes[3]['uniforms']['u_rect']==passes[4]['uniforms']['u_rect'],frame['name']
print('PASS material endpoint continuity and identical gray/glass silhouettes')
strip=np.concatenate([images[n][1545:1854] for n in ['rest','transition-0.25','transition-0.5','transition-0.75','held']],axis=0)
Image.fromarray(strip).save(HERE/'artifacts/material-transition.png')
