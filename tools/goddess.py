"""Turns the Storm goddess from Tripo3D (a GLB, looking along +z) into site/parts/tide.js: python3 -I tools/goddess.py <model.glb>
Bones are placed by hand from the front view; every point takes the bones it lies nearest to, smoothed over the skin. Her colours stay hers."""
import sys,json,struct,io,base64,numpy as np
from PIL import Image
import scipy.sparse as sp
raw=open(sys.argv[1],'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; t={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(B,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
p=j['meshes'][0]['primitives'][0]; A=p['attributes']; q=acc(A['POSITION']).astype(float); uv=acc(A['TEXCOORD_0']).astype(float); f=acc(p['indices']).reshape(-1,3).astype(int)
q=np.c_[q[:,0],q[:,1]-q[:,1].min(),q[:,2]]
im=j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v=j['bufferViews'][im['bufferView']]; tex=Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB')
b_=io.BytesIO(); tex.resize((512,512),Image.LANCZOS).save(b_,'WEBP',quality=72)
key,inv=np.unique(np.round(q,5),axis=0,return_inverse=True); inv=inv.ravel(); m=len(key); wf=inv[f]; wf=wf[(wf[:,0]!=wf[:,1])&(wf[:,1]!=wf[:,2])&(wf[:,0]!=wf[:,2])]
fn=np.cross(key[wf[:,1]]-key[wf[:,0]],key[wf[:,2]]-key[wf[:,0]]); N=np.zeros((m,3)); [np.add.at(N,wf[:,k],fn) for k in range(3)]; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
x,y,z=key.T; mid=lambda a,b:float(np.median(z[(y>a)&(y<b)&(np.abs(x)<.06)]))
Z=mid(.55,.75); print('middle',round(Z,3),'head',round(mid(.83,.9),3),'skirt',round(mid(.2,.4),3)); arm=(np.abs(x)>.15)&(y>.52)&(y<.75); za=float(np.median(z[arm])); print('arm z',round(za,3))
bones=[('hips','',0,.60,Z),('waist','hips',0,.655,Z),('chest','waist',0,.71,Z),('neck','chest',0,.805,Z),('head','neck',0,.84,Z),('hair','head',0,.92,Z),('k1','hips',0,.50,Z),('k2','k1',0,.37,Z),('k3','k2',0,.24,Z),('k4','k3',0,.12,Z)]
for s,k in (('L',1),('R',-1)): bones+=[('a'+s,'chest',k*.062,.765,(Z+za)/2),('b'+s,'a'+s,k*.142,.695,za),('c'+s,'b'+s,k*.210,.622,za)]
names=[b[0] for b in bones]; I=names.index; Wt=np.zeros((m,len(bones)))
# the middle: by height, softly from one bone to the next
col=[('k4',.06),('k3',.18),('k2',.305),('k1',.435),('hips',.565),('waist',.665),('chest',.755),('neck',.822),('head',.875),('hair',.965)]
hs=np.array([h for _,h in col]); 
for i,(n,h) in enumerate(col):
    lo=hs[i-1] if i else -1; hi=hs[i+1] if i+1<len(hs) else 2; Wt[:,I(n)]=np.clip(np.where(y<h,(y-lo)/(h-lo),(hi-y)/(hi-h)),0,1)
# the arms: past the shoulder, along a line that runs down and out
for s,k in (('L',1),('R',-1)):
    X=x*k; line=.765-(X-.062)*.88; on=(X>.068)&(y>line-.075)&(y<line+.075)&(y>.50); on&=~((X<.125)&(y<.645)); t=(X-.062)/(.142-.062); w_=np.zeros((m,len(bones))); t2=(X-.142)/(.210-.142)
    a=np.clip(t/.35,0,1); w_[:,I('chest')]=1-a; e=np.clip((t2+.18)/.36,0,1); h=np.clip((X-.200)/.02,0,1); w_[:,I('a'+s)]=a*(1-e); w_[:,I('b'+s)]=a*e*(1-h); w_[:,I('c'+s)]=a*e*h; Wt[on]=w_[on]
Wt/=Wt.sum(1,keepdims=True)
e=np.vstack([wf[:,[0,1]],wf[:,[1,2]],wf[:,[2,0]]]); G=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(m,m)).tocsr(); G.data[:]=1; G=sp.diags(1/np.maximum(1,np.asarray(G.sum(1)).ravel()))@G
for _ in range(3): Wt=.5*Wt+.5*(G@Wt)
o=np.argsort(-Wt,1)[:,:4]; ww=np.take_along_axis(Wt,o,1); ww/=ww.sum(1,keepdims=True); bw=np.round(ww*255).astype(int); bw[:,0]+=255-bw.sum(1)
fl=np.maximum(np.clip((.48-y)/.40,0,1),np.clip((y-.885)/.09,0,1)*np.clip((.02-z+Z+np.abs(x)*.6+.03)/.05,0,1)) # what is water: the lower skirt, more towards its end, and the hair
E=lambda a,t:base64.b64encode(np.asarray(a).astype(t).tobytes()).decode(); K=32000
assert np.abs(q).max()*K<32767, 'too big for the number format: points would wrap round'
d=dict(k=K,bones=[[n,p_,round(a,4),round(b,4),round(c,4)] for n,p_,a,b,c in bones],p=E(np.round(q*K),'<i2'),n=E(np.round(N[inv]*127),'i1'),uv=E(np.clip(np.round(uv*65535),0,65535),'<u2'),bi=E(o[inv],'u1'),bw=E(bw[inv],'u1'),a=E(np.round(fl[inv]*255),'u1'),f=E(f,'<u2'),tex='data:image/webp;base64,'+base64.b64encode(b_.getvalue()).decode())
s='// Made by tools/goddess.py from the owner\'s own Tripo3D model. Don\'t edit by hand.\nexport default '+json.dumps(d,separators=(',',':'))+';\n'; open('site/parts/tide.js','w').write(s); print(m,'points',len(f),'triangles',len(s)//1024,'KB, picture',len(b_.getvalue())//1024)
