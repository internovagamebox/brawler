"""Makes a heavy Tripo model light: python3 tools/slim.py <hero> <heavy.glb> <light.glb> [triangles=14000] [picture=1024]
Joins its points, thins the shape, lays it out flat afresh, and paints the heavy model's colours and fine surface into the new pictures.
Needs pip xatlas, numpy, scipy, pillow, and npm meshoptimizer on NODE_PATH."""
import sys,json,struct,io,subprocess,os,tempfile,numpy as np,xatlas
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt as edt
# Per fighter, in the game's own measure (size, up, forward turn the model's into it): 'coat' cuts a coat from the legs it touches, 'eyes' are painted afresh, 'sharp' gives the face more of the picture.
NOTES={'orbit':dict(place=(2.395,.007,-.04),coat=(.96,.40),sharp=((0,1.75,.09),.13,3.),eyes=dict(at=[(-.0425,1.7445),(.0425,1.7445)],iris='#35c8ff'))}
hero,src,out,*o=sys.argv[1:]; note=NOTES.get(hero,{}); k_,u_,z_=note.get('place',(1,0,0)); game=lambda p:p*k_+[0,u_,z_]; want=int(o[0]) if o else 14000; S=int(o[1]) if len(o)>1 else 1024
raw=open(src,'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; t={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(B,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
p=j['meshes'][0]['primitives'][0]; q,uv,f=acc(p['attributes']['POSITION']).astype(float),acc(p['attributes']['TEXCOORD_0']).astype(float),acc(p['indices']).reshape(-1,3).astype(int)
t=j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']; v=j['bufferViews'][j['images'][j['textures'][t]['source']]['bufferView']]; pic=np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB')).astype(float)/255
h,w=pic.shape[:2]; x=np.clip(uv[:,0]*w-.5,0,w-1.001); y=np.clip(uv[:,1]*h-.5,0,h-1.001); i,k=x.astype(int),y.astype(int); a,b=(x-i)[:,None],(y-k)[:,None]; col=(pic[k,i]*(1-a)+pic[k,i+1]*a)*(1-b)+(pic[k+1,i]*(1-a)+pic[k+1,i+1]*a)*b
key,inv=np.unique(np.round(q,6),axis=0,return_inverse=True); inv=inv.ravel(); f=inv[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; m=len(key); c=np.zeros((m,3)); np.add.at(c,inv,col); c/=np.bincount(inv)[:,None]
def normals(P,F):
    g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); n=np.zeros_like(P); [np.add.at(n,F[:,i],g) for i in range(3)]; return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
n=normals(key,f); is_coat=np.zeros(m,bool)
if 'coat' in note: # the cheapest cut between the hem and the boots runs through the few places where the coat touches a leg
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc,maximum_flow,breadth_first_order
    g=game(key); top,hem=note['coat']; part=lambda ok:cc(sp.coo_matrix((np.ones(2*ok.sum()),np.vstack([f[ok][:,:2],f[ok][:,1:]]).T),(m,m)),directed=False)[1]; low=(g[f][:,:,1]<hem).all(1); l=part(low); hemq=l==l[np.argmax(np.where(g[:,1]<hem,np.abs(g[:,0]),0))]; big=np.bincount(l)[l]>500; coat=hemq&(g[:,1]>.32)&(g[:,1]<hem); leg=big&~hemq&(g[:,1]<.25)
    rim=(g[:,1]>.45)&(g[:,1]<top); a_=np.arctan2(g[:,0],g[:,2]+.02); r_=np.hypot(g[:,0],g[:,2]+.02); cell=(np.floor((a_+4)/.06)*1000+np.floor(g[:,1]/.02)).astype(int); far={}; [far.__setitem__(c_,max(far.get(c_,0),x)) for c_,x in zip(cell[rim],r_[rim])]; coat|=rim&(np.abs(a_)>1.1)&(r_>np.array([far.get(c_,9) for c_ in cell])-.006); leg|=(g[:,1]>.80)&(g[:,1]<top)&(np.abs(g[:,0])<.10)&(g[:,2]>0)
    ids=np.where(g[:,1]<top)[0]; re=np.full(m,-1); re[ids]=np.arange(len(ids)); e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); e=np.unique(np.sort(e,1),axis=0); e=e[(re[e]>=0).all(1)]; bend=((key[e[:,1]]-key[e[:,0]])*(n[e[:,1]]-n[e[:,0]])).sum(1)/np.linalg.norm(key[e[:,1]]-key[e[:,0]],axis=1); cap=np.where(bend<-.15,2,12); N0=len(ids); a,b=re[e[:,0]],re[e[:,1]]; cs,ls=re[np.where(coat&~leg&(re>=0))[0]],re[np.where(leg&(re>=0))[0]]
    gr=sp.csr_matrix((np.r_[cap,cap,np.full(len(cs)+len(ls),10**6)].astype('i4'),(np.r_[a,b,np.full(len(cs),N0),ls],np.r_[b,a,cs,np.full(len(ls),N0+1)])),(N0+2,N0+2)); fl=maximum_flow(gr,N0,N0+1); rest=gr-fl.flow; rest.data=np.maximum(rest.data,0); rest.eliminate_zeros(); reach=breadth_first_order(rest,N0,return_predecessors=False); reach=reach[reach<N0]; is_coat[ids[reach]]=True
    mix=is_coat[f]; torn=mix.any(1)&~mix.all(1)&(g[f][:,:,1]<top-.004).all(1); f=f[~torn]; l=part(np.ones(len(f),bool)); sz=np.bincount(l)[l]; f=f[sz[f[:,0]]>200]; print('coat points',is_coat.sum(),'cut',fl.flow_value,'triangles cut',torn.sum())
d=tempfile.mkdtemp(); A,Z=d+'/a',d+'/z'; open(A,'wb').write(key.astype('<f4').tobytes()+np.hstack([n,c]).astype('<f4').tobytes()+f.astype('<u4').tobytes())
print(subprocess.run(['node',os.path.dirname(os.path.abspath(__file__))+'/slim.mjs',A,Z,str(m),str(len(f)),str(want)],capture_output=True,text=True)); g=np.fromfile(Z,'<u4').reshape(-1,3).astype(int)
use=np.unique(g); re=np.zeros(m,int); re[use]=np.arange(len(use)); g=re[g]; P=key[use]; N=normals(P,g); mine=is_coat[use]
at=xatlas.Atlas(); V=P
if 'sharp' in note: c_,R_,x_=note['sharp']; g_=game(P)-c_; r_=np.linalg.norm(g_,axis=1,keepdims=True); V=P+(x_-1)*np.clip(1-(r_/R_)**4,0,1)*g_/k_ # only for laying the picture out: the face as if it were larger
at.add_mesh(V.astype('f4'),g.astype('u4'),N.astype('f4')); co=xatlas.ChartOptions(); co.max_cost=4; po=xatlas.PackOptions(); po.resolution=S; po.padding=4; po.bilinear=True; at.generate(co,po); vm,F,U=at[0]; vm=vm.astype(int); F=F.astype(int); P,N=P[vm],N[vm]; mine=mine[vm]; print('points',len(P),'triangles',len(F),'charts',at.chart_count,'filled',round(at.utilization,2))
# where on the body every spot of the new picture lies
where=np.zeros((S,S,3)); face=np.zeros((S,S,3)); on=np.zeros((S,S),bool); X=U*S-.5; TT,BB=np.zeros((S,S,3)),np.zeros((S,S,3))
for t in F:
    (x0,y0),(x1,y1),(x2,y2)=X[t]; D=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
    if abs(D)<1e-9: continue
    a0,a1=max(int(min(x0,x1,x2))-1,0),min(int(max(x0,x1,x2))+2,S); b0,b1=max(int(min(y0,y1,y2))-1,0),min(int(max(y0,y1,y2))+2,S); yy,xx=np.mgrid[b0:b1,a0:a1]
    w1=((xx-x0)*(y2-y0)-(x2-x0)*(yy-y0))/D; w2=((x1-x0)*(yy-y0)-(xx-x0)*(y1-y0))/D; w0=1-w1-w2; e=-.75/np.sqrt(abs(D)+1); ok=(w0>=e)&(w1>=e)&(w2>=e); inside=(w0>=0)&(w1>=0)&(w2>=0); ok&=~on[b0:b1,a0:a1]|inside
    W=np.stack([w0,w1,w2],-1)[ok]; r,s=yy[ok],xx[ok]; where[r,s]=W@P[t]; nn=W@N[t]; nn/=np.linalg.norm(nn,axis=1,keepdims=True); face[r,s]=nn; on[r,s]=1
    e1,e2=P[t[1]]-P[t[0]],P[t[2]]-P[t[0]]; fn=np.cross(e1,e2); fn/=np.linalg.norm(fn)+1e-12; gu=(np.cross(e2,fn)*(x1-x0)+np.cross(fn,e1)*(x2-x0)); gv=(np.cross(e2,fn)*(y1-y0)+np.cross(fn,e1)*(y2-y0)); z=max(np.linalg.norm(gu),np.linalg.norm(gv),1e-12); TT[r,s]=gu/z; BB[r,s]=gv/z
r=.004; T=cKDTree(np.hstack([key,n*r])); dist,ix=T.query(np.hstack([where[on],face[on]*r]),k=5,workers=-1); W=1/(dist+.0004)**2; W/=W.sum(1,keepdims=True); hc=(c[ix]*W[...,None]).sum(1); hn=(n[ix]*W[...,None]).sum(1); hn/=np.linalg.norm(hn,axis=1,keepdims=True)
tn=np.stack([(hn*TT[on]).sum(1),-(hn*BB[on]).sum(1),np.maximum((hn*face[on]).sum(1),.15)],1); tn/=np.linalg.norm(tn,axis=1,keepdims=True)
C=np.zeros((S,S,3)); M=np.zeros((S,S,3)); C[on]=hc; M[on]=tn*.5+.5; 
if 'eyes' in note: # Tripo's eyes are a few blurred spots: draw them, seen from the front
    from PIL import ImageDraw
    Z_=16000; e_=note['eyes']; mx=.075; cy=np.mean([y for x,y in e_['at']]); sz_=(int(mx*2*Z_),int(.05*Z_)); pic_=Image.new('RGBA',sz_,(0,0,0,0)); dr=ImageDraw.Draw(pic_)
    for ex,ey in e_['at']:
        g=1 if ex>0 else -1; X_,Y_=(ex+mx)*Z_,(cy+.025-ey)*Z_; pt=lambda q:[(X_+g*a*Z_/1000,Y_-b*Z_/1000) for a,b in q]
        dr.polygon(pt([(-25,-7),(-24,1),(-12,4),(0,7.5),(14,11.5),(25,13),(26,-4),(14,-11),(-8,-12)]),fill='#8d5f49'); dr.polygon(pt([(-22,-3),(-10,3.5),(0,7),(12,10.5),(23,12.5),(19,1),(11,-6),(-1,-8.5),(-13,-7)]),fill='#120c14'); eye=[(-18,-3),(-9,1),(0,4),(10,6.5),(18,8),(15,0),(9,-4.5),(-1,-6.8),(-11,-6)]; dr.polygon(pt(eye),fill='#eef7ff')
        lay=Image.new('RGBA',sz_,(0,0,0,0)); d2=ImageDraw.Draw(lay); b_=lambda r,x=0,y=0:[X_+(g*x-r)*Z_/1000,Y_-(y+r)*Z_/1000,X_+(g*x+r)*Z_/1000,Y_-(y-r)*Z_/1000]; d2.ellipse(b_(8.2,1,-.5),fill='#0b3f86'); d2.ellipse(b_(7,1,-.5),fill=e_['iris']); d2.ellipse(b_(3.2,1,-.2),fill='#06122c'); d2.ellipse([X_-5*Z_/1000,Y_-4.4*Z_/1000,X_-1.4*Z_/1000,Y_-.8*Z_/1000],fill='white')
        cutm=Image.new('L',sz_,0); ImageDraw.Draw(cutm).polygon(pt(eye),fill=255); pic_.paste(lay,(0,0),Image.fromarray(np.minimum(np.asarray(cutm),np.asarray(lay.getchannel('A')))))
        dr.polygon(pt([(-29,-1),(-23,1.5),(-10,8),(2,13),(16,17.5),(30,20.5),(29,25),(14,23.5),(0,19),(-13,12.5),(-27,6)]),fill='#1b1016')
    from PIL import ImageFilter
    pic_=np.asarray(pic_.filter(ImageFilter.GaussianBlur(8))).astype(float)/255; w_=game(where); fr=on&(face[...,2]>.15)&(w_[...,2]>.02)&(np.abs(w_[...,0])<mx-.001)&(np.abs(w_[...,1]-cy)<.0245)&(C.max(2)>-1); g=w_[fr]; xi=((g[:,0]+mx)*Z_).astype(int).clip(0,sz_[0]-1); yi=((cy+.025-g[:,1])*Z_).astype(int).clip(0,sz_[1]-1); px=pic_[yi,xi]; veil=C[fr].max(1)<.22; veil&=g[:,1]<cy-.004; al=px[:,3:]*(~veil)[:,None]; C[fr]=C[fr]*(1-al)+px[:,:3]*al
nr=edt(~on,return_distances=False,return_indices=True); C,M=C[nr[0],nr[1]],M[nr[0],nr[1]]
def png(a): b=io.BytesIO(); Image.fromarray(np.round(np.clip(a,0,1)*255).astype('u1')).save(b,'PNG'); return b.getvalue()
parts=[P.astype('<f4').tobytes(),N.astype('<f4').tobytes(),U.astype('<f4').tobytes(),F.astype('<u4').tobytes(),png(C),png(M)]; bv=[]; blob=b''
for q_ in parts: bv.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(q_))); blob+=q_+b'\0'*(-len(q_)%4)
J=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],accessors=[dict(bufferView=0,componentType=5126,count=len(P),type='VEC3',min=P.min(0).tolist(),max=P.max(0).tolist()),dict(bufferView=1,componentType=5126,count=len(P),type='VEC3'),dict(bufferView=2,componentType=5126,count=len(P),type='VEC2'),dict(bufferView=3,componentType=5125,count=F.size,type='SCALAR')],materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0),normalTexture=dict(index=1))],textures=[dict(source=0),dict(source=1)],images=[dict(bufferView=4,mimeType='image/png'),dict(bufferView=5,mimeType='image/png')],bufferViews=bv,extras=dict(coat=np.where(mine)[0].tolist()),buffers=[dict(byteLength=len(blob))])
s=json.dumps(J).encode(); s+=b' '*(-len(s)%4); open(out,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(s)+len(blob))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(blob),b'BIN\0')+blob); print(out,os.path.getsize(out)//1024,'KB')
