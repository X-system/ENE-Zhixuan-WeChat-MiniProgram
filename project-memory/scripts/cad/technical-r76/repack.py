from pathlib import Path
import json,zlib,struct,numpy as np,hashlib
raw=zlib.decompress(Path('r75-cad/mobile-packet.z').read_bytes());hl=struct.unpack_from('<I',raw,4)[0];header=json.loads(raw[8:8+hl]);start=8+hl
groups={};primitives=[]
if not Path('r75-cad/parts.bin').exists():
 primitives=json.loads(Path('r76-cad/header.json').read_text())['primitives']
 assert len(primitives)==1130
 for p in primitives:
  for key,first,n in p['chunks']:
   assert first==groups.get(key,0)
   groups[key]=first+n
else:
 parts=json.load(open('r75-cad/parts.json'));records=json.load(open('r75-cad/material-parts.json'));mem=np.memmap('r75-cad/parts.bin',dtype='u1',mode='r');groups={};primitives=[]
 def arr(p,k,dtype,shape):
  d=p[k];return np.frombuffer(mem[d['offset']:d['offset']+d['bytes']],dtype=dtype).reshape(shape)
 def clip(poly,y,above):
  out=[]
  for i,a in enumerate(poly):
   b=poly[(i+1)%len(poly)];ia=a[1]>=y if above else a[1]<=y;ib=b[1]>=y if above else b[1]<=y
   if ia:out.append(a)
   if ia!=ib:out.append(a+(b-a)*((y-a[1])/(b[1]-a[1])))
  return [np.stack([out[0],out[i],out[i+1]]) for i in range(1,len(out)-1)]
 for p,record in zip(parts,records):
  wp=arr(p,'weld','<f4',(-1,3));idx=arr(p,'lod','<u4',(-1,3));tri=wp[idx];f=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);valid=np.linalg.norm(f,axis=1)>1e-14;tri=tri[valid];f=f[valid];f/=np.maximum(np.linalg.norm(f,axis=1,keepdims=True),1e-20);assert len(tri)==record['triangles'];counts={};role=record['role']
  if role=='cover':
   for key,lo,hi in [('teal',-100,1.152),('trim',1.152,1.178),('white',1.178,100)]:
    inside=(tri[:,:,1]>=lo).all(axis=1)&(tri[:,:,1]<=hi).all(axis=1);crossing=~inside&(tri[:,:,1].max(axis=1)>=lo)&(tri[:,:,1].min(axis=1)<=hi);n=int(inside.sum())
    for t in tri[crossing]:
     for poly in clip(t,lo,True):n+=len(clip(poly,hi,False))
    counts[key]=n
  elif role=='hmi':counts={'hmi':int((f[:,0]>.8).sum()),'white':int((f[:,0]<=.8).sum())}
  else:counts={role:len(tri)}
  chunks=[]
  for key,n in counts.items():
   offset=groups.get(key,0);chunks.append([key,offset,n]);groups[key]=offset+n
  primitives.append({'id':p['sourceMesh'],'chunks':chunks})
# Reorder vertices by first use, then delta-predict and transpose byte planes. No numeric quantization changed.
offset=0;payload=[];details=[]
for b in header['batches']:
 assert groups[b['key']]==b['triangles'],(b['key'],groups[b['key']],b['triangles'])
 o=start+b['offset'];v=np.frombuffer(raw[o:o+b['vertexBytes']],dtype='u1').reshape(-1,11).copy();zz=np.frombuffer(raw[o+b['vertexBytes']:o+b['vertexBytes']+b['indexBytes']],dtype='<u4').astype('i8');idx=np.cumsum((zz>>1)^-(zz&1));assert idx.min()>=0 and idx.max()<len(v)
 unique,first=np.unique(idx,return_index=True);order=unique[np.argsort(first)];assert len(order)==len(v);back=np.empty(len(v),dtype='u4');back[order]=np.arange(len(order));ni=back[idx];nv=v[order]
 pred=nv.copy()
 for c in [0,2,4,6,8]:
  vv=nv[:,c:c+2].copy().view('<u2').reshape(-1);diff=np.diff(vv.astype('i8'),prepend=0).astype('<u2');pred[:,c:c+2]=diff.view('u1').reshape(-1,2)
 vp=pred.T.copy().tobytes();delta=np.diff(ni.astype('i8'),prepend=0);zzn=((delta<<1)^(delta>>63)).astype('<u4');ip=zzn.view('u1').reshape(-1,4).T.copy().tobytes()
 # Independent exact roundtrip of the complete original indexed vertex stream.
 check=np.frombuffer(vp,dtype='u1').reshape(11,-1).T.copy()
 for c in [0,2,4,6,8]:check[:,c:c+2]=np.cumsum(check[:,c:c+2].copy().view('<u2').reshape(-1).astype('u8')).astype('<u2').view('u1').reshape(-1,2)
 iz=np.frombuffer(ip,dtype='u1').reshape(4,-1).T.copy().view('<u4').reshape(-1).astype('i8');di=np.cumsum((iz>>1)^-(iz&1));assert np.array_equal(check[di],v[idx])
 nb={**b,'referenceStreamSHA256':hashlib.sha256(v[idx].tobytes()).hexdigest(),'offset':offset,'vertexBytes':len(vp),'indexBytes':len(ip)};payload.extend([vp,ip]);offset+=len(vp)+len(ip);details.append(nb);print(b['key'],len(zlib.compress(vp+ip,9)),flush=True)
header.update(version=2,packing='delta16-byteplanes-firstuse',primitives=primitives,batches=details)
h=json.dumps(header,separators=(',',':')).encode();new=b'ENE3'+struct.pack('<I',len(h))+h+b''.join(payload);out=zlib.compress(new,9);Path('r76-cad/mobile-packet.z').write_bytes(out);Path('r76-cad/header.json').write_bytes(h);Path('r76-cad/repack-report.json').write_text(json.dumps({'oldCompressedBytes':9054698,'compressedBytes':len(out),'rawBytes':len(new),'triangles':sum(b['triangles'] for b in details),'primitiveCount':len(primitives),'losslessRoundtrip':True,'sha256':hashlib.sha256(out).hexdigest()},indent=2));print('DONE',len(out),len(new))
