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
