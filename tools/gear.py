"""A weapon anyone can hold, from a Tripo model: python3 tools/gear.py <kind> <model.glb> [triangles=2400]
Stood in the game's own hand space (forward z, up y), thinned, its picture kept, saved as site/parts/gear-<kind>.js. Needs numpy, pillow, and npm meshoptimizer on NODE_PATH."""
import sys,json,struct,io,base64,subprocess,os,tempfile,numpy as np
from PIL import Image
kind,src,*o=sys.argv[1:]; want=int(o[0]) if o else 2400
# turn: the model's axes in the game's; size; move: where the hand sits; glow: pale cyan lamps get their full colour
HOLD={'gun':dict(turn=[(2,1),(1,1),(0,-1)],size=.94,move=(0,-.20,.36),slim=.68,dim=.84,lamp=1),
 # blade: thinner past this height; team: its blue parts take the holder's own colour
 'katana':dict(turn=[(2,1),(0,1),(1,1)],size=1.85,move=(0,.012,-.235),blade=(.25,.42),team=1),
 'hammer':dict(turn=[(2,1),(0,1),(1,1)],size=1.71,move=(0,0,-.28)),
 'sword':dict(turn=[(2,1),(0,1),(1,1)],size=1.88,move=(0,0,-.235),dim=.9)}
h=HOLD[kind]; raw=open(src,'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]; n={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]; return np.frombuffer(B,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
A=j['meshes'][0]['primitives'][0]; p,n,u,f=acc(A['attributes']['POSITION']),acc(A['attributes']['NORMAL']),acc(A['attributes']['TEXCOORD_0']),acc(A['indices']).reshape(-1,3).astype('<u4'); p=p.copy(); n=n.copy()
if 'blade' in h: k=p[:,1]>h['blade'][0]; p[k,2]*=h['blade'][1]; n[k,2]/=h['blade'][1]; n/=np.linalg.norm(n,axis=1,keepdims=True)
turn=lambda v:np.stack([v[:,k]*s for k,s in h['turn']],1); p=turn(p)*h['size']+h['move']; n=turn(n); p[:,0]*=h.get('slim',1); n[:,0]/=h.get('slim',1); n/=np.linalg.norm(n,axis=1,keepdims=True)
if len(f)>want: # fewer triangles, the same shape and the same picture
    d=tempfile.mkdtemp(); q=np.concatenate([n,u,np.zeros((len(u),1))],1); open(d+'/a','wb').write(p.astype('<f4').tobytes()+q.astype('<f4').tobytes()+f.tobytes()); print(subprocess.run(['node',os.path.dirname(os.path.abspath(__file__))+'/slim.mjs',d+'/a',d+'/b',str(len(p)),str(len(f)),str(want)],capture_output=True,text=True)); f=np.frombuffer(open(d+'/b','rb').read(),'<u4').reshape(-1,3)
used,g=np.unique(f,return_inverse=True); p,n,u,f=p[used],n[used],u[used],g.reshape(-1,3)
v=j['bufferViews'][j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; a=np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB').resize((512,512))).astype(float)/255
a=a*h.get('dim',1); cl=np.full(a.shape[:2],255,np.uint8)
if h.get('lamp'): k=np.clip((a[...,2]-a[...,0]-.04)/.05,0,1)[...,None]*np.clip((a[...,1]-a[...,0]-.04)/.05,0,1)[...,None]; a=a*(1-k)+k*np.array([.30,.90,1.]); print('lamps',round(float((k>.5).mean()),3))
if h.get('team'): k=np.clip(((a[...,2]-a[...,:2].max(-1))/a[...,2].clip(.01)-.35)/.12,0,1)[...,None]; v=a.max(-1,keepdims=True); g=a.mean(-1,keepdims=True); a=g*(1-k)+k*np.concatenate([v*0,v*0,(v*1.25).clip(0,1)],-1); print('team',round(float((k>.5).mean()),3))
im=Image.fromarray((a*255).round().astype(np.uint8)); im.putalpha(Image.fromarray(cl)); b=io.BytesIO(); im.save(b,'WEBP',quality=88,exact=True); E=lambda x,t:base64.b64encode(np.ascontiguousarray(x).astype(t).tobytes()).decode()
s='export default '+json.dumps(dict(kind=kind,**({'team':1} if h.get('team') else {}),p=E(np.round(p*12000),'<i2'),n=E(np.round(n*127),'i1'),uv16=E(np.round(u.clip(0,1)*65535),'<u2'),f=E(f,'<u2'),skin='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()),separators=(',',':'))+';\n'
open(f'site/parts/gear-{kind}.js','w').write(s); print(kind,len(p),'points',len(f),'triangles',len(s)//1024,'KB',p.min(0).round(3),p.max(0).round(3))
