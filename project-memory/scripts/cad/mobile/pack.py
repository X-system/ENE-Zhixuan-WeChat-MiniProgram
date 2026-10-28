import json,numpy as np,zlib,struct,hashlib,time,re
from scipy.spatial import cKDTree
from pathlib import Path
parts=json.load(open('r75-cad/parts.json'));mem=np.memmap('r75-cad/parts.bin',dtype='u1',mode='r')
def arr(p,key,dtype,shape):
 d=p[key];return np.frombuffer(mem[d['offset']:d['offset']+d['bytes']],dtype=dtype).reshape(shape)
styles={
 'steel':dict(color=[.50,.52,.54],material='steel',roughness=.28),
 'bright':dict(color=[.87,.89,.91],material='steel',roughness=.2),
 'white':dict(color=[.95,.954,.974],material='paint',roughness=.4),
 'teal':dict(color=[.008,.72,.747],material='paint',roughness=.4),
 'gray':dict(color=[.411,.428,.462],material='paint',roughness=.4),
 'dark':dict(color=[.06,.07,.08],material='paint',roughness=.45),
 'glass':dict(color=[.10,.12,.14],material='paint',roughness=.14,opacity=.16),
 'clear':dict(color=[.70,.77,.80],material='paint',roughness=.12,opacity=.17),
 'label':dict(color=[.025,.30,.31],material='paint',roughness=.4),
 'logo':dict(color=[1,1,1],material='paint',unlit=1,texture='logo'),
 'hmi':dict(color=[1,1,1],material='paint',unlit=1,texture='details'),
 'trim':dict(color=[.60,.63,.67],material='steel',roughness=.3)}
def role(p):
 n=p['name'];a='/'.join(p['ancestors'])
 if '有机玻璃' in n:return 'glass' if '移动门' in n else 'clear'
 if 'LOGO' in n:return 'logo'
 if '贴纸' in n:return 'label'
 if n.startswith('面板') and 'YQ8' in a:return 'hmi'
 if '电脑箱' in n:return 'white'
 if re.search('锁模上固定门|锁模后封板|前固定门|后固定门',n):return 'cover'
 if '射台上封板' in n:return 'teal'
 if re.search('射台前封板|射台后封板|射台头封板|马达座前封板',n):return 'white'
 if '料斗' in n and not re.search('滑块|滑道|安装',n):return 'white'
 if '电器箱右门二' in n or '电器箱左门' in n:return 'white'
 if re.search('电器箱|下料板封板|电机.*封板|MA0160-03B',n):return 'gray'
 if re.search('密封|橡胶|拉手|手柄|开关|TECH1|电线|电缆',n):return 'dark'
 if re.search('ESMG|电机|马达',a) and not re.search('GB|螺|轴承|封板',n):return 'dark'
 if re.search('拉杆|导柱|导杆|料筒|滑轨|料斗滑',n):return 'bright'
 return 'steel'
def clip(poly,y,above):
 out=[]
 for i,a in enumerate(poly):
  b=poly[(i+1)%len(poly)];ia=a[1]>=y if above else a[1]<=y;ib=b[1]>=y if above else b[1]<=y
  if ia:out.append(a)
  if ia!=ib:out.append(a+(b-a)*((y-a[1])/(b[1]-a[1])))
 return [np.stack([out[0],out[i],out[i+1]]) for i in range(1,len(out)-1)]
groups={};fallback=0;records=[]
for p in parts:
 pos=arr(p,'pos','<f4',(-1,3));norm=arr(p,'norm','<f4',(-1,3));wp=arr(p,'weld','<f4',(-1,3));idx=arr(p,'lod','<u4',(-1,3));tri=wp[idx];f=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);valid=np.linalg.norm(f,axis=1)>1e-14;tri=tri[valid];idx=idx[valid];f=f[valid];f/=np.maximum(np.linalg.norm(f,axis=1,keepdims=True),1e-20)
 tree=cKDTree(pos);d,near=tree.query(tri.reshape(-1,3),k=min(12,len(pos)),workers=2);d=np.atleast_2d(d) if d.ndim==1 else d
 n=norm[near];dot=(n*np.repeat(f,3,axis=0)[:,None,:]).sum(axis=2);scores=dot-np.maximum(d-d[:,:1]-.0000001,0)*1e7;best=scores.argmax(axis=1);nn=n[np.arange(len(n)),best];bad=(nn*np.repeat(f,3,axis=0)).sum(axis=1)<.35;fallback+=int(bad.sum());nn[bad]=np.repeat(f,3,axis=0)[bad]
 combined=np.concatenate([tri,nn.reshape(-1,3,3)],axis=2);r=role(p);records.append(dict(sourceMesh=p['sourceMesh'],name=p['name'],ancestors=p['ancestors'],primitive=p['primitive'],triangles=len(idx),targetErrorMm=p['targetErrorMm'],role=r))
 if r=='cover':
  for key,lo,hi in [('teal',-100,1.152),('trim',1.152,1.178),('white',1.178,100)]:
   inside=(combined[:,:,1]>=lo).all(axis=1)&(combined[:,:,1]<=hi).all(axis=1);bucket=[combined[inside]]
   crossing=~inside & (combined[:,:,1].max(axis=1)>=lo)&(combined[:,:,1].min(axis=1)<=hi)
   extra=[]
   for t in combined[crossing]:
    polys=clip(t,lo,True)
    for poly in polys:extra.extend(clip(poly,hi,False))
   if extra:bucket.append(np.stack(extra))
   groups.setdefault(key,[]).extend(bucket)
 elif r=='hmi':
  front=f[:,0]>.8;groups.setdefault('hmi',[]).append(combined[front]);groups.setdefault('white',[]).append(combined[~front])
 else:groups.setdefault(r,[]).append(combined)
 if p['sourceMesh']%200==0:print('normal transfer',p['sourceMesh'],flush=True)
# Transform original CAD metres to the existing photo-stage coordinates.
for k in groups:
 a=np.concatenate(groups[k],axis=0).reshape(-1,6).astype('f4');x=a[:,0].copy();z=a[:,2].copy();a[:,0]=-(z-2.41271966991411)*2;a[:,1]=(a[:,1]+.08)*2-1.2;a[:,2]=(x-.0675)*2;nx=a[:,3].copy();nz=a[:,5].copy();a[:,3]=-nz;a[:,5]=nx;a[:,3:]/=np.maximum(np.linalg.norm(a[:,3:],axis=1,keepdims=True),1e-20);groups[k]=a
# Bake short-range contact occlusion on the actual assembly, transparent parts excluded.
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
solid=np.concatenate([a[:,:3] for k,a in groups.items() if k not in ('glass','clear')]);floor=np.array([[-20,-1.203,-20],[20,-1.203,-20],[20,-1.203,20],[-20,-1.203,-20],[20,-1.203,20],[-20,-1.203,20]])
vertices=np.concatenate([solid,floor]);mesh=trimesh.Trimesh(vertices=vertices,faces=np.arange(len(vertices)).reshape(-1,3),process=False);ray=RayMeshIntersector(mesh);payload=[];batches=[];off=0
for key,a in groups.items():
 if not len(a):continue
 # Quantized indexed vertices retain original hard creases and one AO value per vertex.
 p=a[:,:3];mn=p.min(axis=0);span=np.maximum(p.max(axis=0)-mn,1e-8);qp=np.rint((p-mn)/span*65535).astype('<u2');n=a[:,3:];l1=np.abs(n).sum(axis=1,keepdims=True);oct=n[:,:2]/l1;low=n[:,2]<0;oct[low]=(1-np.abs(oct[low][:,::-1]))*np.where(oct[low]>=0,1,-1);qn=np.rint(oct*32767).astype('<i2');rec=np.concatenate([qp.view('u1').reshape(-1,6),qn.view('u1').reshape(-1,4)],axis=1)
 unique,first,inverse=np.unique(rec,axis=0,return_index=True,return_inverse=True);pu=p[first];nu=n[first];ao=np.ones(len(first),dtype='f4')
 if key not in ('glass','clear','logo','hmi'):
  up=np.tile([0,1,0],(len(first),1));up[np.abs(nu[:,1])>.9]=[1,0,0];t=np.cross(up,nu);t/=np.linalg.norm(t,axis=1,keepdims=True);b=np.cross(nu,t);occ=np.zeros(len(first))
  for i in range(16):
   r=np.sqrt((i+.5)/16);phi=i*2.3999632297;direction=t*(r*np.cos(phi))+b*(r*np.sin(phi))+nu*np.sqrt(1-r*r);origin=pu+nu*.003
   for st in range(0,len(first),25000):
    loc,which,_=ray.intersects_location(origin[st:st+25000],direction[st:st+25000],multiple_hits=False)
    dist=np.linalg.norm(loc-origin[st+which],axis=1);hit=dist<.16;occ[st+which[hit]]+=1-dist[hit]/.16
  ao=np.clip(1-occ/16*.78,.25,1)
 packed=np.concatenate([unique,np.rint(ao[:,None]*255).astype('u1')],axis=1).tobytes();indices=inverse.astype('<u4');delta=np.diff(indices.astype('i8'),prepend=0);zig=((delta<<1)^(delta>>63)).astype('<u4').tobytes();vb=len(packed);ib=len(zig)
 batch=dict(key=key,vertices=len(first),triangles=len(indices)//3,offset=off,vertexBytes=vb,indexBytes=ib,min=mn.tolist(),span=span.tolist(),**styles[key]);off+=vb+ib;payload.extend([packed,zig]);batches.append(batch);print('packed',key,len(first),len(indices)//3,flush=True)
header=dict(version=1,vertexStride=11,partCount=len(set(p['name'] for p in parts)),primitiveCount=len(parts),sourceCompactSHA256=hashlib.sha256(Path('restored-cad/ENE软件项目/ENE-EA0180T-CAD-compact.glb').read_bytes()).hexdigest(),sourceStepSHA256='9d833994c39f7fdb838fee0ad186c133cab20bd75a9d366fcbf07937b02bf09b',ao=dict(samples=16,radiusMm=80,transparentExcluded=True),batches=batches)
h=json.dumps(header,separators=(',',':')).encode();raw=b'ENE3'+struct.pack('<I',len(h))+h+b''.join(payload);z=zlib.compress(raw,9);Path('r75-cad/mobile-packet.z').write_bytes(z);Path('r75-cad/mobile-header.json').write_bytes(h);Path('r75-cad/material-parts.json').write_text(json.dumps(records,ensure_ascii=False));Path('r75-cad/pack-report.json').write_text(json.dumps(dict(compressedBytes=len(z),rawBytes=len(raw),sha256=hashlib.sha256(z).hexdigest(),triangles=sum(b['triangles'] for b in batches),normalFallbackCorners=fallback,header=header),indent=2));print('DONE',len(z),sum(b['triangles'] for b in batches))
