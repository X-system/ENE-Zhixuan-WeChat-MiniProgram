#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <vector>
struct V{float x,y,z,nx,ny,nz,r,g,b,a;};
struct P{float x,y,z;};
int main(int argc,char**argv){if(argc!=3)return 1;std::ifstream in(argv[1],std::ios::binary);uint32_t size;in.read((char*)&size,4);std::vector<V> vs(size);in.read((char*)vs.data(),size*sizeof(V));const int W=1520,H=900;std::vector<float>depth(W*H,-1e20);std::vector<uint8_t>image(W*H*3,250);float yaw=.90,pitch=.28,cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),span=5.1,scale=W/span;
 auto project=[&](V v){float x=v.x-1.65,y=v.y-1.18,z=v.z;return P{W/2+(x*cy-z*sy)*scale,H/2-(y*cp-(x*sy+z*cy)*sp)*scale,(x*sy+z*cy)*cp+y*sp};};
 auto edge=[](P a,P b,float x,float y){return (x-a.x)*(b.y-a.y)-(y-a.y)*(b.x-a.x);};
 for(size_t i=0;i+2<vs.size();i+=3){V a=vs[i],b=vs[i+1],c=vs[i+2];P p=project(a),q=project(b),r=project(c);float area=edge(p,q,r.x,r.y);if(fabs(area)<.001)continue;int xmin=std::max(0,(int)floor(std::min({p.x,q.x,r.x}))),xmax=std::min(W-1,(int)ceil(std::max({p.x,q.x,r.x}))),ymin=std::max(0,(int)floor(std::min({p.y,q.y,r.y}))),ymax=std::min(H-1,(int)ceil(std::max({p.y,q.y,r.y})));
  for(int y=ymin;y<=ymax;y++)for(int x=xmin;x<=xmax;x++){float u=edge(q,r,x+.5,y+.5)/area,v=edge(r,p,x+.5,y+.5)/area,w=1-u-v;if(u<0||v<0||w<0)continue;float z=p.z*u+q.z*v+r.z*w;int id=y*W+x;if(z<=depth[id])continue;float nx=a.nx*u+b.nx*v+c.nx*w,ny=a.ny*u+b.ny*v+c.ny*w,nz=a.nz*u+b.nz*v+c.nz*w,len=sqrt(nx*nx+ny*ny+nz*nz);if(len<.001)len=1;float ao=std::max(.65f,std::min(1.f,len));nx/=len;ny/=len;nz/=len;if(nx*sy*cp+ny*sp+nz*cy*cp<0){nx=-nx;ny=-ny;nz=-nz;}float light=(.52+.34*std::max(0.f,nx*.25f+ny*.7f+nz*.65f)+.12*std::max(0.f,ny))*ao;float col[3]={a.r*u+b.r*v+c.r*w,a.g*u+b.g*v+c.g*w,a.b*u+b.b*v+c.b*w};for(int k=0;k<3;k++)image[id*3+k]=(uint8_t)std::max(0.f,std::min(255.f,col[k]*light*255));depth[id]=z;}
 }
 std::ofstream out(argv[2],std::ios::binary);out<<"P6\n"<<W<<" "<<H<<"\n255\n";out.write((char*)image.data(),image.size());std::cout<<"Rendered "<<size/3<<" original CAD triangles\n";}
