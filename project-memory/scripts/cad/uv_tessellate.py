"""Fallback tessellation of a trimmed CAD surface, with geometric area/error checks."""
import math,numpy as np,mapbox_earcut as earcut
from shapely.geometry import Polygon
from shapely import make_valid
from OCP.BRepTools import BRepTools,BRepTools_WireExplorer
from OCP.BRepAdaptor import BRepAdaptor_Curve2d,BRepAdaptor_Surface
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_WIRE,TopAbs_REVERSED
from OCP.TopoDS import TopoDS
from OCP.BRep import BRep_Tool,BRep_Builder
from OCP.Poly import Poly_Triangulation,Poly_Triangle
from OCP.gp import gp_Pnt,gp_Pnt2d
from OCP.BRepLib import BRepLib_ToolTriangulatedShape
from OCP.BRepGProp import BRepGProp
from OCP.GProp import GProp_GProps

def tessellate_trimmed_face(face,tolerance=.02,boundary_tolerance=.01):
 surf=BRepAdaptor_Surface(face);outer=BRepTools.OuterWire_s(face);loops=[];closure=[]
 def xyz(uv):
  p=surf.Value(float(uv[0]),float(uv[1]));return np.array([p.X(),p.Y(),p.Z()])
 def curve_uv(curve,t):
  p=curve.Value(t);return np.array([p.X(),p.Y()])
 def sample(curve,a,b,depth=0):
  ua,ub=curve_uv(curve,a),curve_uv(curve,b);pa,pb=xyz(ua),xyz(ub);checks=[]
  for r in [.25,.5,.75]:checks.append(np.linalg.norm(xyz(curve_uv(curve,a+(b-a)*r))-(pa*(1-r)+pb*r)))
  if depth<12 and (max(checks)>boundary_tolerance or np.linalg.norm(pb-pa)>5):
   m=(a+b)/2;return sample(curve,a,m,depth+1)[:-1]+sample(curve,m,b,depth+1)
  return [ua,ub]
 we=TopExp_Explorer(face,TopAbs_WIRE)
 while we.More():
  wire=TopoDS.Wire_s(we.Current());ex=BRepTools_WireExplorer(wire,face);pts=[]
  while ex.More():
   edge=ex.Current();c=BRepAdaptor_Curve2d(edge,face);a,b=c.FirstParameter(),c.LastParameter()
   if edge.Orientation()==TopAbs_REVERSED:a,b=b,a
   vals=sample(c,a,b)
   if pts:closure.append(float(np.linalg.norm(pts[-1]-vals[0])))
   pts.extend(vals[:-1]);ex.Next()
  if len(pts)>=3:
   clean=[pts[0]]
   for v in pts[1:]:
    if np.linalg.norm(v-clean[-1])>1e-10:clean.append(v)
   if np.linalg.norm(clean[-1]-clean[0])<1e-10:clean.pop()
   loops.append((wire.IsSame(outer),np.array(clean)))
  we.Next()
 if not loops:raise ValueError('No trimmed boundary')
 outerpts=next(v for isouter,v in loops if isouter);holes=[v for isouter,v in loops if not isouter];poly=Polygon(outerpts,holes);was_valid=poly.is_valid
 geom=make_valid(poly) if not was_valid else poly
 polys=[]
 def collect(g):
  if g.geom_type=='Polygon':polys.append(g)
  elif hasattr(g,'geoms'):
   for child in g.geoms:collect(child)
 collect(geom)
 if not polys:raise ValueError('No valid trimmed polygon')
 vertices=[];triangles=[]
 for pg in polys:
  rings=[np.asarray(pg.exterior.coords)[:-1]]+[np.asarray(x.coords)[:-1] for x in pg.interiors];ends=np.cumsum([len(x) for x in rings]).astype(np.uint32);uv=np.concatenate(rings).astype(np.float64);idx=earcut.triangulate_float64(uv,ends).reshape(-1,3)
  offset=len(vertices);vertices.extend(uv);triangles.extend((idx+offset).tolist())
 uv=np.asarray(vertices);idx=np.asarray(triangles,dtype=np.int64)
 maxerr=0
 for depth in range(8):
  points=np.asarray([xyz(v) for v in uv]);maxerr=0.
  for a,b,c in idx:
   for i,j in [(a,b),(b,c),(c,a)]:maxerr=max(maxerr,float(np.linalg.norm(xyz((uv[i]+uv[j])/2)-(points[i]+points[j])/2)))
   mid=(uv[a]+uv[b]+uv[c])/3;maxerr=max(maxerr,float(np.linalg.norm(xyz(mid)-(points[a]+points[b]+points[c])/3)))
  if maxerr<=tolerance:break
  if len(idx)*4>400000:raise ValueError('Bounded fallback triangle budget exceeded')
  cache={tuple(v):i for i,v in enumerate(uv)};verts=list(uv);new=[]
  def midpoint(a,b):
   v=(uv[a]+uv[b])/2;k=tuple(v)
   if k not in cache:cache[k]=len(verts);verts.append(v)
   return cache[k]
  for a,b,c in idx:
   ab,bc,ca=midpoint(a,b),midpoint(b,c),midpoint(c,a);new.extend([(a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca)])
  uv=np.asarray(verts);idx=np.asarray(new,dtype=np.int64)
 else:raise ValueError('Surface refinement exceeded error budget')
 area=float(np.linalg.norm(np.cross(points[idx[:,1]]-points[idx[:,0]],points[idx[:,2]]-points[idx[:,0]]),axis=1).sum()/2);props=GProp_GProps();BRepGProp.SurfaceProperties_s(face,props);expected=props.Mass();rel=abs(area-expected)/max(expected,1e-12)
 info={'method':'adaptive_trimmed_surface_UV_earcut','trim_polygon_originally_valid':was_valid,'polygon_count':len(polys),'source_area_mm2':expected,'mesh_area_mm2':area,'relative_area_error':rel,'max_surface_chord_error_mm':maxerr,'triangles':len(idx),'vertices':len(uv),'boundary_join_metric_uv_max':max(closure or [0])}
 if rel>.01:raise ValueError('Surface area check failed: '+str(info))
 tri=Poly_Triangulation(len(uv),len(idx),True);inv=face.Location().Transformation().Inverted()
 for i,(v,p) in enumerate(zip(uv,points),1):tri.SetNode(i,gp_Pnt(*p).Transformed(inv));tri.SetUVNode(i,gp_Pnt2d(*v))
 for i,(a,b,c) in enumerate(idx,1):
  cr=np.cross(uv[b]-uv[a],uv[c]-uv[a])
  if cr<0:b,c=c,b
  tri.SetTriangle(i,Poly_Triangle(int(a)+1,int(b)+1,int(c)+1))
 BRep_Builder().UpdateFace(face,tri,True);BRepLib_ToolTriangulatedShape.ComputeNormals_s(face,tri)
 return info
