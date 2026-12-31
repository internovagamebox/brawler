"""Turns the horned lion from Tripo3D (a GLB, looking along -x) into site/parts/beast.js: python3 -I tools/lion.py <model.glb>
It looks along +z here. Bones are placed by hand from the side view; every point takes the bones it lies nearest to, smoothed over the skin. The colour picture becomes one grey picture: dark coat, pale flame."""
import sys,json,struct,io,base64,numpy as np
from PIL import Image
import scipy.sparse as sp
raw=open(sys.argv[1],'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; t={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(B,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
p=j['meshes'][0]['primitives'][0]; A=p['attributes']; q=acc(A['POSITION']).astype(float); uv=acc(A['TEXCOORD_0']).astype(float); f=acc(p['indices']).reshape(-1,3).astype(int)
q=np.c_[q[:,2],q[:,1]-q[:,1].min(),-q[:,0]]
im=j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v=j['bufferViews'][im['bufferView']]; tex=Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB')
T=np.asarray(tex).astype(float); red=T[...,0]/np.maximum(1,T[...,2]); pale=np.clip((red-.66)/(.86-.66),0,1); g=Image.fromarray((pale*255).astype('u1')).resize((256,256),Image.LANCZOS); b_=io.BytesIO(); g.convert('RGB').save(b_,'WEBP',quality=70)
h,w=pale.shape; pv=pale[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]
# points that lie on one another are one
key,inv=np.unique(np.round(q,5),axis=0,return_inverse=True); inv=inv.ravel(); m=len(key); wf=inv[f]; wf=wf[(wf[:,0]!=wf[:,1])&(wf[:,1]!=wf[:,2])&(wf[:,0]!=wf[:,2])]
fn=np.cross(key[wf[:,1]]-key[wf[:,0]],key[wf[:,2]]-key[wf[:,0]]); N=np.zeros((m,3)); [np.add.at(N,wf[:,k],fn) for k in range(3)]; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
pm=np.zeros(m); np.maximum.at(pm,inv,pv)
X=.112
bones=[('hips','',0,.33,-.16),('spine','hips',0,.34,-.02),('chest','spine',0,.34,.12),('neck','chest',0,.42,.23),('head','neck',0,.43,.34),('t1','hips',0,.34,-.27),('t2','t1',0,.27,-.33),('t3','t2',0,.235,-.41),('t4','t3',0,.30,-.46)]
for s,k in (('L',1),('R',-1)): bones+=[('fa'+s,'chest',k*X,.29,.15),('fb'+s,'fa'+s,k*X*1.05,.175,.135),('fc'+s,'fb'+s,k*X*1.15,.065,.155),('ba'+s,'hips',k*X*.9,.29,-.21),('bb'+s,'ba'+s,k*X,.175,-.19),('bc'+s,'bb'+s,k*X*1.05,.125,-.30),('bd'+s,'bc'+s,k*X*1.15,.045,-.285)]
at={b[0]:np.array(b[2:]) for b in bones}; ends=dict(hips='spine',spine='chest',chest=(0,.38,.20),neck=(0,.45,.32),head=(0,.38,.45),t1='t2',t2='t3',t3='t4',t4=(0,.40,-.46))
for s,k in (('L',1),('R',-1)): ends.update({'fa'+s:'fb'+s,'fb'+s:'fc'+s,'fc'+s:(k*X*1.3,.02,.23),'ba'+s:'bb'+s,'bb'+s:'bc'+s,'bc'+s:'bd'+s,'bd'+s:(k*X*1.3,.02,-.22)})
names=[b[0] for b in bones]; Wt=np.zeros((m,len(bones))); x,y,z=key.T
rad=dict(hips=.13,spine=.12,chest=.15,neck=.13,head=.12)
for i,n in enumerate(names):
    a=at[n]; b=at[ends[n]] if isinstance(ends[n],str) else np.array(ends[n]); d=b-a; t=np.clip(((key-a)@d)/(d@d),0,1); D=np.linalg.norm(key-a-t[:,None]*d,axis=1); D=np.maximum(.008,D-rad.get(n,.045 if n[0]!='t' else .02)*.8)
    ok=np.ones(m,bool)
    if n[-1] in 'LR' and n[0] in 'fb': ok&=(x*(1 if n[-1]=='L' else -1)>.012)&(y<(.27 if n[1]=='a' else .23))
    if n[0]=='f': ok&=(z>0)&(z<.30)
    if n[0]=='b': ok&=z<-.09
    if n[0]=='t': ok&=(z<-.262)&(y>.20)&(np.abs(x)<.07)
    if n in('neck','head'): ok&=(z>-.12)&(y>.26)
    if n=='head': ok&=z>.24
    Wt[ok,i]=1/D[ok]**3
tail=(z<-.30)&(y>.20)&(np.abs(x)<.07); Wt[np.ix_(tail,[i for i,n in enumerate(names) if n[0]!='t'])]=0
low=y<.15; Wt[np.ix_(low,[names.index(n) for n in ('hips','spine','chest','neck','head')])]=0
mane=(pm>.5)&(y>.41)&(z>-.12)&(z<.29); Wt[mane]=0; k_=np.clip((z+.10)/.30,0,1)[mane]; Wt[mane,names.index('neck')]=k_*.8+.1; Wt[mane,names.index('chest')]=1-k_*.8-.1 # the flames ride on the neck, looser towards the back
front=(z>.35)&(y>.26); Wt[front]=0; Wt[front,names.index('head')]=1
Wt/=Wt.sum(1,keepdims=True)
e=np.vstack([wf[:,[0,1]],wf[:,[1,2]],wf[:,[2,0]]]); G=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(m,m)).tocsr(); G.data[:]=1; G=sp.diags(1/np.maximum(1,np.asarray(G.sum(1)).ravel()))@G
for _ in range(5): Wt=.5*Wt+.5*(G@Wt)
o=np.argsort(-Wt,1)[:,:4]; ww=np.take_along_axis(Wt,o,1); ww/=ww.sum(1,keepdims=True); bw=np.round(ww*255).astype(int); bw[:,0]+=255-bw.sum(1)
fl=np.clip((pm-.4)/.5,0,1)*np.maximum(np.clip((y-.40)/.12,0,1)*np.clip((.33-z)/.10,0,1)*np.clip(.35+(-z+.25)*1.6,0,1),np.clip((-z-.40)/.05,0,1)) # what flickers: the mane, more towards its tips, and the end of the tail
E=lambda a,t:base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
assert np.abs(q).max()*48000<32767, 'too big for the number format: points would wrap round'
d=dict(bones=[[n,p_,round(a,4),round(b,4),round(c,4)] for n,p_,a,b,c in bones],p=E(np.round(q*48000),'<i2'),n=E(np.round(N[inv]*127),'i1'),uv=E(np.clip(np.round(uv*65535),0,65535),'<u2'),bi=E(o[inv],'u1'),bw=E(bw[inv],'u1'),a=E(np.round(fl[inv]*255),'u1'),f=E(f,'<u2'),tex='data:image/webp;base64,'+base64.b64encode(b_.getvalue()).decode())
s='// Made by tools/lion.py from the owner\'s own Tripo3D model. Don\'t edit by hand.\nexport default '+json.dumps(d,separators=(',',':'))+';\n'; open('site/parts/beast.js','w').write(s); print(m,'points',len(f),'triangles',len(s)//1024,'KB; mane',mane.sum())
