import sys
import json
from pathlib import Path
from OCP.XCAFApp import XCAFApp_Application
from OCP.BinXCAFDrivers import BinXCAFDrivers
from OCP.TCollection import TCollection_ExtendedString,TCollection_AsciiString
from OCP.TDF import TDF_LabelSequence,TDF_Label,TDF_Tool
from OCP.TDataStd import TDataStd_Name
from OCP.XCAFDoc import XCAFDoc_DocumentTool
p=Path(sys.argv[1]).resolve();app=XCAFApp_Application.GetApplication_s();BinXCAFDrivers.DefineFormat_s(app);doc=app.Retrieve(TCollection_ExtendedString(str(p.parent)),TCollection_ExtendedString(p.name));st=XCAFDoc_DocumentTool.ShapeTool_s(doc.Main());labs=TDF_LabelSequence();st.GetShapes(labs)
def name(l):
 a=TDataStd_Name();return a.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(),a) else ''
def id(l):
 s=TCollection_AsciiString();TDF_Tool.Entry_s(l,s);return s.ToCString()
rows=[]
for i in range(1,labs.Length()+1):
 l=labs.Value(i)
 if not st.IsAssembly_s(l):continue
 children=TDF_LabelSequence();st.GetComponents_s(l,children,False)
 for k in range(1,children.Length()+1):
  c=children.Value(k);ref=TDF_Label()
  if st.GetReferredShape_s(c,ref):rows.append({'instance_name':name(c),'instance_label':id(c),'parent_product':name(l),'product_name':name(ref),'product_label':id(ref),'is_assembly':st.IsAssembly_s(ref)})
out=Path(sys.argv[2]);out.write_text(json.dumps(rows,ensure_ascii=False,indent=2));print('INSTANCES',len(rows));print('TOP',[x for x in rows if x['parent_product']=='ENE-EA0180T 整机'])
