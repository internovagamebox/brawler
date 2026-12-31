"""Turns the genie and his lamp from Tripo3D (GLBs, looking along +z) into site/parts/genie.js: python3 -I tools/genie.py <genie.glb> <lamp.glb>
Bones are placed by hand from the front view, as for the goddess. The lamp is thinned out: it is only as big as a hand."""
import sys,json,struct,io,base64,numpy as np
from PIL import Image
import scipy.sparse as sp, fast_simplification
def load(path,px):
    raw=open(path,'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; t={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
        return np.frombuffer(B,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
    p=j['meshes'][0]['primitives'][0]; A=p['attributes']; q=acc(A['POSITION']).astype(float); uv=acc(A['TEXCOORD_0']).astype(float); f=acc(p['indices']).reshape(-1,3).astype(int); q=np.c_[q[:,0],q[:,1]-q[:,1].min(),q[:,2]]
    im=j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v=j['bufferViews'][im['bufferView']]; b_=io.BytesIO(); Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB').resize((px,px),Image.LANCZOS).save(b_,'WEBP',quality=74)
    return q,uv,f,'data:image/webp;base64,'+base64.b64encode(b_.getvalue()).decode()
def normals(key,wf):
    fn=np.cross(key[wf[:,1]]-key[wf[:,0]],key[wf[:,2]]-key[wf[:,0]]); N=np.zeros((len(key),3)); [np.add.at(N,wf[:,k],fn) for k in range(3)]; return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-9)
q,uv,f,tex=load(sys.argv[1],512)
key,inv=np.unique(np.round(q,5),axis=0,return_inverse=True); inv=inv.ravel(); m=len(key); wf=inv[f]; wf=wf[(wf[:,0]!=wf[:,1])&(wf[:,1]!=wf[:,2])&(wf[:,0]!=wf[:,2])]; N=normals(key,wf)
x,y,z=key.T; mid=lambda a,b,w=.12:float(np.median(z[(y>a)&(y<b)&(np.abs(x)<w)])); Z=0.; za=float(np.median(z[(np.abs(x)>.22)&(y>.5)&(y<.75)])); print('chest',mid(.6,.75),'head',mid(.80,.88,.06),'tail',mid(.1,.3),'arm z',round(za,3))
bones=[('hips','',0,.47,Z),('waist','hips',0,.53,Z),('chest','waist',0,.61,Z),('neck','chest',0,.77,Z),('head','neck',0,.80,.02),('k1','hips',0,.38,Z),('k2','k1',.01,.28,Z),('k3','k2',0,.18,Z),('k4','k3',-.02,.09,Z)]
for s,k in (('L',1),('R',-1)): bones+=[('a'+s,'chest',k*.160,.700,za),('b'+s,'a'+s,k*.255,.585,za),('c'+s,'b'+s,k*.375,.480,za)]
names=[b[0] for b in bones]; I=names.index; Wt=np.zeros((m,len(bones)))
col=[('k4',.05),('k3',.135),('k2',.23),('k1',.33),('hips',.45),('waist',.54),('chest',.68),('neck',.785),('head',.83)]; hs=np.array([h for _,h in col])
for i,(n,h) in enumerate(col):
    lo=hs[i-1] if i else -1; hi=hs[i+1] if i+1<len(hs) else 2; Wt[:,I(n)]=np.clip(np.where(y<h,(y-lo)/(h-lo),(hi-y)/(hi-h)),0,1)
Wt[y>.80]=0; Wt[y>.80,I('head')]=1
for s,k in (('L',1),('R',-1)): # along the arm: from the shoulder down and out
    X=x*k; A=np.array([.160,.700]); E_=np.array([.255,.585]); H=np.array([.375,.480]); P=np.c_[X,y]
    u1=(E_-A)/np.linalg.norm(E_-A); u2=(H-E_)/np.linalg.norm(H-E_); l1=np.linalg.norm(E_-A); l2=np.linalg.norm(H-E_); t1=(P-A)@u1/l1; t2=(P-E_)@u2/l2; off=np.abs((P-A)@np.array([-u1[1],u1[0]]))
    edge=.150-np.clip((.62-y)/.1,0,1)*.0; on=(X>.125)&(y>.34)&(y<.80); on&=~((X<.165)&(y<.60))&~((X<.200)&(y<.52)) # the vest and sash hang beside the arm
    a=np.clip((X-.125)/.055,0,1); a=np.where(t1>.45,1,a); e=np.clip((t2+.15)/.30,0,1); h=np.clip((t2-.90)/.16,0,1); w_=np.zeros((m,len(bones))); w_[:,I('chest')]=1-a; w_[:,I('a'+s)]=a*(1-e); w_[:,I('b'+s)]=a*e*(1-h); w_[:,I('c'+s)]=a*e*h; Wt[on]=w_[on]
Wt/=Wt.sum(1,keepdims=True)
e=np.vstack([wf[:,[0,1]],wf[:,[1,2]],wf[:,[2,0]]]); G=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(m,m)).tocsr(); G.data[:]=1; G=sp.diags(1/np.maximum(1,np.asarray(G.sum(1)).ravel()))@G
for _ in range(3): Wt=.5*Wt+.5*(G@Wt)
o=np.argsort(-Wt,1)[:,:4]; ww=np.take_along_axis(Wt,o,1); ww/=ww.sum(1,keepdims=True); bw=np.round(ww*255).astype(int); bw[:,0]+=255-bw.sum(1)
fl=np.maximum(np.clip((.40-y)/.30,0,1),np.clip((y-.845)/.06,0,1)*np.clip((.045-z)/.05,0,1)) # what is flame: the tail, more towards its end, and the hair behind the crown
E=lambda a,t:base64.b64encode(np.asarray(a).astype(t).tobytes()).decode(); K=32000
d=dict(k=K,bones=[[n,p_,round(a,4),round(b,4),round(c,4)] for n,p_,a,b,c in bones],p=E(np.round(q*K),'<i2'),n=E(np.round(N[inv]*127),'i1'),uv=E(np.clip(np.round(uv*65535),0,65535),'<u2'),bi=E(o[inv],'u1'),bw=E(bw[inv],'u1'),a=E(np.round(fl[inv]*255),'u1'),f=E(f,'<u2'),tex=tex)
# the lamp: thinned out as a whole, each point then takes the picture from the nearest old point
lq,luv,lf,lt=load(sys.argv[2],128); lk,li=np.unique(np.round(lq,5),axis=0,return_inverse=True); li=li.ravel(); lw=li[lf]; lw=lw[(lw[:,0]!=lw[:,1])&(lw[:,1]!=lw[:,2])&(lw[:,0]!=lw[:,2])]
sv,sf=fast_simplification.simplify(lk.astype('f4'),lw.astype('i4'),target_reduction=1-1500/len(lw)); from scipy.spatial import cKDTree
sv=sv.astype(float); sf=sf.astype(int); nn=cKDTree(lq).query(sv)[1]; d['lamp']=dict(p=E(np.round((sv-[.1,.2,0])*K),'<i2'),n=E(np.round(normals(sv,sf)*127),'i1'),uv=E(np.round(np.clip(luv[nn],0,1)*65535),'<u2'),f=E(sf,'<u2'),tex=lt)
s='// Made by tools/genie.py from the owner\'s own Tripo3D models. Don\'t edit by hand.\nexport default '+json.dumps(d,separators=(',',':'))+';\n'; open('site/parts/genie.js','w').write(s); print(m,'points',len(f),'triangles; lamp',len(sf),'triangles;',len(s)//1024,'KB')
