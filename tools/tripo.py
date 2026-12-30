"""Fits a Tripo3D model to one of the game's fighters.
   python3 tools/tripo.py <hero> <model.glb> [fists]
   python3 tools/tripo.py titan_m <model.glb> fists   a whole outfit, helmet and all, for either build: it lies on the plain sculpted body and head
The model must come from the hero's own A-stance pictures, so it stands exactly as the skeleton does. It is scaled to the hero's height,
slid front to back until it lies on the sculpted body, and every point takes its bones from the sculpted body beside it.
'fists' keeps the game's own hands. Writes site/parts/hero-<hero>.js; the plain shadow copy stays."""
import sys,json,struct,base64,io,numpy as np
from PIL import Image,ImageFilter,ImageEnhance
from scipy.spatial import cKDTree
import scipy.sparse as sp
# What a person sees at a glance and a rule can't: which pieces of the picture (numbered by the tool with 'pieces') are stiff plates, skirts and so on.
NOTES={'zuma':dict(stiff={'uaL':[3,25,30,31,33,37,38,45,46,47]},skirt=[19,20,23,24,41,42,43,44,48],spike=(37,30),eyes=[(149.5,118.6),(166.6,118.0)],iris='#a8641c',bare='L',hands=[14,18],clean=[7,9]),
 'oyama':dict(stiff={'head':[0,3,4,5,6,7,8,9,12,22,23,39,40,43,44,45,46,47,48,57,58],'uaL':[30,31],'uaR':[32,33,38,41,42]},loose={'sa':[26,28,50,51,52,53,63,64,65,66,67,68],'kb':[55,56,59,60]},hands=[13,17],soft=[0,4,3,12,19,20,49,54,55,56,59,60,13,17],face=(1.55,1.72,.10),size=1),
 'orbit':dict(black=1.45,coat=('ct',.96),hem=.350,arms=(.42,1.04),flame=(1.722,.02),face=(1.55,1.80,.12))}
NOTES['freya']=dict(solid=[[68,87,93],[71,88,94]],loose={'st':[12,13,15,16,29,53],'sc':[105,106]},keep='br',flesh=[2,45,30,31,51,52],metal=[58,90,91,21,25,26,27,33,34],tint=([24,32,37,42,59,61,80,81,89],(1,.955,.80)),holes=1,grey=[58,90,91],lining=([12,53],(62,88,150)))
NOTES['vento']=dict(stiff={'cpL':[8,9,56,57,59,62,63,133,139,*range(145,157)],'cpL+chest':[33,127,134,135,136,138]},pad='L',patch=([14,24],(-.085,.94,-.18),(.085,1.07,-.12)),flesh=[3,4,5,7,10,11,19,45,58,61],loose={'st':[140,141]},drop=[54,89],hands=[0,12],holes=1,eyes=[(30,138.6),(52.3,143.6)],iris='#5b8f4a',gaze=(1.15,12),dye=([140,141],(66,128,84)))
NOTES['trueno']=dict(stiff={'head':[4,5,15,*range(17,27),*range(28,36),38,40,41,42,43,50,51,52,65,70,71,72,75,78,79,80,89,91,92,93,102,104,105,108,116,118]},loose={'br':[27,36,37,39,47,49,117,119],'st':[8,9,120,121]},inside=[8,9],hands=[59,62],holes=1,flesh=[7,12,14,16,44,48,63,64],bleed=[7,12,14,16,44,48,63,64],eyes=[(275,265),(301.6,263.6)],iris='#e8a21c',gaze=(1.1,48,-42),patch=[([45,101],(-.21,.14,.12),(-.10,.19,.20)),([66,113,114,115,82,101],(-.15,.07,.22),(-.10,.12,.30))],band=([8,9,120,121],.95,.84),navy=([8,9],(40,52,112)))
NOTES['sterling']=dict(stiff={'head':[8,9,10,15,17,22,23,26,27,31,32,33,46,63,67,72,73,74,75,92,95,96,97,98,99,114,115]},loose={'ct':[37,38,39,40,124,125,130,131]},band=([37,38,39,40,124,125,130,131],1.04,.95),flesh=[16,21],hands=[11,18,24,28],holes=1,pale=[19,20],graft=((-.07,1.66,-.22),(.07,1.80,-.09),(0,.01,.012)),trim=([39,40,130,131],(186,198,214),.013,1.0))
NOTES['nefra']=dict(stiff={'head':[15,19,20,30,31,35,37,38,43,44,45,49,54,62,66,67,73],'chest':[6,28,29,50,51,52,53,58,59,60,61,*range(77,87)]},loose={'st':[26,27,32,33,55,56,57,65,68,69,74,75,76,*range(87,93)]},cling=([26,27,32,33,68,69,*range(87,93)],.75,.022),band=([26,27,32,33,55,56,57,65,68,69,74,75,76,*range(87,93)],1.07,.97),flesh=[2,4,5,7,13,14,30,38],hands=[8,12,16,21,70,71],holes=1,inside=[26,27,32,33,68,69],under=([26,27,69,32,33,68,55,56,57,65,74,75,76,*range(87,93)],22),cover=([22,25,46,47,48,72],(24,62,72)))
NOTES['juno']=dict(tight='sa',stiff={'cpL':[4,17,29,39,42,62,64],'head':[5,6,8,9,11,23,24,27,28,33,34,35,40,41,46,47,50,51,56,57,58,59,60,61,63,65,66,67]},pad='L',loose={'lo':[7,10,52,53,68,69,70,71]},flesh=[2,15,22,26,33,34,35,40,41],hands=[0,1,18,19],holes=1,heads=[*range(5,12),*range(22,25),26,27,28,33,34,35,40,41,46,47,50,51,52,53,*range(56,62),63,*range(65,72)],team=[([3,16,55],'r',1),([17,29,36,37,39,42,62,64,66,67],'all',2)],fringe=[9,24,27,28],cover=([30,31,32,38,43,44,45],(52,48,54),.96),graft=((-.25,.55,-.30),(.02,1.10,-.05),(0,0,0)))
NOTES['tarn']=dict(tight='ct',stiff={'head':[*range(10,17),*range(21,26),38,47,48,49,50,52,53,54]},loose={'ct':[39,40,41,42,60,61]},band=([39,40,41,42,60,61],1.0,.92),flesh=[2,4,6,8,10,11],hands=[0,1,28,29],holes=1,size=1,heads=[6,8,*range(10,17),*range(21,26),38,47,48,49,50,52,53,54],fringe=[12,13,14,15,16,21,22,38,48,49,50,52,53,54],cover=([17,18],(34,35,43),.93),look=([10,11],.0435,1.660,.0185,'#23b7c9',0),
  team=[([19,20,26,27,34,35,36,37,39,40,41,42,43,44,45,46,51,60,61],'b',1),([19,20,39,40,41,42],'R',2)],plain=1)
NOTES['sable']=dict(tight=('st','br'),stiff={'head':[6,7,8,20,25,27,32,33,34,35,36,46,51,52]},loose={'st':[37,38,39,40]},band=([37,38,39,40],1.0,.93),flesh=[3,4,20],hands=[0,9,10,13],holes=1,drop=[*range(47,51),53,54],keep=('br','st2','st3'),heads=[6,7,8,20,25,27,32,33,34,35,36,46,51,52],fringe=[32,33,34,35,36],cover=([11,12,14,15],(35,34,37),.955),look=([20],.0465,1.651,.0185,'#a25be8',0),
  plain=1,shift=-.055,team=[([1,5,37,38,39,40],'all',1),([1,2,3,5,11,12,14,15,16,19,22,30,37,38,41,45],'w',2),([24,26,31,43,44],'all',2)])
NOTES['rook']=dict(tint=([21],(.86,.77,.70)),tight='sc',stiff={'head':[8,9,21,22]},flesh=[21],hands=[11,12,13,14],holes=1,drop=[29,30],keep='sc',shift=0,heads=[8,9,21,22],fringe=[22],look=([21],.0365,1.66,.0185,'#e09a1c',0),
  team=[([2,3,4,5,26],'all',1),([8,9],'all',1),([0,1,17,27,28],'r',1),([21],'s',1),([7,25],'all',2)])
for b_ in 'mf': NOTES['titan_'+b_]=dict(holes=1,size=1,helmet=1,hands=[],face=(9,9,0))
hero,path,*opt=sys.argv[1:]; FIT=hero[-2:] in('_m','_f'); note=NOTES.get(hero,{}); out=f'site/parts/hero-{hero}.js'; import subprocess
read_=lambda x:json.loads(x[x.index('{'):].rstrip().rstrip(';'))
if FIT:
    out=f'site/parts/fit-{hero[:-2]}-{hero[-1]}.js'; ds=[next(iter(read_(open(f'site/parts/{k}-{hero[-1]}.js').read()).values())) for k in('fit-starter','head')]; src=''; assert [b[0] for b in ds[0]['bones']]==[b[0] for b in ds[1]['bones']]; d=dict(ds[0]); v_=0; fs_=[]
    for q_ in ds: fs_.append(np.frombuffer(base64.b64decode(q_['f']),'<u2').astype(int)+v_); v_+=len(base64.b64decode(q_['p']))//6
    d['f']=base64.b64encode(np.concatenate(fs_).astype('<u2').tobytes()).decode(); d['head']=[]
    for k in('p','n','sa','uv','bi','bw'): d[k]=base64.b64encode(b''.join(base64.b64decode(q_[k]) for q_ in ds)).decode()
else: src=subprocess.run(['git','show','a375cd2:'+out],capture_output=True,text=True).stdout; d=read_(src)[hero]
if 'pad' in note: d['bones'].append(['cp'+note['pad'],'chest',*next(b[2:] for b in d['bones'] if b[0]=='ua'+note['pad'])]) # a shoulder pad's own joint: it follows the arm's swing but not its twist
D=lambda k,t,n:np.frombuffer(base64.b64decode(d[k]),t).reshape(-1,n)
E=lambda a,t:base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
P,N,SA,UV=D('p','<i2',3)/12000,D('n','i1',3)/127,D('sa','u1',2),D('uv','u1',2); BI,BW,F=D('bi','u1',4),D('bw','u1',4)/255,D('f','<u2',3)
names=[b[0] for b in d['bones']]; at={b[0]:np.array(b[2:]) for b in d['bones']}; nb=len(names)
full=np.zeros((len(P),nb)); np.add.at(full,(np.arange(len(P))[:,None],BI),BW); full/=full.sum(1,keepdims=True)
raw=open(path,'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; t={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(B,t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n).astype(float if t=='<f4' else int)
prim=j['meshes'][0]['primitives'][0]; A=prim['attributes']; q,n,uv,f=acc(A['POSITION']),acc(A['NORMAL']),acc(A['TEXCOORD_0']),acc(prim['indices']).reshape(-1,3)
tex=j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']; v=j['bufferViews'][j['images'][j['textures'][tex]['source']]['bufferView']]; im=Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB')
if 'drop' in note: # stray scraps
    from scipy.sparse.csgraph import connected_components as cc_
    p_=cc_(sp.coo_matrix((np.ones(2*len(f)),np.vstack([f[:,[0,1]],f[:,[1,2]]]).T),(len(q),)*2),directed=False)[1]; q=q.copy(); q[np.isin(p_,note['drop'])]=[0,.88*q[:,1].max(),0] # tucked away inside the head, so every other piece keeps its number
# size and place
q=q-[0,q[:,1].min(),0]; S=np.vstack([P,P[F].mean(1)]); T=cKDTree(S); y0=P[:,1].min(); near=lambda k,z:np.minimum(T.query(q[::2]*k+[0,y0,z])[0],.12).mean(); k=(P[:,1].max()-y0)/q[:,1].max()
if note.get('size'): k=min(np.arange(.90,1.03,.01)*k,key=lambda k:near(k,.0)); k=min(np.arange(-.02,.021,.01)*k+k,key=lambda k:min(near(k,z) for z in(-.02,0,.02))) # the drawing's horns or hair don't match: go by the body
turned=(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]])*n[f].sum(1)).sum(1)<0; f[turned]=f[turned][:,::-1]; print('turned round',turned.sum(),'triangles') # a few come out facing in
dz=min(np.arange(-.10,.10,.005),key=lambda z:near(k,z)); q=q*k+[0,y0,dz]; print('size',round(k,3))
if 'inside' in note: # a kilt that Tripo gave no inside: the same cloth again, a hair further in and facing the other way. It is numbered after all the rest
    from scipy.sparse.csgraph import connected_components as cc_
    p_=cc_(sp.coo_matrix((np.ones(2*len(f)),np.vstack([f[:,[0,1]],f[:,[1,2]]]).T),(len(q),)*2),directed=False)[1]; print('pieces before',p_.max()+1); g_=f[np.isin(p_[f[:,0]],note['inside'])]; u_,b_=np.unique(g_,return_inverse=True); f=np.vstack([f,b_.reshape(-1,3)[:,::-1]+len(q)]); q=np.vstack([q,q[u_]-n[u_]*.006]); n=np.vstack([n,-n[u_]]); uv=np.vstack([uv,uv[u_]])
# points that lie on one another are one point
key,inv=np.unique(np.round(q,5),axis=0,return_inverse=True); inv=inv.ravel(); m=len(key); wf=inv[f]
PC=cKDTree and __import__('scipy.sparse.csgraph',fromlist=['x']).connected_components(sp.coo_matrix((np.ones(2*len(f)),np.vstack([f[:,[0,1]],f[:,[1,2]]]).T),(len(q),)*2),directed=False)[1]
if 'holes' in note: # small gaps Tripo leaves: close each with a fan of triangles
    from collections import Counter
    ed=[(a,b,x,y) for t,u in zip(wf,f) for a,b,x,y in((t[0],t[1],u[0],u[1]),(t[1],t[2],u[1],u[2]),(t[2],t[0],u[2],u[0])) if a!=b]; c_=Counter((a,b) for a,b,_,_ in ed); nx={}; [nx.setdefault(b,[]).append((a,y)) for a,b,x,y in ed if c_[(a,b)]>c_[(b,a)]]; seen=set(); fill=[]
    for s0 in list(nx):
        if s0 in seen: continue
        lp=[]; p_=s0
        while p_ in nx and p_ not in seen and len(lp)<40: seen.add(p_); a_,y_=nx[p_][0]; lp.append(y_); p_=a_
        if p_==s0 and 2<len(lp)<14: fill+=[(lp[0],lp[i],lp[i+1]) for i in range(1,len(lp)-1)]; print('hole',len(lp),q[lp].mean(0).round(2))
        elif p_==s0 and len(lp)>=14: print('left open',len(lp),q[lp].min(0).round(2),q[lp].max(0).round(2),sorted(set(PC[lp])))
    if 'patch' in note: # a larger gap, hidden behind something loose: the edge points inside this box, in order round their middle
        for ps,lo,up_ in note['patch'] if isinstance(note['patch'],list) else [note['patch']]:
            pt={a:x for a,b,x,y in ed if c_[(a,b)]!=c_[(b,a)] and PC[x] in ps and (key[a]>lo).all() and (key[a]<up_).all()}; k0=list(pt); v_=key[k0]-key[k0].mean(0); o_=np.argsort((np.arctan2(v_[:,1],v_[:,0])+np.pi/2)%(2*np.pi)); lp=[pt[k0[i]] for i in o_]; fill+=[(lp[0],lp[i],lp[i+1]) for i in range(1,len(lp)-1)]; print('patch',len(lp))
if 'under' in note: # what swings is often welded to the body with nothing behind it: close the body under these pieces, always cutting across at the narrowest place, in the colour of the piece named
    n_fill=len(fill)
    from collections import Counter as Cu
    for ps in [note['under'][0]]:
        lo_=np.isin(PC[f[:,0]],ps); near_=set(wf[lo_].ravel()); ed=[(a,b,x,y) for t_,u in zip(wf[~lo_],f[~lo_]) for a,b,x,y in((t_[0],t_[1],u[0],u[1]),(t_[1],t_[2],u[1],u[2]),(t_[2],t_[0],u[2],u[0])) if a!=b]; c_=Cu((a,b) for a,b,_,_ in ed); nx={}; [nx.setdefault(b,[]).append((a,y)) for a,b,x,y in ed if c_[(a,b)]>c_[(b,a)] and a in near_ and b in near_]; loops=0
        while nx:
            p_=s0=next(iter(nx)); lp=[]
            while p_ in nx: a_,y_=nx[p_].pop(); (nx.pop(p_) if not nx[p_] else 0); lp.append(y_); p_=a_
            if len(lp)<3 or p_!=s0 and (len(lp)<6 or np.linalg.norm(key[s0]-key[p_])>.12): continue # nearly a ring counts as one
            loops+=1; K_=lambda i:key[inv[lp[i%len(lp)]]]
            while len(lp)>3: i=min(range(len(lp)),key=lambda i:np.linalg.norm(K_(i-1)-K_(i+1))); fill.append((lp[i-1],lp[i],lp[(i+1)%len(lp)])); lp.pop(i)
            fill.append(tuple(lp))
        print('closed under',ps[:4],loops,'gaps')
fn=np.cross(key[wf[:,1]]-key[wf[:,0]],key[wf[:,2]]-key[wf[:,0]]); sn=np.zeros((m,3)); [np.add.at(sn,wf[:,i],fn) for i in range(3)]; sn/=np.linalg.norm(sn,axis=1,keepdims=True)+1e-9
# bones: from the nearest sculpted points that face the same way
Q=cKDTree(np.hstack([P,N*.05])); r,ix=Q.query(np.hstack([key,sn*.05]),k=6); w=1/(r+.004)**2; w/=w.sum(1,keepdims=True); W=(full[ix]*w[...,None]).sum(1)
e=np.vstack([wf[:,[0,1]],wf[:,[1,2]],wf[:,[2,0]]]); G=sp.coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(m,m)).tocsr(); G.data[:]=1; G=sp.diags(1/np.maximum(G.sum(1).A1 if hasattr(G.sum(1),'A1') else np.asarray(G.sum(1)).ravel(),1))@G
for _ in range(3): W=.5*W+.5*(G@W)
# the side of the chest stays with the chest when the arm goes up
c_=names.index('chest')
for s_ in 'LR':
    a,b=at['ua'+s_],at['fa'+s_]; sd=np.sign(a[0]); dx,dy=abs(b[0]-a[0]),b[1]-a[1]; l=np.hypot(dx,dy); px,py=(key[:,0]-a[0])*sd,key[:,1]-a[1]; across=(px*-dy+py*dx)/l; along=(px*dx+py*dy)/l
    t=np.clip((across+.135)/.05,0,1); keep=t*t*(3-2*t); u_=np.clip((along-.06)/.09,0,1); keep=np.maximum(keep,u_*u_*(3-2*u_)); i=names.index('ua'+s_); mv=W[:,i]*(1-keep); W[:,i]-=mv; W[:,c_]+=mv
if 'helmet' in note: # nothing on a helmet bends
    k_=np.clip((key[:,1]-1.525)/.03,0,1)*(np.abs(key[:,0])<.17); h_=np.zeros(nb); h_[names.index('head')]=1; W=W*(1-k_[:,None])+h_*k_[:,None]
from scipy.sparse.csgraph import connected_components
_,piece=connected_components(sp.coo_matrix((np.ones(2*len(f)),np.vstack([f[:,[0,1]],f[:,[1,2]]]).T),(len(q),)*2),directed=False)
Wq=W[inv]; stiff=np.zeros(len(q),bool)
for ps in note.get('solid',[]): k_=np.isin(piece,ps); c_=q[k_][:,:2]; c_=(c_.min(0)+c_.max(0))/2; e_=np.clip((np.linalg.norm(q[k_][:,:2]-c_,axis=1)-.060)/.018,0,1)[:,None]; Wq[k_]=Wq[k_]*e_+Wq[k_].mean(0)*(1-e_) # a pad with a spike: its middle keeps its shape, its rim stays on the cloth
for bone,ps in note.get('stiff',{}).items(): k_=np.isin(piece,ps); Wq[k_]=0; Wq[np.ix_(k_,[names.index(x) for x in bone.split('+')])]=1/(1+bone.count('+')); stiff|=k_
for pre,ps in {**({'st':note['skirt']} if 'skirt' in note else {}),**note.get('loose',{})}.items(): # cloth and cords that swing: only from their own bones
    sk=np.isin(piece,ps); st=[i for i,x in enumerate(names) if x.startswith(pre)]; own=full[:,st].sum(1)>.5; r,ix=cKDTree(P[own]).query(q[sk],k=5); w=1/(r+.01)**2; w/=w.sum(1,keepdims=True); only=np.zeros_like(full); only[:,st]=full[:,st]; only=only[own]; only/=only.sum(1,keepdims=True); Wq[sk]=(only[ix]*w[...,None]).sum(1)
if 'tight' in note: # what doesn't swing takes nothing from the bones that do
    k_=~np.isin(piece,[x for ps in note.get('loose',{}).values() for x in ps]); sw=[i for i,x in enumerate(names) if x.startswith(note['tight'])]; Wt=Wq[k_]; Wt[:,sw]=0; none=Wt.sum(1)<.02; Wt[none,names.index('chest')]=1; Wq[k_]=Wt/Wt.sum(1,keepdims=True)
if 'band' in note: ps,y1,y0=note['band']; k_=np.isin(piece,ps); g_=np.clip((q[k_][:,1]-y0)/(y1-y0),0,1)[:,None]; h_=np.zeros(len(names)); h_[names.index('hips')]=1; Wq[k_]=Wq[k_]*(1-g_)+h_*g_ # a kilt's waistband stays on the hips
if 'cling' in note: # a hip panel rides partly with the leg under it, and hangs a little clear of it
    ps,much,far_=note['cling']; k_=np.isin(piece,ps); g_=much*np.clip((1.07-q[k_][:,1])/.07,0,1)[:,None]; h_=np.zeros((k_.sum(),len(names))); h_[np.arange(k_.sum()),[names.index('thL' if x>0 else 'thR') for x in q[k_][:,0]]]=1; Wq[k_]=Wq[k_]*(1-g_)+h_*g_; q[k_,0]+=far_*np.sign(q[k_][:,0])*np.clip((1.09-q[k_][:,1])/.05,0,1)
if 'coat' in note: # one solid piece: tools/slim.py has cut the coat from the legs and says which points are coat
    pre,top=note['coat']; low=key[:,1]<top; is_=np.zeros(m,bool); is_[inv[np.array(j['extras']['coat'],int)]]=True; is_&=low; stray=is_&(key[:,1]<note.get('hem',0)); f=f[~stray[wf].any(1)]; wf=inv[f]; print('coat',is_.sum(),'leg',(low&~is_).sum())
    for who,ps in((is_,[x for x in names if x.startswith(pre)]),(low&~is_,['hips','thL','shL','ftL','thR','shR','ftR'])):
        st=[names.index(x) for x in ps]; own=full[:,st].sum(1)>.5; r,ix=cKDTree(P[own]).query(key[who],k=5); w=1/(r+.01)**2; w/=w.sum(1,keepdims=True); only=np.zeros_like(full); only[:,st]=full[:,st]; only=only[own]; only/=only.sum(1,keepdims=True); W[who]=(only[ix]*w[...,None]).sum(1)
    band=(~low)&(key[:,1]<top+.12)&(key[:,1]>top-.01)&(np.abs(key[:,0])<.4)
    for s_ in 'LR': k_=names.index('th'+s_); W[band,names.index('hips')]+=W[band,k_]; W[band,k_]=0
    for _ in range(4): N_=G@W; ok_=~low; W[ok_&(key[:,1]<top+.05)]=.5*W[ok_&(key[:,1]<top+.05)]+.5*N_[ok_&(key[:,1]<top+.05)]
    Wq=W[inv]
snq=sn[inv]; q0,n0,f0=q,n,f
def add(tri,move,turn,weights): # more triangles made from ones the model has
    global q,n,f,uv,Wq,snq,piece
    use=np.unique(tri); re=np.zeros(len(q),int); re[use]=np.arange(len(use))+len(q); t=re[tri]; f=np.vstack([f,t[:,::-1] if turn[0]*turn[1]*turn[2]<0 else t])
    q=np.vstack([q,move(q[use])]); n=np.vstack([n,n[use]*turn]); snq=np.vstack([snq,snq[use]*turn]); uv=np.vstack([uv,uv[use]]); Wq=np.vstack([Wq,weights(use)]); piece=np.r_[piece,piece[use]]
if 'spike' in note: # Tripo left one out: the front one again, at the back
    mid,front=(piece==i for i in note['spike']); z0=2*q[mid][:,2].mean()-.0; tri=f[front[f].all(1)]; add(tri,lambda p:p*[1,1,-1]+[-.035,-.045,z0+.02],[1,1,-1],lambda u:Wq[u])
if 'bare' in note: # the shoulder under the plate, borrowed from the bare one
    sd=1 if note['bare']=='L' else -1; o_='R' if sd>0 else 'L'; a,b=at['ua'+o_],at['fa'+o_]; v_=(b-a)/np.linalg.norm(b-a); al=(q-a)@v_; c_ok=(q[:,0]*sd<-.17)&(q[:,1]>1.22)&(al<.12); tri=f0[c_ok[f0].all(1)]
    swap=[names.index(x[:-1]+{'L':'R','R':'L'}[x[-1]]) if x[-1] in 'LR' and x[:2] in('ua','fa','ha','th','sh','ft') else i for i,x in enumerate(names)]
    c=at['ua'+note['bare']]; add(tri,lambda p:(p*[-1,1,1]-c)*.96+c,[-1,1,1],lambda u:Wq[u][:,swap]); print('bare shoulder',len(tri),'triangles')
if 'holes' in note and fill: # in one flat colour, the one beside the gap
    c_=np.array(fill); in_=(np.cross(q[c_[:,1]]-q[c_[:,0]],q[c_[:,2]]-q[c_[:,0]])*n[c_].sum(1)).sum(1)<0; in_[(n_fill if 'under' in note else len(in_)):]=False; c_[in_]=c_[in_][:,::-1]; lp=c_.ravel(); f=np.vstack([f,np.arange(len(lp)).reshape(-1,3)+len(q)]); uv=np.vstack([uv,np.repeat(uv[c_[:,0]],3,0)])
    if 'under' in note: # the dullest point of that piece: its median colour
        P_=np.asarray(im).astype(float); b_=np.where(piece==note['under'][1])[0]; e_=np.concatenate([uv[f[np.isin(f[:,0],b_)]].mean(1)]); col=P_[np.clip((e_[:,1]*im.height).astype(int),0,im.height-1),np.clip((e_[:,0]*im.width).astype(int),0,im.width-1)]; uv[len(uv)-3*(len(fill)-n_fill):]=e_[np.abs(col-np.median(col,0)).sum(1).argmin()]
    q,n,Wq,snq=(np.vstack([x,x[lp]]) for x in(q,n,Wq,snq)); piece=np.r_[piece,piece[lp]]
    if 'under' in note: k_=3*(len(fill)-n_fill); T_=q[-k_:].reshape(-1,3,3); g_=np.cross(T_[:,1]-T_[:,0],T_[:,2]-T_[:,0]); g_/=np.maximum(np.linalg.norm(g_,axis=1,keepdims=True),1e-9); n[-k_:]=snq[-k_:]=np.repeat(g_,3,0); q[-k_:]-=.012*q[-k_:]*[1,0,1]/np.linalg.norm(q[-k_:]*[1,0,1],axis=1,keepdims=True)
o=np.argsort(-Wq,1)[:,:4]; ww=np.take_along_axis(Wq,o,1); ww[ww<.04]=0; ww/=ww.sum(1,keepdims=True)
p2,n2,bi2,bw2,sn2=q,n,o,ww,snq; sa2=np.tile([20,255],(len(q),1)); f2=f
pic=np.asarray(im).astype(float)/255; uvc=pic[np.clip((uv[:,1]*im.height).astype(int),0,im.height-1),np.clip((uv[:,0]*im.width).astype(int),0,im.width-1)]
if 'flame' in note: # hair that burns: its own points, so the game's moving flame colours it
    mid_=q[f].mean(1); um=uv[f].mean(1); cm=pic[np.clip((um[:,1]*im.height).astype(int),0,im.height-1),np.clip((um[:,0]*im.width).astype(int),0,im.width-1)]; fl=(mid_[:,1]>note['flame'][0])&(cm[:,2]-cm[:,0]>note['flame'][1])&(cm.max(1)>.33)&~((np.abs(mid_[:,0])<.078)&(mid_[:,1]<1.775)&(mid_[:,2]>.03))|(mid_[:,1]>1.90); w3=inv[f] if len(inv)==len(q) else f; fi=np.where(fl)[0]; e_=w3[fi]; _,lb=connected_components(sp.coo_matrix((np.ones(2*len(e_)),np.vstack([e_[:,[0,1]],e_[:,[1,2]]]).T),(m,m)),directed=False); big=np.bincount(lb[e_[:,0]]).argmax(); fl[fi]=lb[e_[:,0]]==big; print('flame',fl.sum(),'triangles')
    use=np.unique(f[fl]); re=np.zeros(len(q),int); re[use]=np.arange(len(use))+len(q); f=f.copy(); f[fl]=re[f[fl]]; q,n,snq,uv,uvc=(np.vstack([x,x[use]]) for x in(q,n,snq,uv,uvc)); piece=np.r_[piece,piece[use]]; bi2,bw2=np.vstack([bi2,bi2[use]]),np.vstack([bw2,bw2[use]]); sa2=np.vstack([sa2,np.tile([1,255],(len(use),1))]); p2,n2,sn2,f2=q,n,snq,f
if 'fists' in opt:
    cut=np.zeros(len(f),bool); hands=np.zeros(len(F),bool)
    for s in 'LR':
        c=at['ha'+s]; a=c-at['fa'+s]; a/=np.linalg.norm(a); side=np.sign(c[0]); far_=(q-c)@a; grey=np.isin(piece,note.get('hands',[]))&((uvc.max(1)-uvc.min(1))/np.maximum(uvc.max(1),.01)<.2)&(far_>-.05); cut|=((((far_>.012)|grey&(far_>-.012)))&(q[:,0]*side>.4))[f].all(1); hands|=(full[:,names.index('ha'+s)]>.4)[F].all(1)
    f2=f[~cut]; use=np.unique(F[hands]); re=np.zeros(len(P),int); re[use]=np.arange(len(use))+len(q)
    sh_=P[use].copy(); up_={g:(at['ha'+g]-at['fa'+g])/np.linalg.norm(at['ha'+g]-at['fa'+g]) for g in 'LR'}
    for g,sg in(('L',1),('R',-1)): k_=sh_[:,0]*sg>0; c_h=at['ha'+g]; sh_[k_]=(sh_[k_]-c_h)*1.06+c_h-up_[g]*.030
    p2=np.vstack([q,sh_]); n2=np.vstack([n,N[use]]); sn2=np.vstack([sn2,N[use]]); bi2=np.vstack([bi2,BI[use]]); bw2=np.vstack([bw2,BW[use]]); sa2=np.vstack([sa2,SA[use]]); f2=np.vstack([f2,re[F[hands]]]); uv=np.vstack([uv,np.zeros((len(use),2))])
kept=None
if 'keep' in note: # a part Tripo left out, as the game's own sculptor made it: Freya's braid
    on=(full[:,[i for i,x in enumerate(names) if x.startswith(note['keep'])]].sum(1)>.02)[F].all(1); use=np.unique(F[on]); re=np.zeros(len(P),int); re[use]=np.arange(len(use))+len(p2)
    p2,n2,sn2,bi2,bw2,sa2,uv,f2=(np.vstack(x) for x in((p2,P[use]),(n2,N[use]),(sn2,N[use]),(bi2,BI[use]),(bw2,BW[use]),(sa2,SA[use]),(uv,np.zeros((len(use),2))),(f2,re[F[on]]))); bp=p2[-len(use):][:]; bp=p2[-len(use):]; hz=q0[(q0[:,1]>1.62)&(np.abs(q0[:,0])<.06)][:,2].min(); top_=bp[:,1]>1.66; gap=note['shift'] if 'shift' in note else hz+.035-bp[top_][:,2].max(); bp[:,2]+=gap*np.clip((bp[:,1]-1.44)/.2,0,1); print('moved to the head by',round(gap,3)); kept=(len(p2)-len(use),len(p2)); print('kept',note['keep'],on.sum(),'triangles, parts',np.unique(SA[use][:,0]))
if 'graft' in note: # a part Tripo left out that rides on the head, such as a hair bun: the loose piece of the sculpted body that lies wholly inside this box
    lo_,up_,by_=note['graft']; k_,i_=np.unique(P.round(5),axis=0,return_inverse=True); i_=i_.ravel(); w_=i_[F]; l_=connected_components(sp.coo_matrix((np.ones(2*len(w_)),np.vstack([w_[:,[0,1]],w_[:,[1,2]]]).T),(len(k_),)*2),directed=False)[1][i_]; ok=[c for c in np.unique(l_) if (P[l_==c]>lo_).all() and (P[l_==c]<up_).all()]; on=np.isin(l_[F[:,0]],ok); use=np.unique(F[on]); re=np.zeros(len(P),int); re[use]=np.arange(len(use))+len(p2)
    p2,n2,sn2,bi2,bw2,sa2,uv,f2=(np.vstack(x) for x in((p2,P[use]+by_),(n2,N[use]),(sn2,N[use]),(bi2,BI[use]),(bw2,BW[use]),(sa2,SA[use]),(uv,np.zeros((len(use),2))),(f2,re[F[on]]))); print('grafted',len(ok),'piece',on.sum(),'triangles, parts',np.unique(SA[use][:,0]))
# the picture. Tripo leaves black holes where a hand hid the cloth in the drawings: fill them from what lies around them, then clean and enlarge
from PIL import ImageDraw
from scipy.ndimage import distance_transform_edt as edt, binary_dilation as grow, label
w_,h_=im.size; used=Image.new('L',im.size); dr=ImageDraw.Draw(used)
for t in f0: dr.polygon([tuple(uv[i]*[w_,h_]) for i in t],fill=1)
used=np.asarray(used)>0; a=np.asarray(im).astype(float); dark=used&(a.max(2)<34); lab,cnt=label(dark); size=np.bincount(lab.ravel()); ring=lambda x:grow(x,iterations=4)&~grow(x,iterations=2)&used
hole=np.zeros_like(dark)
for i in range(1,cnt+1):
    if size[i]<30 or 'black' in note: continue
    c=np.median(a[ring(lab==i)],0) if ring(lab==i).any() else np.zeros(3)
    if c[1]>c[0]*1.5 and c[1]>70: hole|=grow(lab==i,iterations=3)
spill=np.zeros_like(used)
if 'clean' in note: # cloth painted with the colour of the skirt that hung in front of it
    m_=Image.new('L',im.size); dr=ImageDraw.Draw(m_)
    for t in f0:
        if piece[t[0]] in note['clean']: dr.polygon([tuple(uv[i]*[w_,h_]) for i in t],fill=1,outline=1)
    spill=grow((np.asarray(m_)>0)&(a[...,1]>a[...,0]*1.45)&(a[...,1]>62),iterations=3)&(np.asarray(m_)>0); print('spilt colour',spill.sum(),'px')
hole|=spill; bad=hole|~used; near=edt(bad,return_distances=False,return_indices=True); a=a[near[0],near[1]]; print('holes filled',hole.sum(),'px')
im=Image.fromarray(a.astype(np.uint8)); soft=Image.fromarray(np.where(hole[...,None],np.asarray(im.filter(ImageFilter.GaussianBlur(6))),a).astype(np.uint8)); im=soft
if im.width<1024: im=im.resize((im.width*2,im.height*2),Image.LANCZOS)
im=im.filter(ImageFilter.UnsharpMask(2,60,2)); im=ImageEnhance.Color(im).enhance(1.12)
if 'helmet' in note: # the game's light lifts a painted suit by almost half: calmer white, a deep blue, lamps that stay cyan
    a=np.asarray(im).astype(float)/255; v_=a.max(2,keepdims=True); l_=a.mean(2,keepdims=True); st_=(v_-a.min(2,keepdims=True))/np.maximum(v_,.01); lamp=np.clip((a[...,1:2]-a[...,:1]*1.35)/.10,0,1)*np.clip((v_-.38)/.12,0,1); blue=np.clip((st_-.22)/.14,0,1)*np.clip((a[...,2:]-a[...,1:2]*1.05)/.06,0,1)*(1-lamp)
    a=a*.73*(1-blue)+(l_+(a-l_)*1.45).clip(0,1)*np.array([.62,.80,.98])*.88*blue; a=a*(1-lamp)+v_*np.array([.12,.86,.90])*lamp; im=Image.fromarray((a*255).clip(0,255).round().astype(np.uint8))
if 'arms' in note: # Tripo paints the shine on bare arms in grey: give it back its warmth
    m_=Image.new('L',im.size); dr=ImageDraw.Draw(m_); ce=q0[f0].mean(1)
    for s_ in 'LR':
        a_,b_=at['ua'+s_],at['fa'+s_]; v_=b_-a_; tt=((ce-a_-[0,0,dz])@v_)/(v_@v_); rr=np.linalg.norm(ce-a_-[0,0,dz]-tt[:,None]*v_,axis=1)
        for t in f0[(tt>note['arms'][0])&(tt<note['arms'][1])&(rr<.115)]: dr.polygon([tuple(uv[i]*[w_,h_]) for i in t],fill=1,outline=1)
    a=np.asarray(im).astype(float); on_=np.asarray(m_.resize(im.size))>0; v_=a.max(2); sk_=on_&(a[...,0]>a[...,2]*1.35)&(v_>90); tone=np.median(a[sk_]/v_[sk_][:,None],0); g_=np.clip((1.45-a[...,0]/np.maximum(a[...,2],1))/.25,0,1)*on_*np.clip((v_-70)/40,0,1); a=a*(1-g_[...,None])+(np.minimum(v_,215)[...,None]*tone)*g_[...,None]; im=Image.fromarray(a.round().clip(0,255).astype(np.uint8)); print('arm shine',int((g_>.3).sum()),'px')
if 'black' in note: a=np.asarray(im).astype(float)/255; v_=a.max(2,keepdims=True); g_=1-np.clip(((v_-a.min(2,keepdims=True))/np.maximum(v_,.01)-.22)/.15,0,1); warm=np.clip((a[...,:1]-a[...,2:]-.03)/.05,0,1)*(v_>.38); g_=g_*(1-warm); dim=1-.40*g_*np.clip((v_-.40)/.35,0,1); im=Image.fromarray(np.round(255*a*dim*(g_*np.maximum(v_,.02)**(note['black']-1)*.92+(1-g_)*(.94-.10*warm))).clip(0,255).astype(np.uint8)) # an outfit all in black: deepen what has no colour of its own
def region(ps,below=9):
    m_=Image.new('L',im.size); dr=ImageDraw.Draw(m_)
    for t in f0:
        if piece[t[0]] in ps and q0[t,1].max()<below: dr.polygon([tuple(uv[i]*list(im.size)) for i in t],fill=255,outline=255)
    return m_
if 'grey' in note: a=np.asarray(im).astype(float); g_=np.asarray(region(note['grey']))/255; v_=a.max(2); s_=(v_-a.min(2))/np.maximum(v_,1); g_=(g_*np.clip((.42-s_)/.12,0,1)*(v_>60))[...,None]; im=Image.fromarray((a*(1-g_)+(v_[...,None]*[.95,.96,1.])*g_).round().astype(np.uint8)) # steel that Tripo tinted with what stood beside it
if 'tint' in note: a=np.asarray(im).astype(float); g_=np.asarray(region(note['tint'][0]).filter(ImageFilter.GaussianBlur(1)))[...,None]/255; im=Image.fromarray((a*(1-g_+g_*np.array(note['tint'][1]))).round().astype(np.uint8))
k_=im.width/used.shape[1]
if 'lining' in note: a=np.asarray(im).astype(float); g_=np.asarray(region(note['lining'][0]).filter(ImageFilter.GaussianBlur(1)))[...,None]/255; l_=np.array(note['lining'][1])*(.88+.24*a.mean(2,keepdims=True)/255); im=Image.fromarray((a*(1-g_)+l_*g_).round().astype(np.uint8)) # the inside of a skirt that Tripo left black
if 'pale' in note: a=np.asarray(im).astype(float); v_=a.max(2,keepdims=True); on_=np.asarray(region(note['pale']))[...,None]>0; tone=np.median(a[on_[...,0]&(v_[...,0]>150)],0); g_=on_*np.clip((158-v_)/28,0,1); im=Image.fromarray((a*(1-g_)+tone*.90*g_).round().astype(np.uint8)) # dark smudges on pale cloth
if 'trim' in note: # a braid along the edge of a coat's tails
    ps,rgb,wd,top_=note['trim']; from collections import Counter as Ct; es=[(a,b) for t_ in f0 if piece[t_[0]] in ps for a,b in((t_[0],t_[1]),(t_[1],t_[2]),(t_[2],t_[0]))]; n_=Ct(tuple(sorted(e)) for e in es); m_=Image.new('L',im.size); dr=ImageDraw.Draw(m_); pt_=lambda i:tuple(uv[i]*list(im.size)); w_=wd*im.size[0]
    for a_,b_ in es:
        if n_[tuple(sorted((a_,b_)))]==1 and q0[[a_,b_],1].mean()<top_:
            dr.line([pt_(a_),pt_(b_)],fill=255,width=round(2*w_)); [dr.ellipse([x-w_,y-w_,x+w_,y+w_],fill=255) for x,y in(pt_(a_),pt_(b_))]
    g_=np.minimum(np.asarray(m_.filter(ImageFilter.GaussianBlur(.7))),np.asarray(region(ps).filter(ImageFilter.MaxFilter(5))))[...,None]/255; a=np.asarray(im).astype(float); im=Image.fromarray((a*(1-g_)+np.array(rgb)*(.86+.3*a.max(2,keepdims=True)/255)*g_).clip(0,255).round().astype(np.uint8))
if 'cover' in note: a=np.asarray(im).astype(float); c_=np.array(note['cover'][1],float); on_=np.asarray(region(note['cover'][0],*note['cover'][2:]).filter(ImageFilter.MaxFilter(3)))>0; v_=a.max(2); s_=(v_-a.min(2))/np.maximum(v_,1); g_=((np.clip((v_-105)/25,0,1)*np.clip((.45-s_)/.1,0,1)+np.clip((34-v_)/10,0,1)+np.clip((a[...,0]-a[...,2])/12,0,1)+(np.clip((v_-a.min(2)-(c_.max()-c_.min())-8)/8,0,1) if 'plain' in note else 0)).clip(0,1)*on_)[...,None]; im=Image.fromarray((a*(1-g_)+c_*g_).round().astype(np.uint8)) # what a sash hid: scraps of other colours on plain trousers
if 'navy' in note: a=np.asarray(im).astype(float); g_=np.asarray(region(note['navy'][0]))[...,None]/255*np.clip((62-a.max(2,keepdims=True))/22,0,1); im=Image.fromarray((a*(1-g_)+np.array(note['navy'][1])*(.8+a.mean(2,keepdims=True)/150)*g_).round().astype(np.uint8)) # the black inside of a kilt
if 'bleed' in note: a=np.asarray(im).astype(float); v_=a.max(2,keepdims=True); s_=(v_-a.min(2,keepdims=True))/np.maximum(v_,1); on_=(np.asarray(region(note['bleed']))[...,None]>0)&((a[...,2:]<a[...,:1]*1.02)|(v_<48)); sk_=(on_&(s_<.56)&(v_>120))[...,0]; tone=np.median(a[sk_]/v_[sk_],0); g_=on_*np.clip(np.maximum((s_-.60)/.08,(105-v_)/30),0,1); g_=np.asarray(Image.fromarray((g_[...,0]*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)))[...,None]/255*on_; im=Image.fromarray((a*(1-g_)+tone*np.maximum(v_,140)*g_).round().astype(np.uint8)) # hair or shadow painted onto bare skin
if 'dye' in note: a=np.asarray(im).astype(float); v_=a.max(2,keepdims=True); g_=np.asarray(region(note['dye'][0]).filter(ImageFilter.GaussianBlur(1)))[...,None]/255*np.clip((.34-(v_-a.min(2,keepdims=True))/np.maximum(v_,1))/.10,0,1); im=Image.fromarray((a*(1-g_)+np.array(note['dye'][1])*(.7+.35*v_/255)*g_).round().astype(np.uint8)) # a sash that came out grey in places
if 'eyes' in note: # Tripo's eyes come out blank: draw them, eight times the size and then shrunk so the lines are clean
    Z=8; box=[int(v) for v in (min(e[0] for e in note['eyes'])*k_-30,note['eyes'][0][1]*k_-26,max(e[0] for e in note['eyes'])*k_+30,note['eyes'][0][1]*k_+26)]; c=im.crop(box); c=c.resize((c.width*Z,c.height*Z),Image.BICUBIC); dr=ImageDraw.Draw(c); mx=sum(e[0] for e in note['eyes'])/len(note['eyes'])
    for ex,ey in note['eyes']:
        x,y=(ex*k_-box[0])*Z,(ey*k_-box[1])*Z; g=1 if ex>mx else -1; gs,gt,*g2=note.get('gaze',(1,0)); gt=g2[0] if g2 and g>0 else gt; gc_,gn=np.cos(np.radians(gt)),np.sin(np.radians(gt)); P_=lambda pts:[(x+(g*a*gc_-b*gn)*gs*Z,y+(g*a*gn+b*gc_)*gs*Z) for a,b in pts]
        dr.polygon(P_([(-9.5,2.5),(-6,-1.5),(0,-4.2),(6,-4.8),(10,-3.5),(7,1.5),(1,4),(-5,4)]),fill='#1a0d0b'); dr.polygon(P_([(-8,2.2),(-5,-.2),(0,-2.2),(5.5,-3),(8.3,-2.4),(5.8,1),(1,2.8),(-4.5,3)]),fill='#cfc2b2')
        dr.ellipse([x-3.3*Z,y-3*Z,x+3.3*Z,y+3.2*Z],fill=note['iris']); dr.ellipse([x-1.5*Z,y-1.5*Z,x+1.5*Z,y+1.7*Z],fill='#170b08'); dr.polygon(P_([(-10,2.4),(-6,-2.4),(0,-5),(6,-5.8),(11,-4.4),(8.3,-2.4),(5.5,-2.7),(0,-1.6),(-5,.3)]),fill='#160b09'); dr.ellipse([x-1.9*Z,y-1.9*Z,x-.5*Z,y-.5*Z],fill='white')
    im.paste(c.resize((c.width//Z,c.height//Z),Image.LANCZOS),box[:2])
if 'team' in note: # cloth in the country's colours: kept in the picture as pure red (the first colour) or pure blue (the second), which the game swaps for the real ones; whatever else is on the same pieces stays as painted
    a=np.asarray(im).astype(float); tm=np.zeros(a.shape[:2]); src_=a.copy()
    for ps,kind,which in note['team']:
        on_=np.asarray(region(ps).filter(ImageFilter.MaxFilter(5)))>0; v_=src_.max(2); s_=(v_-src_.min(2))/np.maximum(v_,1)
        if kind=='all': g_=on_*1.
        elif kind=='w': g_=np.clip((v_-88)/30,0,1)*np.clip((.34-s_)/.08,0,1)*on_
        else: ch,lo_,wide=dict(R=(0,.26,.12),s=(0,.52,.10),r=(0,.42,.12),g=(1,.22,.10),b=(2,.26,.10))[kind]; g_=np.clip(((src_[...,ch]-np.delete(src_,ch,2).max(2))/np.maximum(src_[...,ch],1)-lo_)/wide,0,1)*np.clip((v_-34)/12,0,1)*on_
        v_=np.clip(v_/np.percentile(v_[g_>.9],88)*215,30,255)[...,None]; pure=np.array([1,.16,.16] if which==1 else [.16,.16,1])
        if kind=='r' and which==1: a=np.where((on_&(g_<1))[...,None],np.maximum(a,src_.max(2,keepdims=True)*.64),a)
        a=a*(1-g_[...,None])+v_*pure*g_[...,None]; tm=np.maximum(tm,g_)
    every=np.asarray(region([p_ for ps,_,_ in note['team'] for p_ in ps]).filter(ImageFilter.MaxFilter(5)))>0; b_=a[...,2]; cap=np.minimum(b_,a[...,:2].max(2)*1.03); a[...,2]=np.where(every,b_*tm+cap*(1-tm),b_) # nothing else on those pieces may look like the second colour
    im=Image.fromarray(a.clip(0,255).round().astype(np.uint8)); print('team cloth',int((tm>.5).sum()),'px')
if 'look' in note: # eyes for a face whose picture is cut up or turned: drawn as seen from the front, then laid onto the face
    ps,ex,ey,wide,iris,brow=note['look']; Z=40000; W_,H_=int(.16*Z),int(.07*Z); fr=Image.new('RGBA',(W_,H_)); dr=ImageDraw.Draw(fr); g=wide/10
    for sd in(-1,1):
        L_=lambda pts:[(W_/2+(sd*(ex+a*g))*Z,H_/2+b*g*Z) for a,b in pts]; el=lambda x,y,rx,ry,c:dr.ellipse([W_/2+(sd*ex+x*g-rx*g)*Z,H_/2+(y-ry)*g*Z,W_/2+(sd*ex+x*g+rx*g)*Z,H_/2+(y+ry)*g*Z],fill=c)
        dr.polygon(L_([(-9.5,2.5),(-6,-1.8),(0,-4.4),(6,-4.8),(10,-3.3),(7.4,1.8),(1.5,4.4),(-5,4)]),fill='#1a0f12'); dr.polygon(L_([(-8.2,2.2),(-5,-.4),(0,-2.5),(5.5,-3),(8.3,-2.2),(6.2,1.3),(1.2,3.4),(-4.5,3.1)]),fill='#e6dcd6')
        el(.2*sd,.2,3.6,3.5,'#20141c'); el(.2*sd,.2,3.1,3.0,iris); el(.2*sd,.2,1.5,1.7,'#150c14'); dr.polygon(L_([(-10,2.4),(-6,-2.6),(0,-5.2),(6,-5.9),(11,-4.6),(8.3,-2.2),(5.5,-2.6),(0,-1.9),(-5,.2)]),fill='#160b10'); el(-1.3,-1.1,.9,.9,'white')
    fr=fr.filter(ImageFilter.GaussianBlur(Z*.00025)); fa=np.asarray(fr).astype(float); a=np.asarray(im).astype(float); acc_=np.zeros(a.shape[:2]+(5,))
    for t_ in f0:
        if piece[t_[0]] not in ps or n0[t_].mean(0)[2]<.1: continue
        T_=uv[t_]*list(im.size); lo_=np.floor(T_.min(0)).astype(int)-1; up__=np.ceil(T_.max(0)).astype(int)+1; gx,gy=np.meshgrid(np.arange(lo_[0],up__[0],.25)+.125,np.arange(lo_[1],up__[1],.25)+.125); M_=np.vstack([T_.T,np.ones(3)])
        if abs(np.linalg.det(M_))<1e-6: continue
        b_=np.linalg.solve(M_,np.vstack([gx.ravel(),gy.ravel(),np.ones(gx.size)])); ok_=(b_>-.02).all(0); xy=(b_[:,ok_].T@q0[t_])[:,:2]; u_=((xy[:,0])*Z+W_/2).astype(int); v_=(-(xy[:,1]-ey)*Z+H_/2).astype(int); in__=(u_>=0)&(u_<W_)&(v_>=0)&(v_<H_); c_=np.zeros((len(u_),5)); c_[:,4]=1; s_=fa[v_[in__],u_[in__]]; c_[in__,:3]=s_[:,:3]*s_[:,3:]/255; c_[in__,3]=s_[:,3]/255
        ix_=np.clip(gx.ravel()[ok_].astype(int),0,im.width-1); iy_=np.clip(gy.ravel()[ok_].astype(int),0,im.height-1); np.add.at(acc_,(iy_,ix_),c_)
    n_=np.maximum(acc_[...,4:],1); a=a*(1-acc_[...,3:4]/n_)+acc_[...,:3]/n_; im=Image.fromarray(a.clip(0,255).round().astype(np.uint8)); print('eyes laid on the face')
# what each spot is made of goes in the picture's see-through channel: metal, skin or anything else
a=np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(float)/255; R_,G_,B_=a[...,0],a[...,1],a[...,2]; hi,lo=a.max(2),a.min(2); st=(hi-lo)/np.maximum(hi,.01)
gold=(st>.42)&(G_>R_*.60)&(R_>G_*1.05)&(B_<G_*.62)&(hi>.40); steel=(st<.24)&(B_>R_*.90)&(hi>note.get('steel',.30)); flesh=(R_>G_*1.28)&(G_<R_*.74)&(hi>.24)&~gold
cls=np.where(gold|steel,175,np.where(flesh,215,255)).astype(np.uint8)
fc=note.get('face',(1.48,9,.13)); up=Image.new('L',im.size); dr=ImageDraw.Draw(up)
for t in f0:
    if (q0[t,1]>fc[0]).all() and (q0[t,1]<fc[1]).all() and (abs(q0[t,0])<fc[2]).all(): dr.polygon([tuple(uv[i]*list(im.size)) for i in t],fill=1,outline=1)
up=np.asarray(up)>0; cls[up&(cls==175)]=215; cls[up&(hi<.24)]=255
if 'soft' in note: # armour from head to foot: every piece is lacquered metal except the ones listed, so the shine follows the shape and not the paint
    up=Image.new('L',im.size); dr=ImageDraw.Draw(up)
    for t in f0:
        if piece[t[0]] in note['soft']: dr.polygon([tuple(uv[i]*list(im.size)) for i in t],fill=1,outline=1)
    up=np.asarray(up)>0; cls[~up]=175; cls[up&(cls==175)]=255
for k0,v0 in(('metal',175),('flesh',215)):
    if k0 in note: cls[np.asarray(region(note[k0]))>0]=v0
if 'team' in note: cls[tm>.3]=255
cls=Image.fromarray(cls).filter(ImageFilter.ModeFilter(9)).filter(ImageFilter.GaussianBlur(1.5)); im.putalpha(cls); im.save('/tmp/_tripo.png')
b=io.BytesIO(); im.save(b,'WEBP',quality=92,exact=True)
nt=j['materials'][0].get('normalTexture'); bump='' # Tripo's fine surface: folds and muscles the shape itself is too light to hold
if nt: v=j['bufferViews'][j['images'][j['textures'][nt['index']]['source']]['bufferView']]; nb_=io.BytesIO(); Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB').save(nb_,'WEBP',quality=80); bump='data:image/webp;base64,'+base64.b64encode(nb_.getvalue()).decode()
if 'team' in note:
    for ps,_,_ in note['team']: sa2[:len(piece)][np.isin(piece,ps),0]=21
if FIT and 'fists' in opt: # the fists take the dark of the suit: every point of them looks at one spot of the picture
    k_=np.arange(len(q),len(p2)); a_=np.asarray(im).astype(float); a_=a_[...,:3]; u_=(uv[:len(q)]*[im.width-1,im.height-1]).astype(int); c_=a_[u_[:,1],u_[:,0]]; near_=np.abs(p2[:len(q),0])>.45; g_=np.abs(c_-np.array([20,20,24])).sum(1)+(~near_)*999; uv[k_]=uv[g_.argmin()]; sa2[k_,0]=20; print('fists take',c_[g_.argmin()])
head_=d['head']
if 'heads' in note: # the head first, so that it can sit on any outfit's body; then the hair that no hat can cover
    hv=np.full(len(p2),2); hv[:len(piece)][np.isin(piece,note['heads'])]=0; hv[:len(piece)][np.isin(piece,note.get('fringe',[]))]=1
    if kept: k_=np.arange(*kept); hv[k_[np.isin(bi2[k_,0],[i for i,x in enumerate(names) if x.startswith('br')])]]=0
    lo_=hv[f2].min(1); mix_=lo_<hv[f2].max(1); [np.minimum.at(hv,f2[mix_][:,i_],lo_[mix_]) for i_ in range(3)] # a filled gap belongs to one side only
    o_=np.argsort(hv,kind='stable'); re=np.zeros(len(p2),int); re[o_]=np.arange(len(p2)); p2,n2,sn2,bi2,bw2,sa2,uv=(x[o_] for x in(p2,n2,sn2,bi2,bw2,sa2,uv)); hf=hv[f2[:,0]]; f2=re[f2[np.argsort(hf,kind='stable')]]; a_,b_=(hv<1).sum(),(hf<1).sum(); head_=[[0,int(a_),0,int(b_)]]+([[int(a_),int((hv<2).sum()),int(b_),int((hf<2).sum())]] if (hv==1).any() else [])
    fr=lambda P_,y:P_[(abs(P_[:,1]-y)<.022)&(abs(P_[:,0])<.05)][:,2].max(); out_=[fr(p2[:a_],y)-fr(P[np.concatenate([np.arange(h[0],h[1]) for h in d['head']])],y) for y in(1.55,1.60,1.68)]; head_out=round(float(np.clip(np.median(out_),0,.04)),3); print('head',head_,'face stands out',np.round(out_,3))
wi=np.round(bw2*255); wi[:,0]+=255-wi.sum(1)
new=dict(p=E(np.round(p2*12000),'<i2'),n=E(np.round(n2*127),'i1'),sn=E(np.round(sn2*127),'i1'),sa=E(sa2,'u1'),uv16=E(np.round(np.clip(uv,0,1)*65535),'<u2'),bi=E(bi2,'u1'),bw=E(wi,'u1'),f=E(f2,'<u2'))
res={hero:{'bones':d['bones'],'chains':d['chains'],'points':len(p2),'head':head_,**({'out':head_out} if 'heads' in note else {}),**new,**({} if FIT else {'low':d['low']}),'bump':bump,'skin':'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()}}
for o_ in opt:
    if o_.startswith('blade='): # the fighter's own weapon, from tools/slim.py: stood along the hand, its blade made thin
        kind,file,tail,tip,flat=o_[6:].split(','); raw=open(file,'rb').read(); L=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+L]); B=raw[28+L:]; A=j['meshes'][0]['primitives'][0]; ps,ns,us,fs=acc(A['attributes']['POSITION']),acc(A['attributes']['NORMAL']),acc(A['attributes']['TEXCOORD_0']),acc(A['indices'])
        tail,tip,flat=float(tail),float(tip),float(flat); ps=ps-[0,ps[:,1].min(),0]; ps*=(tip-tail)/ps[:,1].max(); thin=np.where(ps[:,1]+tail>.275,flat,1); ps[:,2]*=thin; ns=ns.copy(); ns[:,2]/=thin; ns/=np.linalg.norm(ns,axis=1,keepdims=True); turn=lambda v:np.stack([v[:,2],v[:,0],v[:,1]],1); ps=turn(ps)+[0,0,tail]; ns=turn(ns)
        v=j['bufferViews'][j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; pi=Image.open(io.BytesIO(B[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB'); pi=pi.resize((512,512)); a=np.asarray(pi).astype(float)/255; blue=np.clip((a[...,2]-a[...,0]-.08)/.12,0,1)[...,None]; dim=.68 if kind=='star' else 1.0; blue=blue*(kind=='star'); a=a*(1-blue)*dim+blue*np.clip(a*[.45,1.05,1.35],0,1); cl=np.where(a.max(2)<.32,255,np.where(blue[...,0]>.4,255,175)).astype(np.uint8); pi=Image.fromarray(np.round(a*255).clip(0,255).astype(np.uint8)); pi.putalpha(Image.fromarray(cl)); bb=io.BytesIO(); pi.save(bb,'WEBP',quality=88,exact=True)
        res[hero]['blade']=dict(kind=kind,p=E(np.round(ps*12000),'<i2'),n=E(np.round(ns*127),'i1'),uv16=E(np.round(us.clip(0,1)*65535),'<u2'),f=E(fs.reshape(-1,3),'<u2'),skin='data:image/webp;base64,'+base64.b64encode(bb.getvalue()).decode()); print('blade',len(ps),'points',len(fs)//3,'triangles')
s='export default '+json.dumps(res,separators=(',',':'))+';\n'; open(out,'w').write(s); print(hero,'slid',round(dz,3),'points',len(p2),'triangles',len(f2),'file',len(s)//1024,'KB, was',len(src)//1024,'KB with',len(F),'triangles; picture',len(b.getvalue())//1024,'KB')
