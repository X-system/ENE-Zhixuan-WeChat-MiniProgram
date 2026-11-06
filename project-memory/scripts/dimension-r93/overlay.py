from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,math,sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent/'frames'
data=json.loads((root/'projection.json').read_text());colors={'blue':'#177abd','cyan':'#008e99','warm':'#c56938'}
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
for frame in data['frames']:
 im=Image.open(root/frame['file']).convert('RGBA');d=ImageDraw.Draw(im);scale=3
 for r in frame['measurements']:
  col=colors[r['tone']]
  for s in r['segments']:
   x,y=s['x']*scale,s['y']*scale;a=math.radians(s['angle']);b=(x+math.cos(a)*s['length']*scale,y+math.sin(a)*s['length']*scale)
   d.line([(x,y),b],fill=col+('66' if s['extension'] else 'ff'),width=3 if s['extension'] else 4)
  for a in r.get('arrowheads',[]):
   x,y=a['x']*scale,a['y']*scale;t=math.radians(a['angle']);u=(math.cos(t),math.sin(t));n=(-u[1],u[0])
   pts=[(x,y),(x+u[0]*7*scale+n[0]*3*scale,y+u[1]*7*scale+n[1]*3*scale),(x+u[0]*7*scale-n[0]*3*scale,y+u[1]*7*scale-n[1]*3*scale)];d.polygon(pts,fill=col)
  f=ImageFont.truetype(font,13*scale,index=2);b=f.getbbox(r['text']);tw=b[2]-b[0]
  plate=Image.new('RGBA',(tw+6*scale,18*scale),(255,255,255,237));p=ImageDraw.Draw(plate)
  p.text((3*scale-b[0],(18*scale-(b[3]-b[1]))/2-b[1]),r['text'],font=f,fill=col)
  plate=plate.rotate(-r['angle'],Image.Resampling.BICUBIC,expand=True)
  im.alpha_composite(plate,(round(r['x']*scale-plate.width/2),round(r['y']*scale-plate.height/2)));d=ImageDraw.Draw(im)
 im.convert('RGB').save(root/('review-'+frame['file']))
print('Overlaid exact projected production measurements on',len(data['frames']),'GPU QA frames.')
