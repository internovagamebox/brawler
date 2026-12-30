"""A treasure from a Tripo model: python3 tools/find.py ife <model.glb> [triangles=all]
Stood up, middle at 0, thinned, its picture warmed to bronze, saved as site/parts/find-<key>.js. Needs numpy, pillow, and npm meshoptimizer on NODE_PATH."""
import sys,json,struct,io,base64,subprocess,os,tempfile,numpy as np
from PIL import Image
key,src,*o=sys.argv[1:]; want=int(o[0]) if o else 10**6; TALL={'ife':1.2}[key]
raw=open(src,'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]; n={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]; return np.frombuffer(B,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
A=j['meshes'][0]['primitives'][0]; p,n,u,f=acc(A['attributes']['POSITION']),acc(A['attributes']['NORMAL']),acc(A['attributes']['TEXCOORD_0']),acc(A['indices']).reshape(-1,3).astype('<u4')
lo,hi=p.min(0),p.max(0); p=(p-(lo+hi)/2)*TALL/(hi[1]-lo[1])
if len(f)>want:
    d=tempfile.mkdtemp(); q=np.concatenate([n,u,np.zeros((len(u),1))],1); open(d+'/a','wb').write(p.astype('<f4').tobytes()+q.astype('<f4').tobytes()+f.tobytes()); print(subprocess.run(['node',os.path.dirname(os.path.abspath(__file__))+'/slim.mjs',d+'/a',d+'/b',str(len(p)),str(len(f)),str(want)],capture_output=True,text=True)); f=np.frombuffer(open(d+'/b','rb').read(),'<u4').reshape(-1,3)
used,g=np.unique(f,return_inverse=True); p,n,u,f=p[used],n[used],u[used],g.reshape(-1,3)
v=j['bufferViews'][j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; a=np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB').resize((512,512))).astype(float)/255
# dark photographed metal to warm bronze: the same light and lines, on a ramp from deep brown to pale gold
y=a.mean(-1); k=np.interp(y,np.linspace(0,1,257),np.interp(np.linspace(0,1,257),[0,.12,.3,.55,.8,1],[0,.18,.40,.66,.88,1])); R=np.array([[52,27,18],[122,70,34],[186,122,56],[232,178,96],[255,232,170]])/255; a=np.stack([np.interp(k,[0,.3,.58,.82,1],R[:,c]) for c in range(3)],-1)
b=io.BytesIO(); Image.fromarray((a*255).round().astype(np.uint8)).save(b,'WEBP',quality=86); E=lambda x,t:base64.b64encode(np.ascontiguousarray(x).astype(t).tobytes()).decode()
s='export default '+json.dumps(dict(key=key,p=E(np.round(p*12000),'<i2'),n=E(np.round(n*127),'i1'),uv=E(np.round(u.clip(0,1)*65535),'<u2'),f=E(f,'<u2'),skin='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()),separators=(',',':'))+';\n'
open(f'site/parts/find-{key}.js','w').write(s); print(key,len(p),'points',len(f),'triangles',len(s)//1024,'KB')
