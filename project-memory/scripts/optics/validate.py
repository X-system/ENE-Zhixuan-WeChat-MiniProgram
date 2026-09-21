"""Replay actual production JS draw calls using Mesa EGL. Not a WeChat/device test."""
import base64,json,re,subprocess,sys
from pathlib import Path
import moderngl
import numpy as np
from PIL import Image,ImageDraw
here=Path(__file__).resolve().parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/ene-optical-check')
subprocess.run(['node',str(here/'capture.cjs'),str(out)],check=True)
record=json.loads((out/'gl-calls.json').read_text())
ctx=moderngl.create_standalone_context(backend='egl')
vertex=record['vertex'].replace('attribute','in').replace('varying','out')
fragment=re.sub(r'precision\s+(highp|mediump)\s+float\s*;','',record['fragment']).replace('varying','in').replace('texture2D','texture').replace('gl_FragColor','fragColor')
program=ctx.program(vertex_shader='#version 330\n'+vertex,fragment_shader='#version 330\nout vec4 fragColor;\n'+fragment)
vao=ctx.simple_vertex_array(program,ctx.buffer(np.array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1],dtype='f4').tobytes()),'a_position')
textures={};targets={};screens={};images={}
for a in record['actions']:
 if a['kind']=='texture':
  data=base64.b64decode(a['data']) if a['data'] else None
  t=ctx.texture((a['w'],a['h']),4,data=data);t.filter=(moderngl.LINEAR,moderngl.LINEAR);t.repeat_x=False;t.repeat_y=False;textures[a['id']]=t
 elif a['kind']=='draw':
  if a['target'] is None:
   size=tuple(a['viewport'][2:])
   if size not in screens:screens[size]=ctx.simple_framebuffer(size,components=4)
   screen=screens[size];target=screen
  else:
   if a['target'] not in targets:targets[a['target']]=ctx.framebuffer(color_attachments=[textures[a['target']]])
   target=targets[a['target']]
  target.use();ctx.viewport=tuple(a['viewport']);ctx.scissor=tuple(a['scissor']) if a['scissor'] else None
  for unit,identifier in a['units'].items():textures[identifier].use(location=int(unit))
  for key,value in a['uniforms'].items():
   if key in program:program[key].value=tuple(value) if isinstance(value,list) else value
  vao.render(mode=moderngl.TRIANGLES)
  assert ctx.error=='GL_NO_ERROR'
 else:
  pixels=np.frombuffer(screen.read(components=4,alignment=1),dtype=np.uint8).reshape(a['h'],a['w'],4)[::-1].copy()
  assert np.all(pixels[:,:,3]==255)
  assert np.std(pixels[:,:,:3])>4
  images[a['name']]=pixels
  Image.fromarray(pixels).save(out/(a['name']+'.png'))
checks=[]
for scene in ['ice','grid','photo']:
 for kind in ['nav','button','card','sheet']:
  plain=images[f'{scene}-{kind}-plain']
  actual=images[f'{scene}-{kind}-0']
  assert np.abs(actual.astype(float)-plain).mean()>.1
  assert np.abs(actual[:30].astype(float)-plain[:30]).max()<=1
  checks.append(f'{scene}/{kind}')
 assert not np.array_equal(images[f'{scene}-nav-0'],images[f'{scene}-nav-3'])
 assert not np.array_equal(images[f'{scene}-nav-0'],images[f'{scene}-nav-pressed'])
# Continuity at capsule medial axis on a smoothly varying production background.
a=images['ice-nav-0'].astype(float)
mid=a.shape[0]//2
center_jump=np.abs(a[mid,90:270,:3]-a[mid-1,90:270,:3]).mean()
assert center_jump<3,center_jump
sheet=Image.new('RGB',(1160,940),'#f1f8fd');draw=ImageDraw.Draw(sheet)
for col,scene in enumerate(['ice','grid','photo']):
 y=10
 for kind in ['nav','button','card','sheet']:
  name=f'{scene}-{kind}-0';im=Image.fromarray(images[name]).convert('RGB');im.thumbnail((375,390))
  draw.text((col*385+8,y),scene+' / '+kind,fill='#12364f');y+=22;sheet.paste(im,(col*385,y));y+=im.height+18
sheet.save(out/'review.png')
summary={'renderer':ctx.info['GL_RENDERER'],'checks':checks,'captures':len(images),'center_axis_mean_delta':float(center_jump),'gpu_error':'none','wechat_device':'not_tested'}
(out/'validation.json').write_text(json.dumps(summary,indent=2))
print(json.dumps(summary))
