"""Shared parts for the painted backgrounds: materials, arches, towers, islands, trees, camera. Free: needs only `pip install bpy`."""
import bpy, sys, math, random
from math import sin, cos, pi, radians
from mathutils import Vector, noise, Matrix, Euler
SPP = int(sys.argv[2]); LO, HI = -14, 20   # degrees below and above the horizon that the panorama covers
random.seed(4); R = random.random
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def lin(h): return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/3294 for i in (1,3,5)]+[1]
NIGHT = 'night' in sys.argv[0]; HAZE = lin('#3a1f74' if NIGHT else '#a9d6f0'); FAR = [60, 620, .80] if not NIGHT else [60, 700, .72]
def mat(name, a, b, scale=.6, brick=False, rough=.8, metal=0, emit=0, grime=.35, bump=.4, tiles=False, stretch=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; N.clear(); add = N.new
    out = add('ShaderNodeOutputMaterial'); p = add('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    g = add('ShaderNodeNewGeometry'); n = add('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 7; mp = add('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1,1,stretch); L.new(g.outputs['Position'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs['Vector'])
    r = add('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[1].position = .64; r.color_ramp.elements[0].color = lin(a); r.color_ramp.elements[1].color = lin(b); L.new(n.outputs[0], r.inputs[0]); col = r.outputs[0]
    ao = add('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 1.6; ao.samples = 4
    mx = add('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L.new(col, mx.inputs[6]); rr = add('ShaderNodeValToRGB'); rr.color_ramp.elements[0].position = .25; rr.color_ramp.elements[0].color = lin('#7a6f9a'); rr.color_ramp.elements[1].position = .85; L.new(ao.outputs['AO'], rr.inputs[0]); L.new(rr.outputs[0], mx.inputs[7]); col = mx.outputs[2]
    if grime: # moss and stains gather in patches
        n2 = add('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = .16; n2.inputs['Detail'].default_value = 9; L.new(g.outputs['Position'], n2.inputs['Vector']); r2 = add('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .55; r2.color_ramp.elements[1].position = .72; r2.color_ramp.elements[1].color = (grime,)*3+(1,); L.new(n2.outputs[0], r2.inputs[0]); m2 = add('ShaderNodeMix'); m2.data_type = 'RGBA'; L.new(r2.outputs[0], m2.inputs[0]); L.new(col, m2.inputs[6]); m2.inputs[7].default_value = lin('#6f8f4a'); col = m2.outputs[2]
    if bump:
        b_ = add('ShaderNodeBump'); b_.inputs['Strength'].default_value = bump; b_.inputs['Distance'].default_value = .25
        if tiles: q = add('ShaderNodeTexWave'); q.inputs['Scale'].default_value = 1.3; L.new(g.outputs['Position'], q.inputs['Vector']); L.new(q.outputs[1], b_.inputs['Height'])
        else: v = add('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = .75; L.new(g.outputs['Position'], v.inputs['Vector']); vr = add('ShaderNodeValToRGB'); vr.color_ramp.elements[1].position = .07; L.new(v.outputs[0], vr.inputs[0]); L.new(vr.outputs[0], b_.inputs['Height'])
        L.new(b_.outputs[0], p.inputs['Normal'])
    L.new(col, p.inputs['Base Color'])
    if emit: L.new(col, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = emit
    c = add('ShaderNodeCameraData'); mr = add('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = FAR[0]; mr.inputs['From Max'].default_value = FAR[1]; mr.inputs['To Max'].default_value = FAR[2]; mr.inputs['To Min'].default_value = .02; L.new(c.outputs['View Distance'], mr.inputs[0]); e = add('ShaderNodeEmission'); e.inputs[0].default_value = HAZE; ms = add('ShaderNodeMixShader'); L.new(mr.outputs[0], ms.inputs[0]); L.new(p.outputs[0], ms.inputs[1]); L.new(e.outputs[0], ms.inputs[2]); L.new(ms.outputs[0], out.inputs[0]); return m
M = dict(stone=mat('stone','#d9c9a8','#f6ebd2'), trim=mat('trim','#efe3c8','#fffaf0',grime=.15,bump=.1), dark=mat('dark','#4c4a6b','#6a6488',grime=0,bump=0), roof=mat('roof','#c2573a','#e88a52',grime=.25,tiles=True,bump=.8), teal=mat('teal','#2f8f9a','#57c2bd',grime=.1,bump=0,rough=.45), gold=mat('gold','#f0b63c','#ffd978',metal=.55,rough=.35,grime=0,bump=0),
  rock=mat('rock','#a08a86','#dcc4a4',scale=.22,grime=.6,bump=.35), grass=mat('grass','#5fa83c','#a4d653',scale=.3,grime=0,bump=0), leaf=mat('leaf','#2f7f3c','#8ccb4a',scale=.5,grime=0,bump=0), leaf2=mat('leaf2','#e07fa0','#ffc6d2',scale=.5,grime=0,bump=0), wood=mat('wood','#6d4a35','#8f6547',grime=0), water=mat('water','#7cc6ee','#ffffff',scale=.9,stretch=.09,grime=0,bump=0,emit=.7), cloud=mat('cloud','#f3f8ff','#ffffff',grime=0,bump=0,rough=1,emit=.22), flag=mat('flag','#d8433b','#f0684e',grime=0,bump=0))
COL = S.collection; SKIN = {}
def obj(me, m, loc=(0,0,0), rot=(0,0,0), s=(1,1,1), P=None):
    k = (me.name, m)
    if k not in SKIN: q = me if not me.materials else me.copy(); q.materials.clear(); q.materials.append(M[m]); SKIN[k] = q
    o = bpy.data.objects.new('o', SKIN[k])
    A = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(s if hasattr(s,'__len__') else (s,)*3)); o.matrix_world = (P or Matrix()) @ A; COL.objects.link(o); return o
def mesh(v, f, smooth=False):
    me = bpy.data.meshes.new('m'); me.from_pydata(v, [], f); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    return me
def lathe(pts, n=20, smooth=True):
    v = [(r*cos(2*pi*i/n), r*sin(2*pi*i/n), z) for r, z in pts for i in range(n)]; f = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(len(pts)-1) for i in range(n)]; return mesh(v, f, smooth)
def shape(loops, d, bevel=.04): # a flat outline with holes, given depth
    c = bpy.data.curves.new('c','CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = d/2; c.bevel_depth = bevel
    for l in loops: sp = c.splines.new('POLY'); sp.points.add(len(l)-1); sp.use_cyclic_u = True; [setattr(sp.points[i],'co',(x,y,0,1)) for i,(x,y) in enumerate(l)]
    o = bpy.data.objects.new('t', c); me = bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o); me.transform(Matrix.Rotation(pi/2,4,'X')); return me
def arch(w, h, x=0, y=0, n=12): return [(x-w/2,y),(x+w/2,y)]+[(x+w/2*cos(a*pi/n), y+h-w/2+w/2*sin(a*pi/n)) for a in range(n+1)]
BAY = shape([[(-1,0),(1,0),(1,3.2),(-1,3.2)], arch(1.25,2.55,0,.2)], .35); FRAME = shape([arch(1.5,2.72,0,.12), arch(1.25,2.55,0,.2)], .5, .03)
COLM = lathe([(.34,0),(.34,.16),(.27,.2),(.24,.3),(.21,2.5),(.26,2.6),(.33,2.75),(.33,2.95)],14); BOX = mesh([(x,y,z) for x in(-.5,.5) for y in(-.5,.5) for z in(0,1)], [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
def dome(n=28, ribs=14):
    v=[];f=[]; K=14
    for j in range(K+1):
        a=j/K*pi/2
        for i in range(ribs*4): r=cos(a)*(1+(.05 if i%4==0 else 0)); q=2*pi*i/(ribs*4); v.append((r*cos(q),r*sin(q),1.08*sin(a)))
    N=ribs*4; f=[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(K) for i in range(N)]; return mesh(v,f,True)
DOME=dome(); FIN=lathe([(.0,2.2),(.05,1.4),(.12,1.1),(.3,.9),(.34,.7),(.2,.45),(.1,.35),(.25,.1),(.45,0)],12); PED=shape([[(-1,0),(1,0),(0,.5)],[(-.72,.09),(.72,.09),(0,.40)]],.4,.02)
def leaves(n, r, size, flat=.8):
    v=[];f=[]
    for _ in range(n):
        d=Vector((R()*2-1,R()*2-1,R()*2-1)).normalized(); c=d*r*(.72+.32*R()+.2*noise.noise(d*2)); c.z*=flat; u=d.cross(Vector((R()-.5,R()-.5,R()-.5))).normalized(); w=(d+u.cross(d)*.7).normalized(); k=len(v); s=size*(.6+.8*R()); v+=[c-u*s, c-w*s*.5, c+u*s, c+w*s*.5]; f.append((k,k+1,k+2,k+3))
    b=lathe([(0.01,-r*.7*flat),(r*.6,-r*.45*flat),(r*.76,0),(r*.6,r*.45*flat),(.01,r*.7*flat)],10); 
    k=len(v); v+=[tuple(q.co) for q in b.vertices]; f+=[tuple(i+k for i in p.vertices) for p in b.polygons]; return mesh(v,f)
CL=[leaves(420,1,.16) for _ in range(3)]; CP=[c.copy() for c in CL]; IVY=[leaves(130,.6,.13,1.5) for _ in range(3)]
def tree(P,x,y,z,h,pink=False):
    obj(lathe([(.22*h/4,0),(.12*h/4,h*.5),(.07*h/4,h)],7),'wood',(x,y,z),(R()*.2-.1,R()*.2-.1,0),1,P)
    for a,b,c,s in ((0,0,1,.40),(.30,.1,.8,.30),(-.28,.14,.85,.32),(.06,-.3,.78,.30),(.05,.05,1.25,.27)): obj(random.choice(CP if pink else CL),'leaf2' if pink else 'leaf',(x+a*h,y+b*h,z+c*h),(R()*3,R()*3,R()*6),s*h,P)
def ivy(P,x,y,z,s=1): 
    for k in range(3): obj(random.choice(IVY),'leaf',(x+R()*.8*s,y,z-k*.8*s),(0,0,R()*6),s*(1-.2*k),P)
def tower(P,x,y,z,r,floors,roof='teal'):
    n=max(6,round(2*pi*r/2)); T=P@Matrix.Translation((x,y,z)); h=0
    obj(lathe([(r*1.25,-3),(r*1.22,.0),(r*1.12,.35),(r*1.12,.7)],n*2,False),'stone',P=T); h=.7
    for k in range(floors):
        obj(lathe([(r*.86,h),(r*.86,h+3.2)],n*2),'dark',P=T)
        for i in range(n):
            a=2*pi*i/n; ap=r*cos(pi/n); s=2*r*sin(pi/n)/2; Q=T@Matrix.Rotation(a,4,'Z'); obj(BAY,'stone',(0,-ap,h),s=(s,1,1),P=Q); obj(FRAME,'trim',(0,-ap-.08,h),s=(s,1,1),P=Q); q=a+pi/n; obj(COLM,'trim',(r*1.03*sin(q),-r*1.03*cos(q),h),s=(.8,.8,1.08),P=T)
            if R()<.11: ivy(Q,-.4,-ap-.45,h+3.2,.9)
        obj(lathe([(r*1.0,h+3.15),(r*1.14,h+3.3),(r*1.2,h+3.6),(r*1.05,h+3.7),(0.01,h+3.7)],n*2,False),'trim',P=T); h+=3.7
        if k%2: r*=.8; n=max(6,round(2*pi*r/2))
    if roof:
        obj(lathe([(r*.96,h),(r*.96,h+.7),(r*1.04,h+.8)],32),'stone',P=T); obj(DOME,roof,(0,0,h+.8),s=r*.98,P=T); obj(FIN,'gold',(0,0,h+.7+r*1.05),s=.45*r,P=T)
    else:
        for i in range(n*2):
            if R()<.7: a=pi*i/n; obj(BOX,'stone',(r*cos(a),r*sin(a),h),(0,0,a),(.6,1,.5+R()*1.6),T)
    return h
def hall(P,x,y,z,nx,ny,floors,rot=0,roof='roof'):
    T=P@Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z'); obj(BOX,'stone',(0,0,-3),s=(nx*2+1.6,ny*2+1.6,3.3),P=T); obj(BOX,'trim',(0,0,.3),s=(nx*2+1,ny*2+1,.35),P=T); h=.65
    for k in range(floors):
        obj(BOX,'dark',(0,0,h),s=(nx*2-1,ny*2-1,3.2),P=T)
        for side in range(4):
            n,off=(nx,ny) if side%2==0 else (ny,nx); Q=T@Matrix.Rotation(side*pi/2,4,'Z')
            for i in range(n):
                obj(BAY,'stone',((i-(n-1)/2)*2,-off,h),P=Q); obj(FRAME,'trim',((i-(n-1)/2)*2,-off-.1,h),P=Q)
                if R()<.08: ivy(Q,(i-(n-1)/2)*2,-off-.5,h+3.3,.9)
            for i in range(n+1): obj(COLM,'trim',((i-n/2)*2,-off-.3,h),s=(1,1,1.08),P=Q)
        obj(BOX,'trim',(0,0,h+3.2),s=(nx*2+1.3,ny*2+1.3,.3),P=T); obj(BOX,'gold' if k==floors-1 else 'stone',(0,0,h+3.5),s=(nx*2+.9,ny*2+.9,.22),P=T); h+=3.75
    if roof:
        w=nx+.9; d=ny+.9; e=w*.5; obj(mesh([(-w,-d,h),(-w,d,h),(0,-d,h+e),(0,d,h+e),(w,-d,h),(w,d,h)],[(0,2,3,1),(2,4,5,3)]),roof,P=T)
        for q in(-1,1): obj(PED,'trim',(0,q*d*.98,h),s=(w,1,w),P=T); obj(BOX,'dark',(0,q*(d-.4),h),s=(w*.7,.2,w*.2),P=T)
        obj(FIN,'gold',(0,-d,h+e),s=.8,P=T)
    return h
def island(x,y,z,r,depth,seed):
    v=[];f=[];n=72;K=22; o=Vector((seed*7.3,seed*3.1,0))
    def rim(a): return r*(1+.22*noise.noise(Vector((cos(a)*1.4,sin(a)*1.4,seed*2.7))))
    for j in range(K+1):
        t=j/K; pr=(1-t)**.62*(.9+.14*sin(t*19+seed))+.02
        for i in range(n):
            a=2*pi*i/n; b=rim(a)*pr*(1+.20*noise.fractal(Vector((cos(a)*3,sin(a)*3,t*2.4))+o,1,2,4)); v.append((b*cos(a),b*sin(a),-depth*t*(1+.25*noise.noise(Vector((cos(a)*2,sin(a)*2,seed)))) ))
    f=[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(K) for i in range(n)]; T=Matrix.Translation((x,y,z)); obj(mesh(v,f),'rock',P=T)
    G=[(0,0,.5)]; F=[]
    for q,zz in((.5,.5),(.9,.35),(1.02,.0),(1.0,-.9)): G+=[(rim(2*pi*i/n)*q*cos(2*pi*i/n),rim(2*pi*i/n)*q*sin(2*pi*i/n),zz-(R()*1.6 if zz<0 else 0)) for i in range(n)]
    F=[(0,1+i,1+(i+1)%n) for i in range(n)]+[(1+j*n+i,1+(j+1)*n+i,1+(j+1)*n+(i+1)%n,1+j*n+(i+1)%n) for j in range(3) for i in range(n)]; obj(mesh(G,F),'grass',P=T)
    for i in range(int(r*1.7)): a=R()*2*pi; obj(random.choice(CL),'leaf',(rim(a)*.97*cos(a),rim(a)*.97*sin(a),.3),(0,0,R()*6),.6+R()*1.3,T)
    return T, rim
def fall(T,x,y,w,h):
    v=[];K=26
    for j in range(K+1): t=j/K; v+=[(-w/2*(1+t*.7),-3*t**.4,-h*t),(w/2*(1+t*.7),-3*t**.4,-h*t)]
    a=math.atan2(y,x)+pi/2; o=obj(mesh(v,[(2*j,2*j+1,2*j+3,2*j+2) for j in range(K)],True),'water',(x,y,.4),(0,0,a),1,T)
def at(az,d): a=radians(az); return d*sin(a), d*cos(a)
def aqueduct(a0,d0,a1,d1,z,h,tiers=2,miss=()):
    A=Vector(at(a0,d0)); B=Vector(at(a1,d1)); L=(B-A).length; k=h/3.2; n=int(L/(2*k)); ang=math.atan2(B.y-A.y,B.x-A.x); T=Matrix.Translation((A.x,A.y,z))@Matrix.Rotation(ang,4,'Z')
    for t in range(tiers):
        for i in range(n):
            if (t,i) in miss: continue
            obj(BAY,'stone',((i+.5)*2*k,0,t*h*1.08),s=(k,k*2.2,k),P=T); obj(FRAME,'trim',((i+.5)*2*k,-k*.12,t*h*1.08),s=(k,k*2.2,k),P=T); obj(BOX,'trim',((i+.5)*2*k,0,t*h*1.08+h),s=(2*k,k*1.1,h*.08),P=T)
            for q in(0,1): obj(BOX,'stone',((i+q)*2*k,0,t*h*1.08-(h*2.5 if t==0 else 0)),s=(k*.8,k*1.25,h*1.05+(h*2.5 if t==0 else 0)),P=T)
            if R()<.3: ivy(T,(i+R())*2*k,-k*.7,t*h*1.08+h,k*.7)
def facing(x,y): return -math.atan2(x,y)
def city(az,d,z,r,seed,big):
    x,y=at(az,d); T,rim=island(x,y,z,r,r*1.35,seed); T=T@Matrix.Rotation(facing(x,y),4,'Z'); return T
def puff():
    me=[]; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=1); o=bpy.context.object; me=o.data; bpy.data.objects.remove(o); s=Vector((R()*99,R()*99,0))
    for q in me.vertices: d=q.co.normalized(); q.co=d*(.72+.62*abs(noise.noise(d*1.5+s))+.34*abs(noise.noise(d*3.3+s))+.15*abs(noise.noise(d*7+s)))
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); return me
PF=[puff() for _ in range(5)]

def light(sun_c, sun_e, rot, sky, sky_e):
    s=bpy.data.lights.new('s','SUN'); s.energy=sun_e; s.angle=.02; s.color=sun_c; o=bpy.data.objects.new('s',s); o.rotation_euler=[radians(q) for q in rot]; COL.objects.link(o)
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=lin(sky); b.inputs[1].default_value=sky_e
def shoot(w,h,out,ortho=None):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); c.clip_end=2000; COL.objects.link(o); S.camera=o
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho[1]; o.location=ortho[0]; o.rotation_euler=(radians(ortho[2]),0,0)
    else: c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; c.longitude_min=-pi; c.longitude_max=pi; c.latitude_min=radians(LO); c.latitude_max=radians(HI); o.location=(0,0,3); o.rotation_euler=(pi/2,0,0)
    S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.cycles.diffuse_bounces=2; S.render.film_transparent=True; S.render.resolution_x=w; S.render.resolution_y=h; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=out; print('objects',len(COL.objects),flush=True); bpy.ops.render.render(write_still=True)
