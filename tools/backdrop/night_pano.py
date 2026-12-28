"""Star Fleet, all the way round. python night_pano.py <width> <samples> <out.png> [props]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *; import kit
W=int(sys.argv[1]); OUT=os.path.abspath(sys.argv[3])
for k,(a,b,e) in dict(hull=('#4b4688','#6a64ac',0),plate=('#5d57a0','#7f79c4',0),deep=('#28234f','#393370',0),win=('#ffcf70','#fff0b8',3.2),cyan=('#35dcff','#7bf0ff',3.4),pink=('#ff4fd0','#ff8ae4',3.0),burn=('#7fdcff','#ffffff',7)).items(): M[k]=mat(k,a,b,scale=.12,grime=0,bump=0,rough=.5,emit=e)
light((.92,.82,1),4.2,(50,0,-48),'#6a4bd0',1.0)
def turret(P,x,y,z,k,yaw):
    T=P@Matrix.Translation((x,y,z))@Matrix.Rotation(yaw,4,'Z'); obj(lathe([(k*1.15,0),(k,.3*k),(k,.4*k),(.01,.4*k)],18,False),'deep',P=T); obj(mesh([(-.8*k,-.9*k,.4*k),(.8*k,-.9*k,.4*k),(.9*k,.8*k,.4*k),(-.9*k,.8*k,.4*k),(-.6*k,-.6*k,1.0*k),(.6*k,-.6*k,1.0*k),(.7*k,.7*k,1.1*k),(-.7*k,.7*k,1.1*k)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]),'plate',P=T)
    for b in(-1,0,1): obj(lathe([(.10*k,0),(.09*k,2.0*k),(.13*k,2.05*k),(.13*k,2.3*k),(.01,2.3*k)],8),'hull',(b*.4*k,-.8*k,.72*k),(radians(82),0,0),1,T)
def ship(P,L,W_,neon='cyan',cls=0): # 0 battleship, 1 carrier, 2 cruiser
    W_*=(1,1.15,.72)[cls]; D=W_*(.46,.40,.62)[cls]; ST=[(-.5,.03,.12),(-.42,.22,.45),(-.28,.60,.8),(-.1,.90,1),(.18,1,1),(.38,.9,.95),(.5,.62,.7)]; prof=[(-1,0),(-1.04,-.22),(-.74,-.58),(-.2,-1),(.2,-1),(.74,-.58),(1.04,-.22),(1,0)]; v=[];n=len(prof)
    for y,w,d in ST: v+=[(q*w*W_/2,y*L,z*d*D) for q,z in prof]
    f=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(len(ST)-1) for k in range(n)]+[tuple((len(ST)-1)*n+k for k in range(n))]; obj(mesh(v,f),'hull',P=P)
    def wide(y):
        t=y/L
        for a,b in zip(ST,ST[1:]):
            if t<=b[0]: return (a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]))*W_/2
        return ST[-1][1]*W_/2
    for i in range(int(L*1.1)): # plates and boxes along the flanks and deck
        y=(-.42+R()*.88)*L; w=wide(y)
        for q in(-1,1):
            if R()<.75: obj(BOX,random.choice(['plate','deep','hull']),(q*w*1.0,y,-D*(.10+R()*.12)),(0,q*.16,0),(.5+R()*.4,1.5+R()*L*.07,D*(.05+R()*.08)),P)
            if R()<.5: obj(BOX,random.choice(['plate','deep']),(q*w*(.25+R()*.6),y,-.1),(0,0,0),(W_*(.03+R()*.08),1+R()*L*.05,.5+R()*W_*.03),P)
    for r,(z,fr,m) in enumerate(((-.13,1.045,'win'),(-.30,.955,neon))): # portholes
        for i in range(int(L*.62)):
            y=(-.40+i/(L*.62)*.86)*L
            if (R()<.38) or (r and i%3): continue
            for q in(-1,1): obj(BOX,m,(q*wide(y)*fr,y,D*z),(0,0,0),(.35,.42 if r==0 else 1.5,.34),P)
    for i in range(len(ST)-1): # a line of light along the deck edge
        a,b=ST[i],ST[i+1]
        for q in(-1,1):
            A=Vector((q*a[1]*W_/2,a[0]*L,.1)); B=Vector((q*b[1]*W_/2,b[0]*L,.1)); d=B-A; obj(BOX,neon,A+d/2,(0,0,math.atan2(d.y,d.x)),(d.length,.3,.28),P)
    for i in range(int(L*.9)): # armour plates low on the hull
        y=(-.34+R()*.78)*L; w=wide(y)
        for q in(-1,1): obj(BOX,random.choice(['plate','deep','deep']),(q*w*(.93-R()*.10),y,-D*(.42+R()*.12)),(0,q*.75,0),(.5,1.5+R()*L*.06,D*(.05+R()*.10)),P)
    for y,s in((.30,1),(-.05,.6)): # keel fins, swept back
        a=y*L; e=L*.10*s; g=D*.75*s; obj(mesh([(-.25,a-e,-D*.85),(.25,a-e,-D*.85),(.25,a+e,-D*.85),(-.25,a+e,-D*.85),(-.12,a+e*.5,-D*.9-g),(.12,a+e*.5,-D*.9-g),(.12,a+e*1.3,-D*.9-g),(-.12,a+e*1.3,-D*.9-g)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]),'plate',P=P)
    for q in(-1,1): # engine pods on the flanks
        obj(lathe([(.01,-L*.10),(D*.13,-L*.08),(D*.2,0),(D*.2,L*.14),(D*.15,L*.16)],14),'plate',(q*W_*.52,.30*L,-D*.30),(-pi/2,0,0),1,P); obj(lathe([(.01,0),(D*.13,0)],14),'burn',(q*W_*.52,.462*L,-D*.30),(-pi/2,0,0),1,P)
    k=W_*(.15,.10,.17)[cls]; P0=P
    if cls==1: # a flat runway with lights, and a small tower to one side
        obj(BOX,'plate',(0,-.02*L,.05),s=(W_*.62,L*.74,.35),P=P); [obj(BOX,'win' if i%2 else 'cyan',(q*W_*.24,(-.36+i*.05)*L,.4),s=(.35,L*.018,.12),P=P) for i in range(15) for q in(-1,1)]; P=P@Matrix.Translation((W_*.30,0,0))
    [turret(P,0,y*L,0,k*s,0) for y,s in((-.29,.85),(-.17,1.0)) if cls!=1]
    if cls!=1: turret(P,0,.37*L,0,k*.8,pi)
    y=.12*L; h=0 # the command tower, in setbacks
    for i,(a,b,c) in enumerate(((2.7,3.6,1.3),(2.1,2.7,1.5),(1.5,1.9,1.7),(2.1,1.1,.6),(.9,1.0,1.4),(.5,.5,1.0))[1 if cls else 0:5 if cls==2 else 6]):
        obj(BOX,('hull','plate','hull','plate','hull','deep')[i],(0,y,h),s=(a*k,b*k,c*k),P=P); obj(BOX,'plate',(0,y,h+c*k),s=(a*k*1.06,b*k*1.06,k*.09),P=P)
        rows=2 if i<3 else 1
        for r in range(rows):
            for side,(w,d) in enumerate(((a,b),(b,a))):
                N=max(3,int(w*k/.95))
                for j in range(N):
                    if R()<.35: continue
                    p=(j+.5)/N-.5
                    for q in(-1,1): obj(BOX,'win' if R()<.8 else neon,(p*w*k,y+q*d*k/2,h+c*k*(.3+r*.36)) if side==0 else (q*d*k/2,y+p*w*k,h+c*k*(.3+r*.36)),s=(.5,.14,.4) if side==0 else (.14,.5,.4),P=P)
        h+=c*k
    obj(lathe([(.10*k,0),(.05*k,2.6*k),(.01,2.7*k)],8),'plate',(0,y,h),P=P); obj(BOX,'plate',(0,y,h+.9*k),s=(1.7*k,.08*k,.08*k),P=P); obj(FIN,'pink',(0,y,h+2.5*k),s=.12*k,P=P); obj(lathe([(.01,0),(.35*k,.06*k),(.55*k,.2*k),(.62*k,.42*k)],18),'plate',(.75*k,y+.5*k,h*.72),(.9,0,.5),1,P)
    P=P0
    for q in(-1,0,1): obj(lathe([(D*.24,0),(D*.26,L*.03),(D*.2,L*.05)],20),'deep',(q*W_*.19,L*.49,-D*.36),(-pi/2,0,0),1,P); obj(lathe([(.01,0),(D*.17,0)],20),'burn',(q*W_*.19,L*.538,-D*.36),(-pi/2,0,0),1,P)
def station(P,r):
    ring=lambda a,b,m,z=0: obj(lathe([(a,-b),(a+b,-b*.6),(a+b,b*.6),(a,b),(a-b*.5,b*.5),(a-b*.5,-b*.5),(a,-b)],72,False),m,(0,0,z),P=P)
    ring(r,r*.07,'hull'); ring(r*1.055,r*.012,'cyan'); ring(r*.62,r*.035,'plate',r*.16)
    for i in range(72): obj(BOX,'win',(r*1.075*cos(i*pi/36),r*1.075*sin(i*pi/36),r*.025),(0,0,i*pi/36),(.4,r*.03,r*.014),P)
    for i in range(6): obj(BOX,'plate',(0,0,-r*.02),(0,0,i*pi/3),(r*2,r*.03,r*.03),P)
    obj(lathe([(.01,-r*.55),(r*.03,-r*.3),(r*.12,-r*.2),(r*.15,0),(r*.15,r*.18),(r*.09,r*.3),(r*.05,r*.55),(.01,r*.9)],28,False),'plate',P=P); obj(lathe([(r*.152,r*.05),(r*.152,r*.08)],28),'win',P=P); obj(lathe([(r*.152,r*.13),(r*.152,r*.15)],28),'cyan',P=P)
if 'props' in sys.argv:
    
    for k in range(3): ship(Matrix.Translation((k*56,0,0))@Matrix.Rotation(radians((62,-68,74)[k]),4,'Z')@Matrix.Scale(1,4),46,12,('cyan','pink','cyan')[k],k)
    shoot(W,W//3,OUT,((56,-120,12),168,84)); sys.exit()
CL_=[0]
def put(az,d,z,L,turn,neon='cyan'): x,y=at(az,d); ship(Matrix.Translation((x,y,z))@Matrix.Rotation(facing(x,y)+radians(turn),4,'Z'),L,L*.26,neon,(0,1,2,0,2,1)[CL_[0]%6]); CL_[0]+=1
for az,d,z,L,t,n in((-14,360,16,120,70,'cyan'),(26,430,58,84,-62,'pink'),(62,340,12,100,112,'cyan'),(104,400,40,130,-75,'cyan'),(142,360,10,140,64,'pink'),(-172,430,52,110,-110,'cyan'),(-132,350,18,120,72,'cyan'),(-92,420,46,110,-66,'pink'),(-46,400,44,80,118,'cyan')): put(az,d,z,L,t,n)
for az,d,z,L,t in((4,620,84,110,-80),(44,640,30,120,66),(84,650,92,110,75),(126,620,22,110,-70),(172,650,20,120,80),(-152,640,98,110,60),(-112,650,22,110,-72),(-72,640,96,100,70),(-34,640,90,100,-66)): put(az,d,z,L,t)
for az,d,z,r in((42,600,110,46),(-160,620,6,44)): x,y=at(az,d); station(Matrix.Translation((x,y,z))@Matrix.Rotation(facing(x,y),4,'Z')@Matrix.Rotation(radians(16),4,'X')@Matrix.Rotation(radians(9),4,'Y'),r)
shoot(W,int(W*(HI-LO)/360),OUT)
