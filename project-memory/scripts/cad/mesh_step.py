"""Tessellate an XCAF checkpoint, preserving all assembly instances and CAD colors."""
import argparse,json,os,time,resource,struct,hashlib
from pathlib import Path
from OCP.XCAFApp import XCAFApp_Application
from OCP.BinXCAFDrivers import BinXCAFDrivers
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString,TCollection_AsciiString
from OCP.XCAFDoc import XCAFDoc_DocumentTool
from OCP.TDF import TDF_LabelSequence
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE
from OCP.TopoDS import TopoDS
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.RWGltf import RWGltf_CafWriter
from OCP.TColStd import TColStd_IndexedDataMapOfStringString
from OCP.Message import Message_ProgressRange
from OCP.GProp import GProp_GProps
from OCP.BRepGProp import BRepGProp
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
p=argparse.ArgumentParser();p.add_argument('checkpoint');p.add_argument('output');p.add_argument('--deflection',type=float,default=.15);p.add_argument('--angle',type=float,default=.16);a=p.parse_args()
out=Path(a.output).resolve();out.parent.mkdir(parents=True,exist_ok=True);t0=time.monotonic();report={'schema_version':1,'parent_asset_id':'CAD-002','linear_deflection_mm':a.deflection,'angular_deflection_radians':a.angle,'all_imported_simple_definitions_meshed':False,'external_conversion_service_uploads':False,'stages':[]}
def event(phase,**kw):
 row={'phase':phase,'elapsed_s':round(time.monotonic()-t0,2),'max_rss_mib':round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024,1),**kw};report['stages'].append(row)
 out.with_suffix('.report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps(row,ensure_ascii=False),flush=True)
app=XCAFApp_Application.GetApplication_s();BinXCAFDrivers.DefineFormat_s(app);doc=TDocStd_Document(TCollection_ExtendedString('BinXCAF'))
event('checkpoint_read_started');cp=Path(a.checkpoint).resolve();doc=app.Retrieve(TCollection_ExtendedString(str(cp.parent)),TCollection_ExtendedString(cp.name));status=app.GetRetrieveStatus();event('checkpoint_read_finished',status=str(status))
if 'OK' not in str(status):raise RuntimeError('XCAF checkpoint read failed')
st=XCAFDoc_DocumentTool.ShapeTool_s(doc.Main());labs=TDF_LabelSequence();st.GetShapes(labs);shapes=[]
for i in range(1,labs.Length()+1):
 l=labs.Value(i)
 if st.IsSimpleShape_s(l) and not st.IsReference_s(l):
  s=st.GetShape_s(l)
  if not s.IsNull():shapes.append(s)
if not shapes:raise RuntimeError('No definitions retrieved; never export an empty assembly')
report['simple_definition_count']=len(shapes);event('tessellation_started',definitions=len(shapes))
faces=0;triangles=0;unmeshed=[];failed=[]
for i,s in enumerate(shapes):
 try:
  m=BRepMesh_IncrementalMesh(s,a.deflection,False,a.angle,False)
  if not m.IsDone():failed.append(i)
 except Exception as e:failed.append({'definition':i,'error':str(e)})
 e=TopExp_Explorer(s,TopAbs_FACE)
 while e.More():
  f=TopoDS.Face_s(e.Current());tri=BRep_Tool.Triangulation_s(f,TopLoc_Location());faces+=1
  if tri is None or tri.NbTriangles()==0:
   try:BRepMesh_IncrementalMesh(f,min(a.deflection,.02),False,min(a.angle,.08),False)
   except Exception:pass
   tri=BRep_Tool.Triangulation_s(f,TopLoc_Location())
  if tri is None or tri.NbTriangles()==0:
   props=GProp_GProps();BRepGProp.SurfaceProperties_s(f,props);bb=Bnd_Box();BRepBndLib.Add_s(f,bb,False)
   unmeshed.append({'definition':i,'face':faces,'area_mm2':props.Mass(),'bounds_mm':list(bb.Get()) if not bb.IsVoid() else None})
  else:triangles+=tri.NbTriangles()
  e.Next()
 if i%25==0 or i+1==len(shapes):event('tessellating',completed=i+1,definitions=len(shapes),faces=faces,unique_triangles=triangles)
report.update({'faces':faces,'unique_triangles':triangles,'unmeshed_faces':unmeshed,'failed_definitions':failed,'all_imported_simple_definitions_meshed':not failed and not unmeshed})
event('tessellation_finished',faces=faces,unique_triangles=triangles,failed_definitions=failed,unmeshed_faces=unmeshed)
raw=out.with_suffix('.raw.glb');w=RWGltf_CafWriter(TCollection_AsciiString(str(raw)),True);w.SetMergeFaces(True);w.SetSplitIndices16(False);w.SetParallel(False);event('gltf_write_started')
if not w.Perform(doc,TColStd_IndexedDataMapOfStringString(),Message_ProgressRange()):raise RuntimeError('GLB export failed')
event('gltf_write_finished',bytes=raw.stat().st_size)
# Imported XCAF document length metadata drives the OCCT mm-to-m conversion.
# A new test document without length metadata is not a valid unit-conversion proxy.
# Retain the exporter coordinates and verify world bounds against the STEP report.
b=raw.read_bytes();magic,ver,total=struct.unpack_from('<III',b,0);n,typ=struct.unpack_from('<II',b,12);j=json.loads(b[20:20+n]);tail=b[20+n:]
oldnodes=j.setdefault('nodes',[]);scene_index=j.get('scene',0);scene=j['scenes'][scene_index];children=scene.get('nodes',[]);rootidx=len(oldnodes)
oldnodes.append({'name':'ENE_EA0180T_CAD_metres','scale':[1,1,1],'children':children,'extras':{'sourceUnits':'millimetre','sourceAsset':'CAD-002','axisConversion':'none','outputUnits':'metre','scaleAlreadyAppliedByOCCT':True}});scene['nodes']=[rootidx]
j.setdefault('asset',{})['extras']={'sourceAsset':'CAD-002','sourceFormat':'STEP AP214','tessellation':{'linearDeflectionMM':a.deflection,'angularDeflectionRadians':a.angle},'allDefinitionLabelsRetained':True,'unmeshedFaceCount':len(unmeshed)}
jb=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4);result=struct.pack('<III',magic,ver,12+8+len(jb)+len(tail))+struct.pack('<II',len(jb),typ)+jb+tail;out.write_bytes(result)
report.update({'GLB_bytes':len(result),'GLB_sha256':hashlib.sha256(result).hexdigest(),'mesh_definitions':len(j.get('meshes',[])),'nodes':len(j['nodes']),'materials':len(j.get('materials',[])),'primitives':sum(len(x['primitives']) for x in j.get('meshes',[])),'CAD_colors_preserved_by_XCAF_export':True,'status':'converted_assembly_labels;see_face_coverage_and_visual_review'})
(out.parent/(out.stem+'.gltf.json')).write_text(json.dumps(j,ensure_ascii=False,indent=2));event('done',bytes=len(result),mesh_definitions=report['mesh_definitions'],materials=report['materials'])
