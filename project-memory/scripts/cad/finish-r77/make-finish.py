import sys
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import math
root=Path(sys.argv[1] if len(sys.argv)>1 else 'r71-project/cad-ea-0')
im=Image.new('RGBA',(1024,512));d=ImageDraw.Draw(im)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold='/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-Bold.otf'
# Side wordmark and model label follow the literal wording of device renders.
def condensed(text,box,color,ratio):
 layer=Image.new('RGBA',(2400,400));ld=ImageDraw.Draw(layer);f=ImageFont.truetype(bold,300)
 b=ld.textbbox((0,0),text,font=f);ld.text((-b[0],-b[1]),text,font=f,fill=color)
 layer=layer.crop((0,0,b[2]-b[0],b[3]-b[1]));layer=layer.resize((box[2]-box[0],box[3]-box[1]),Image.Resampling.LANCZOS)
 im.alpha_composite(layer,box[:2])
face=Image.new('RGBA',(512,512));fd=ImageDraw.Draw(face);cx=cy=256;r=247
fd.ellipse((9,9,503,503),fill=(239,241,237),outline=(130,140,145),width=5)
for i in range(51):
 a=math.radians(135+i*5.4);r0=195 if i%10==0 else 204 if i%5==0 else 218
 fd.line((cx+math.cos(a)*r0,cy+math.sin(a)*r0,cx+math.cos(a)*232,cy+math.sin(a)*232),fill=(36,41,45),width=4 if i%5==0 else 2)
 if i%10==0:fd.text((cx+math.cos(a)*165,cy+math.sin(a)*165),str(i//2),font=ImageFont.truetype(font,32),fill=(32,38,40),anchor='mm')
fd.text((cx,cy+78),'MPa',font=ImageFont.truetype(font,30),fill=(55,61,64),anchor='mm')
a=math.radians(227);fd.line((cx-math.cos(a)*47,cy-math.sin(a)*47,cx+math.cos(a)*191,cy+math.sin(a)*191),fill=(39,44,47),width=7);fd.ellipse((242,242,270,270),fill=(110,115,118),outline=(30,35,38),width=3)
im=Image.new('RGBA',(1024,512))
condensed('EraNew Energy',(12,147,1012,248),(0,143,134,255),.7)
condensed('ENE-168 EA',(520,12,1015,100),(0,146,139,255),.8)
im.alpha_composite(face.resize((512,256),Image.Resampling.LANCZOS),(0,256));im.save(root/'ene-cad-finish.png',optimize=True)
# Full-resolution source identity; no redrawing of the company logo.
logo=Image.open(sys.argv[2] if len(sys.argv)>2 else 'r77-reference/ENE软件项目/设备效果图/公司logo.png');logo.thumbnail((1024,512),Image.Resampling.LANCZOS);logo.save(root/'ene-mark.png',optimize=True)
print('finish', (root/'ene-cad-finish.png').stat().st_size,'logo',(root/'ene-mark.png').stat().st_size)
