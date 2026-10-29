import json,numpy as np
from pathlib import Path
parts=json.load(open('r75-cad/parts.json'))
def ids(test):return [p['sourceMesh'] for p in parts if test(p)]
mapping={
'rods':[419,420,421,422], 'fixed':[418]+list(range(423,436)),
'moving':[312,313]+list(range(314,349))+list(range(176,217))+list(range(389,400)),
'rear':list(range(217,298))+[311,253,254,355,356,359,363],
'head':list(range(298,311))+[233],
'frontLower':[350,352,357,364], 'frontUpper':[349,354,365,366],
'rearLower':[375,388,384], 'rearUpper':[376,387,378,383],
'crossLower':[386], 'crossUpper':[385], 'kneeLower':[353,360,361], 'kneeUpper':[351,358,362],
'screw':[1038,1039,1040,1042,1043],
'barrel':[1037,1041,1069]+list(range(1044,1056))+[1111,1114],
'heaters':list(range(1056,1069)),
'feed':list(range(1070,1080)),
'drive':ids(lambda p:any('配电机预塑组件' in a for a in p['ancestors'])),
'injectionFixed':list(range(816,899))+list(range(1080,1097))+list(range(1117,1122)),
'ejectMoving':[181,314,327],
'ejectFixed':[312,313,328]+list(range(176,181))+list(range(182,217))+list(range(315,327))+list(range(329,349)),
'cabinet':list(range(0,176)),
'electrical':list(range(78,146)),
'case':list(range(796,816))+list(range(1100,1108))+list(range(1123,1130))+[130,131,132,133],
'whole':list(range(1130))}
# The source contains overlaid MA/Z variant clamp assemblies; use the coherent MA group for parameter cutaways.
for k in ['moving','rear','head','frontLower','frontUpper','rearLower','rearUpper','crossLower','crossUpper','kneeLower','kneeUpper']:
 mapping[k]=sorted(set(mapping[k]))
# Remove articulated actuator rod and head bearings from rear group to avoid duplicate transforms.
mapping['rear']=[i for i in mapping['rear'] if i not in mapping['head']]
Path('r76-cad/rig-map.json').write_text(json.dumps(mapping,separators=(',',':')))
report={k:[dict(id=i,name=parts[i]['name'],ancestors=parts[i]['ancestors'],bounds=parts[i]['bounds']) for i in v] for k,v in mapping.items() if k!='whole'}
Path('r76-cad/rig-provenance.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
# Measure the two rigid toggle-link lengths and the third-pivot offset from original CAD pin centers.
A=np.array([3.816,.7575]);M=np.array([3.2009,.805]);K=np.array([3.5502,.7826]);B=np.array([3.6427,.8261]);H=np.array([3.6435,.91]);L1=np.linalg.norm(K-M);L2=np.linalg.norm(K-A);R=np.linalg.norm(B-H)
def knee(m):
 d=m-A;dist=np.linalg.norm(d);e=d/dist;a=(L2*L2-L1*L1+dist*dist)/(2*dist);h=np.sqrt(max(0,L2*L2-a*a));return A+e*a+np.array([e[1],-e[0]])*h
for opening in [0,.05,.10,.15,.20,.25,.28]:
 m=M+np.array([opening,0]);k=knee(m);v=K-A;u=k-A;ang=np.arctan2(u[1],u[0])-np.arctan2(v[1],v[0]);c=np.cos(ang);s=np.sin(ang);b=A+np.array([[c,-s],[s,c]])@(B-A);disc=R*R-(H[1]-b[1])**2;print(opening,'knee',k.round(4),'head feasible',disc>=0,'head travel',round((b[0]+np.sqrt(max(0,disc)))-H[0],4))
