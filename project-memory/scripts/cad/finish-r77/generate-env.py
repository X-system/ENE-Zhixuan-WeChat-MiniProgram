from PIL import Image
import numpy as np
u,v=np.meshgrid(np.linspace(-np.pi,np.pi,1024),np.linspace(-np.pi/2,np.pi/2,512))
a=np.full((512,1024),.29)+.19*(np.sin(v)+1)/2
for center,width,amp in [(-2.2,.46,.40),(-.55,.32,.59),(.80,.55,.33),(2.4,.25,.48)]:
 du=np.arctan2(np.sin(u-center),np.cos(u-center));a+=amp*np.exp(-(du/width)**8)*np.exp(-((v-.42)/.73)**8)
a+=.12*np.exp(-((v-.95)/.20)**2);arr=np.clip(a*255,0,255).astype('uint8')
Image.fromarray(np.stack([arr,arr,arr],axis=2)).save('r71-project/cad-ea-0/studio-env.jpg',quality=93)
