"""Turns a render into a painted picture: flat brush strokes with clean edges, richer colour, a soft ink line."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter as uf, gaussian_filter as gf
im=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32)/255; a=im[...,3]; c=im[...,:3]; r=int(sys.argv[3]) if len(sys.argv)>3 else 3
pm=c*a[...,None]; k=r+1; best=np.full(a.shape,9.,np.float32); out=pm.copy(); oa=a.copy(); lum=pm@np.array([.3,.59,.11],np.float32); s=r//2+ (r%2)
m=np.stack([uf(pm[...,i],k) for i in range(3)],-1); ma=uf(a,k); v=uf(lum*lum,k)-uf(lum,k)**2+.3*(uf(a*a,k)-ma**2)
for dy in(-s,s):
    for dx in(-s,s):
        q=np.roll(v,(dy,dx),(0,1)); w=q<best; best=np.where(w,q,best); out=np.where(w[...,None],np.roll(m,(dy,dx),(0,1)),out); oa=np.where(w,np.roll(ma,(dy,dx),(0,1)),oa)
out=.62*out+.38*pm; oa=.62*oa+.38*a; o=out/np.maximum(oa,.004)[...,None]; g=o.mean(-1,keepdims=True); o=g+(o-g)*1.28; o=np.clip(o,0,1); o=o+(o*o*(3-2*o)-o)*.45
l=o@np.array([.3,.59,.11],np.float32); e=np.clip((gf(l,2.2)-gf(l,.7))*3.2-.03,0,.45)[...,None]; o=o*(1-e)+o*np.array([.32,.26,.42])*e
Image.fromarray((np.clip(np.dstack([o,oa]),0,1)*255).astype(np.uint8)).save(sys.argv[2])
