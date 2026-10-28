"""Import the supplied STEP locally into XCAF without external conversion services."""
import argparse,collections,hashlib,json,os,re,resource,time,gc
from pathlib import Path
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.IFSelect import IFSelect_RetDone
from OCP.XCAFApp import XCAFApp_Application
from OCP.BinXCAFDrivers import BinXCAFDrivers
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString,TCollection_AsciiString
from OCP.TColStd import TColStd_SequenceOfAsciiString
from OCP.TDF import TDF_LabelSequence,TDF_Label,TDF_Tool
from OCP.TDataStd import TDataStd_Name
from OCP.XCAFDoc import XCAFDoc_DocumentTool,XCAFDoc_ShapeTool
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_SOLID,TopAbs_FACE

ap=argparse.ArgumentParser();ap.add_argument('input');ap.add_argument('output');args=ap.parse_args()
p=Path(args.input).resolve();out=Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
t0=time.monotonic();report={'schema_version':1,'asset_id':'CAD-002','original_name':p.name,'bytes':p.stat().st_size,'format':'STEP AP214','original_modified':False,'external_conversion_service_uploads':False,'stages':[]}
def event(name,**kw):
 row={'phase':name,'elapsed_s':round(time.monotonic()-t0,2),'max_rss_mib':round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024,1),**kw};report['stages'].append(row)
 (out/'inspection.tmp').write_text(json.dumps(report,ensure_ascii=False,indent=2));os.replace(out/'inspection.tmp',out/'inspection.json');print(json.dumps(row,ensure_ascii=False),flush=True)
def label_id(l):
 s=TCollection_AsciiString();TDF_Tool.Entry_s(l,s);return s.ToCString()
def label_name(l):
 a=TDataStd_Name()
 return a.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(),a) else ''
def count(s,typ):
 n=0;e=TopExp_Explorer(s,typ)
 while e.More():n+=1;e.Next()
 return n
h=hashlib.sha256();counts=collections.Counter()
with p.open('rb') as f:
 for line in f:
  h.update(line);m=re.match(rb'#\d+\s*=\s*([A-Z_0-9]+)',line)
  if m:counts[m[1].decode('ascii')]+=1
report['sha256']=h.hexdigest();report['STEP_entity_counts']=dict(counts);event('source_scanned',entities=sum(counts.values()),assembly_links=counts['NEXT_ASSEMBLY_USAGE_OCCURRENCE'],color_definitions=counts['COLOUR_RGB'])
app=XCAFApp_Application.GetApplication_s();BinXCAFDrivers.DefineFormat_s(app)
doc=TDocStd_Document(TCollection_ExtendedString('BinXCAF'));app.NewDocument(TCollection_ExtendedString('BinXCAF'),doc)
r=STEPCAFControl_Reader();r.SetColorMode(True);r.SetNameMode(True);r.SetLayerMode(True)
event('read_started');status=r.ReadFile(str(p));report['read_status']=str(status);event('read_finished',status=str(status))
if status!=IFSelect_RetDone:raise RuntimeError('STEP ReadFile failed')
lengths,angles,solidangles=(TColStd_SequenceOfAsciiString() for _ in range(3));r.Reader().FileUnits(lengths,angles,solidangles)
report['file_units']={'length':[lengths.Value(i).ToCString() for i in range(1,lengths.Length()+1)],'angle':[angles.Value(i).ToCString() for i in range(1,angles.Length()+1)]}
report['roots_for_transfer']=r.Reader().NbRootsForTransfer();event('transfer_started',units=report['file_units'])
if not r.Transfer(doc):raise RuntimeError('STEP Transfer failed')
event('transfer_finished')
shape_tool=XCAFDoc_DocumentTool.ShapeTool_s(doc.Main());roots=TDF_LabelSequence();shape_tool.GetFreeShapes(roots)
report['root_count']=roots.Length();report['roots']=[]
box=Bnd_Box()
for i in range(1,roots.Length()+1):
 l=roots.Value(i);s=shape_tool.GetShape_s(l)
 report['roots'].append({'id':label_id(l),'name':label_name(l),'null':s.IsNull(),'solids':count(s,TopAbs_SOLID),'faces':count(s,TopAbs_FACE)})
 if not s.IsNull():BRepBndLib.Add_s(s,box,False)
if box.IsVoid():raise RuntimeError('Imported assembly has no bounds')
b=box.Get();report['bounds_mm']={'min':list(b[:3]),'max':list(b[3:]),'size':[b[i+3]-b[i] for i in range(3)]}
labels=TDF_LabelSequence();shape_tool.GetShapes(labels);definitions=[]
for i in range(1,labels.Length()+1):
 l=labels.Value(i)
 if not shape_tool.IsReference_s(l):definitions.append({'id':label_id(l),'name':label_name(l),'assembly':shape_tool.IsAssembly_s(l),'simple':shape_tool.IsSimpleShape_s(l)})
report['definition_count']=len(definitions);report['simple_definition_count']=sum(x['simple'] for x in definitions);report['assembly_definition_count']=sum(x['assembly'] for x in definitions)
(out/'definitions.json').write_text(json.dumps(definitions,ensure_ascii=False,indent=2))
event('assembly_inspected',roots=report['root_count'],simple_definitions=report['simple_definition_count'],bounds=report['bounds_mm'])
# Keep exact BRep/assembly/colors in a local checkpoint before tessellation.
event('checkpoint_started');checkpoint=out/'ENE-EA0180T.xbf';st=app.SaveAs(doc,TCollection_ExtendedString(str(checkpoint)));report['checkpoint_status']=str(st)
report['checkpoint_bytes']=checkpoint.stat().st_size if checkpoint.exists() else None
event('checkpoint_finished',status=str(st),bytes=report['checkpoint_bytes'])
report['status']='STEP_imported_exact_BRep;mesh_and_visual_review_pending';event('done')
