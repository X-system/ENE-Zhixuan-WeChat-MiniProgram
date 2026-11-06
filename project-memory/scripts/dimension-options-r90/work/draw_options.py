"""Exact CAD renders + deterministic dimension diagrams. No machine-image generation."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,math,numpy as np,hashlib

ROOT=Path(__file__).resolve().parents[1]; FRAMES=ROOT/'work/frames'; OUT=ROOT/'deliver'
M=json.loads((FRAMES/'projection.json').read_text()); W,H,S=1600,1200,2
BLUE='#177ABD'; TEAL='#008E99'; ORANGE='#C56938'; INK='#173348'; MUTED='#6D7F8B'; LIGHT='#DBE5EB'
REG='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'; BOLD='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(size,bold=False):return ImageFont.truetype(BOLD if bold else REG,round(size*S),index=2)
def xy(p):return tuple(round(x*S) for x in p)
def project(key,p):
 v=M['cameras'][key]['vp'];q=[sum(v[c*4+r]*(list(p)+[1])[c] for c in range(4)) for r in range(4)]
 return ((q[0]/q[3]+1)*W/2,(1-q[1]/q[3])*H/2)
def hull(key):return [project(key,[M['hi'][k] if i&(1<<k) else M['lo'][k] for k in range(3)]) for i in range(8)]

images={}
for key in M['cameras']:
 a=np.array(Image.open(FRAMES/f'cad-{key}.png').convert('RGBA')).astype(np.float32)
 alpha=a[:,:,3:4];a[:,:,:3]=np.minimum(255,np.divide(a[:,:,:3]*255,alpha,out=np.zeros_like(a[:,:,:3]),where=alpha>0))
 images[key]=Image.fromarray(a.astype(np.uint8),'RGBA')

class Diagram:
 def __init__(self,num,title,subtitle,footer):
  self.im=Image.new('RGBA',(W*S,H*S),'white');self.d=ImageDraw.Draw(self.im);self.labels=[]
  self.text('EA168',(72,67),25,BLUE,anchor='lm',bold=True)
  self.text(title,(72,127),49,INK,anchor='lm',bold=True)
  self.text(f'方案 {num:02d}',(1525,80),26,MUTED,anchor='rm')
  self.text(subtitle,(72,187),26,MUTED,anchor='lm')
  self.line([(72,225),(1528,225)],LIGHT,1)
  self.text(footer,(800,1154),25,MUTED)
 def line(self,pts,color=INK,width=2,dash=False):
  if not dash:self.d.line([xy(p) for p in pts],fill=color,width=max(1,round(width*S)),joint='curve');return
  for a,b in zip(pts,pts[1:]):
   dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy)
   for t in np.arange(0,l,12):
    e=min(t+5,l);self.line([(a[0]+dx*t/l,a[1]+dy*t/l),(a[0]+dx*e/l,a[1]+dy*e/l)],color,width)
 def text(self,t,p,size=30,color=INK,anchor='mm',bold=False):self.d.text(xy(p),t,font=font(size,bold),fill=color,anchor=anchor)
 def polygon(self,pts,fill,outline=None,width=1):
  self.d.polygon([xy(p) for p in pts],fill=fill)
  if outline:self.line(pts+[pts[0]],outline,width)
 def dot(self,p,col,r=3):self.d.ellipse([xy((p[0]-r,p[1]-r)),xy((p[0]+r,p[1]+r))],fill=col)
 def model(self,key):self.im.alpha_composite(images[key]);self.d=ImageDraw.Draw(self.im)
 def placed_model(self,key,box):
  img=images[key];mask=img.getchannel('A').point(lambda a:255 if a>8 else 0);bb=mask.getbbox();cw,ch=bb[2]-bb[0],bb[3]-bb[1]
  scale=min((box[2]-box[0])*S/cw,(box[3]-box[1])*S/ch)
  nw,nh=round(cw*scale),round(ch*scale);dx=round((box[0]+box[2])*S/2-nw/2);dy=round((box[1]+box[3])*S/2-nh/2)
  self.im.alpha_composite(img.crop(bb).resize((nw,nh),Image.Resampling.LANCZOS),(dx,dy));self.d=ImageDraw.Draw(self.im)
  return lambda p:((p[0]*S-bb[0])*scale/S+dx/S,(p[1]*S-bb[1])*scale/S+dy/S)
 def plate(self,text,p,size,col,angle=0,soft=False):
  f=font(size,True);b=f.getbbox(text);tw=b[2]-b[0];th=b[3]-b[1];pad=round(9*S)
  plate=Image.new('RGBA',(tw+2*pad,th+2*pad),(255,255,255,255));d=ImageDraw.Draw(plate)
  if soft:d.rounded_rectangle((0,0,plate.width-1,plate.height-1),radius=round(9*S),fill='#F1F8FC',outline=LIGHT,width=round(S))
  d.text((pad-b[0],pad-b[1]),text,font=f,fill=col)
  if abs(angle)>.05:plate=plate.rotate(-angle,resample=Image.Resampling.BICUBIC,expand=True)
  loc=(round(p[0]*S-plate.width/2),round(p[1]*S-plate.height/2));self.im.alpha_composite(plate,loc);self.d=ImageDraw.Draw(self.im)
  self.labels.append((text,loc[0]/S,loc[1]/S,(loc[0]+plate.width)/S,(loc[1]+plate.height)/S))
 def dim(self,a,b,offset,label,col,orient='line',size=32,soft=False):
  p=(a[0]+offset[0],a[1]+offset[1]);q=(b[0]+offset[0],b[1]+offset[1]);dx,dy=q[0]-p[0],q[1]-p[1];l=math.hypot(dx,dy);ux,uy=dx/l,dy/l;nx,ny=-uy,ux
  for endpoint,remote in [(a,p),(b,q)]:
   vx,vy=remote[0]-endpoint[0],remote[1]-endpoint[1];ll=math.hypot(vx,vy)
   if ll>1:self.line([(endpoint[0]+vx*4/ll,endpoint[1]+vy*4/ll),(remote[0]+vx*7/ll,remote[1]+vy*7/ll)],col,1.1)
  self.line([p,q],col,2.3)
  for end,sign in [(p,1),(q,-1)]:
   arrow=[end,(end[0]+ux*11*sign+nx*4,end[1]+uy*11*sign+ny*4),(end[0]+ux*11*sign-nx*4,end[1]+uy*11*sign-ny*4)]
   self.polygon(arrow,col)
  angle=math.degrees(math.atan2(dy,dx)) if orient=='line' else 0
  if angle>90:angle-=180
  if angle< -90:angle+=180
  self.plate(label,((p[0]+q[0])/2,(p[1]+q[1])/2),size,col,angle,soft)
 def rail(self,a,b,p,q,label,col,size=32):
  self.line([a,p],col,1.1);self.line([b,q],col,1.1);self.dim(p,q,(0,0),label,col,'screen',size)
 def save(self,name):
  for text,x0,y0,x1,y1 in self.labels:assert x0>=20 and y0>=230 and x1<=1580 and y1<=1125,(name,text,(x0,y0,x1,y1))
  for i,a in enumerate(self.labels):
   for b in self.labels[i+1:]:assert min(a[3],b[3])-max(a[1],b[1])<=0 or min(a[4],b[4])-max(a[2],b[2])<=0,(name,'overlap',a,b)
  p=OUT/name;self.im.convert('RGB').resize((W,H),Image.Resampling.LANCZOS).save(p,optimize=True)
  return {'filename':name,'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'labels':self.labels}

results=[]
# A: three simple parallel dimensions outside the silhouette.
d=Diagram(1,'极简三向标尺','一台模型 · 三条尺寸线 · 数字直接在线上','三轴颜色区分；尺寸线贴近外廓，保留最大设备展示面积。')
d.model('main');h=hull('main')
d.dim(h[4],h[5],(-9,78),'长 4.9 m',BLUE,size=34)
d.dim(h[0],h[4],(-65,-28),'宽 1.3 m',TEAL,size=28)
d.dim(h[1],h[3],(91,0),'高 1.8 m',ORANGE,size=32)
results.append(d.save('ENE-dimensions-01-minimal.png'))

# B: neutral envelope establishes three-dimensional extent; labels stay horizontal.
d=Diagram(2,'外框包络标尺','用极细包络框说明测量边界，长宽高同时标注','外框只提示外包络；主标尺保持在外侧，数值始终正向。')
h=hull('main')
edges=[(i,i^(1<<k)) for i in range(8) for k in range(3) if not i&(1<<k)]
for a,b in edges:d.line([h[a],h[b]],'#CBD8E1',1.1,True)
d.model('main')
for a,b in [(2,3),(3,7),(6,7),(4,6),(5,7)]:d.line([h[a],h[b]],'#CBD8E1',1.1)
d.dim(h[4],h[5],(-8,62),'长 4.9 m',BLUE,'screen',32,True)
d.dim(h[0],h[4],(-58,-42),'宽 1.3 m',TEAL,'screen',28,True)
d.dim(h[1],h[3],(85,0),'高 1.8 m',ORANGE,'screen',30,True)
results.append(d.save('ENE-dimensions-02-envelope.png'))

# C: three locked orthographic views; never combine their dimensions in one 3-D field.
d=Diagram(3,'三视图分区','正视读长高 · 端视读宽度 · 俯视看占地','各方向固定正投影；三个数值同时可读，尺寸线互不干扰。')
d.text('正视图',(120,275),27,MUTED,anchor='lm');d.text('端视图',(1280,275),27,MUTED,anchor='lm')
tr=d.placed_model('side',(120,322,1160,695));side=hull('side')
d.dim(tr(side[4]),tr(side[5]),(0,46),'长 4.9 m',BLUE,'screen',32)
d.dim(tr(side[4]),tr(side[6]),(-52,0),'高 1.8 m',ORANGE,size=30)
te=d.placed_model('end',(1280,330,1480,695));end=hull('end')
d.dim(te(end[4]),te(end[0]),(0,46),'宽 1.3 m',TEAL,'screen',29)
d.line([(120,803),(1480,803)],LIGHT,1);d.text('俯视图',(120,850),27,MUTED,anchor='lm')
d.placed_model('top',(165,897,1435,1095))
results.append(d.save('ENE-dimensions-03-orthographic.png'))

# D: screen-space horizontal/vertical rulers, anchored to the correct projected endpoints.
d=Diagram(4,'屏幕固定标尺','标尺留在画布四周，模型在中央自由查看','数值保持水平；端点跟随投影，标注轨道固定在外围。')
d.model('main');h=hull('main')
d.rail(h[4],h[5],(h[4][0],1032),(h[5][0],1032),'长 4.9 m',BLUE,34)
d.rail(h[2],h[6],(h[2][0],260),(h[6][0],260),'宽 1.3 m',TEAL,27)
d.rail(h[1],h[3],(1490,h[1][1]),(1490,h[3][1]),'高 1.8 m',ORANGE,29)
results.append(d.save('ENE-dimensions-04-screen-rails.png'))

# E: the ground footprint carries L/W; a single upright ruler carries H.
d=Diagram(5,'地台投影标尺','长宽落在地面，高度独立向上，建立真实空间感','淡色底座表达占地；长、宽、高各在所属平面，互不交叉。')
h=hull('platform');d.polygon([h[0],h[1],h[5],h[4]],'#EAF7F7','#C7E3E4',1)
d.model('platform')
for p in [h[0],h[1],h[5],h[4]]:d.dot(p,TEAL,4)
d.dim(h[4],h[5],(-15,66),'长 4.9 m',BLUE,size=34)
d.dim(h[0],h[4],(-69,-17),'宽 1.3 m',TEAL,size=28)
d.dim(h[1],h[3],(105,0),'高 1.8 m',ORANGE,size=32)
results.append(d.save('ENE-dimensions-05-footprint.png'))
(OUT/'validation.json').write_text(json.dumps({'source_runtime_commit':'27c88f993b7062f807e5bd7fde6e839c8ec2b24e','dimensions':['4.9 m','1.3 m','1.8 m'],'render_source':'accepted original CAD; deterministic true projection and annotation; no synthesized geometry','status':'five unapproved visual proposals only; mini-program unchanged','width':W,'height':H,'files':results},ensure_ascii=False,indent=2)+'\n')
print(json.dumps([{'file':r['filename'],'bytes':r['bytes']} for r in results],ensure_ascii=False))
