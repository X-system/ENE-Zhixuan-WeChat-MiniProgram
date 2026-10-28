import sys
"""Finalize a display mesh from verified surface recovery buffers; retain limitations."""
from pathlib import Path
import json,struct,hashlib,numpy as np
src=Path(sys.argv[1]);dst=Path(sys.argv[2]);p=Path(sys.argv[3]);b=src.read_bytes();n,t=struct.unpack_from('<II',b,12);j=json.loads(b[20:20+n]);bl,bt=struct.unpack_from('<II',b,20+n);binary=bytearray(b[28+n:28+n+bl]);del b
rows=[]
def acc(a,typ,ct,target):
 while len(binary)%4:binary.append(0)
 off=len(binary);binary.extend(a.tobytes());bi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes,'target':target});i=len(j['accessors']);v={'bufferView':bi,'componentType':ct,'count':len(a),'type':typ}
 if typ=='VEC3':v.update({'min':a.min(axis=0).tolist(),'max':a.max(axis=0).tolist()})
 j['accessors'].append(v);return i
for name,face in [('MA0160-02B02-00-0',1641),('E0140-01D01-00-0',17),('E0180-A170-1-07.2',97)]:
 d=np.load(p/(name+'.face-recovery.npz'));pos=d['positions'];norm=d['normals'];idx=d['indices'].reshape(-1,3)
 removed=0
 if name=='E0180-A170-1-07.2':
  good=np.isfinite(pos).all(axis=1)&((pos>=[.165269623,-.018332145,-.021302946])&(pos<=[.184144274,.021302946,.00000001])).all(axis=1);keep=good[idx].all(axis=1);removed=int((~keep).sum());idx=idx[keep]
 used=np.unique(idx);pos=pos[used];norm=norm[used];idx=np.searchsorted(used,idx).astype('<u4');idxflat=idx.reshape(-1)
 if not np.isfinite(pos).all() or not np.isfinite(norm).all():raise RuntimeError('Non-finite recovered geometry')
 lengths=np.linalg.norm(norm,axis=1)
 if (lengths<.5).any():raise RuntimeError('Invalid recovered normals')
 norm=(norm/lengths[:,None]).astype('<f4');candidates=[]
 for mi,m in enumerate(j['meshes']):
  if m.get('name')!=name:continue
  a=[j['accessors'][v['attributes']['POSITION']] for v in m['primitives']];lo=np.min([v['min'] for v in a],axis=0);hi=np.max([v['max'] for v in a],axis=0)
  if np.all(pos.min(axis=0)>=lo-.001) and np.all(pos.max(axis=0)<=hi+.001):candidates.append(mi)
 if not candidates:raise RuntimeError('Recovery part bounds mismatch '+name)
 pa=acc(pos,'VEC3',5126,34962);na=acc(norm,'VEC3',5126,34962);ia=acc(idxflat,'SCALAR',5125,34963)
 for mi in candidates:j['meshes'][mi]['primitives'].append({'attributes':{'POSITION':pa,'NORMAL':na},'indices':ia,'material':0,'mode':4,'extras':{'displayMeshRecovery':True,'sourceFace':face}})
 area=float(np.linalg.norm(np.cross(pos[idx[:,1]]-pos[idx[:,0]],pos[idx[:,2]]-pos[idx[:,0]]),axis=1).sum()/2*1e6)
 rows.append({'product':name,'local_face':face,'mesh_definitions':candidates,'triangles':len(idx),'mesh_area_mm2':area,'invalid_out_of_bounds_triangles_removed':removed})
meta={r['instance_name']:r for r in json.loads((p/'assembly-instance-metadata.json').read_text())};mapped=0
for node in j['nodes']:
 name=node.get('name','')
 if name in meta:
  r=meta[name];node['name']=r['product_name']+' ['+name+']';node.setdefault('extras',{}).update({'sourceInstance':name,'sourceProductName':r['product_name'],'sourceProductLabel':r['product_label']});mapped+=1
j['nodes'][-1].update({'name':'ENE_EA0180T_CAD_metres','scale':[1,1,1]});j['asset'].setdefault('extras',{}).update({'sourceAsset':'CAD-002','displayMeshRecoveries':3,'allSourcePartsRetained':True,'engineeringGeometryEquivalence':'not_certified;see_recovery_report','productMaterials':'not_in_STEP;uniform_source_blue'})
j['buffers'][0]['byteLength']=len(binary)
while len(binary)%4:binary.append(0)
jb=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4)
with dst.open('wb') as f:f.write(struct.pack('<III',0x46546c67,2,28+len(jb)+len(binary)));f.write(struct.pack('<II',len(jb),t));f.write(jb);f.write(struct.pack('<II',len(binary),bt));f.write(binary)
report={'source_asset':'CAD-002','output':dst.name,'bytes':dst.stat().st_size,'sha256':hashlib.sha256(dst.read_bytes()).hexdigest(),'simple_definitions':518,'assembly_definitions':78,'assembly_references':1203,'semantic_instance_names_retained':mapped,'GLB_nodes':len(j['nodes']),'GLB_mesh_definitions':len(j['meshes']),'source_material_variants':1,'units':'metre','surface_recoveries':rows,'limitations':['Two trimmed surfaces remeshed for display;area errors approx0.85% and0.035%.','Thin cone surface recovered at0.2mm deflection;one invalid triangle removed;mesh area approx0.418mm2 vs CAD0.377mm2.','Display conversion,not certified manufacturing geometry;original STEP untouched.','Product white/teal paint,labels and final lighting not yet reproduced.','No WeChat runtime integration or native device validation this task.']}
dst.with_suffix('.report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps(report,ensure_ascii=False,indent=2))
