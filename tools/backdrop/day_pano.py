"""Sky Ruins, all the way round. python day_pano.py <width> <samples> <out.png> [props]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *; import kit
W=int(sys.argv[1]); OUT=os.path.abspath(sys.argv[3])
light((1,.90,.72),4.6,(52,0,-52),'#8fbcff',.95)
if 'props' in sys.argv: # three small islands for the nations' flags, side by side
    for k in range(3):
        T,rim=island(k*24,0,0,8.0+k*.3,8.5,31+k)
        if k==0: tower(T,-2.5,1,.4,1.7,2,None); tree(T,4,0,.4,4.2); tree(T,-6,-1,.3,3,True); tree(T,5.6,-2,.2,2.6)
        if k==1: hall(T,1.5,1.5,.4,2,2,1); tree(T,-4.6,0,.4,4.6); tree(T,6,-1.5,.2,3); fall(T,-1.5,-7.2,1.2,9)
        if k==2: tower(T,3,1,.4,1.6,2); tree(T,-3.5,.5,.4,4.4,True); tree(T,-6,-1.5,.2,2.8); tree(T,6.2,-1.5,.2,2.6)
    shoot(W,W//3,OUT,((24,-120,.3),72,90)); sys.exit()
def big(az,d,z,s): T=city(az,d,z,46,s,1); tower(T,0,8,1.2,10,4); hall(T,-21,2,.6,5,4,2,.2); hall(T,21,0,.6,5,4,2,-.2); tower(T,-34,8,.6,4.5,3,'roof'); [tree(T,(33+R()*5)*cos(k*.62),(33+R()*5)*sin(k*.62),.4,5+R()*3,k%5==0) for k in range(10)]; fall(T,-9,-41,5,48)
def dome_isle(az,d,z,s): T=city(az,d,z,30,s,0); tower(T,0,2,.6,7,4); hall(T,-14,-2,.6,4,3,2,.3); [tree(T,23*cos(k*1.3),21*sin(k*1.3),.4,5+R()*2) for k in range(5)]; fall(T,5,-27,4,34)
def temple(az,d,z,s): T=city(az,d,z,32,s,0); hall(T,2,3,.6,6,4,2); tower(T,-15,-1,.6,4.5,4,'roof'); [tree(T,24*cos(k*1.2+.3),22*sin(k*1.2+.3),.4,5+R()*2,k==2) for k in range(5)]
def garden(az,d,z,s): T=city(az,d,z,26,s,0); tower(T,6,3,.6,3.6,2,None); [tree(T,(8+R()*11)*cos(k*1.05),(8+R()*9)*sin(k*1.05),.4,6+R()*3,k%3==0) for k in range(7)]; fall(T,-4,-23,3.5,30)
big(-3,300,4,1); dome_isle(-39,330,30,3); temple(38,350,22,5); garden(76,320,16,14); big(114,350,14,15); temple(152,330,28,16); dome_isle(-171,340,14,17); garden(-134,320,30,18); temple(-104,350,10,19); garden(-73,340,34,20)
for az,d,z,r,s in((-20,520,70,32,7),(20,560,62,36,8),(57,520,76,30,10),(95,540,66,34,11),(133,560,80,32,12),(172,540,72,36,13),(-152,560,78,30,21),(-118,520,72,34,22),(-55,560,74,32,23)): T=city(az,d,z,r,s,0); tower(T,0,0,.6,r*.22,4); hall(T,r*.42,0,.6,4,4,2); fall(T,0,-r*.95,r*.12,r*1.4)
aqueduct(-66,430,-46,470,-14,30,1); aqueduct(47,470,66,430,-14,30,1); aqueduct(168,440,186,460,-14,30,1)
for i in range(820):
    az=R()*360; d=150+R()*360; x,y=at(az,d); s=(6+R()*9)*(d/170)**.8; obj(random.choice(PF),'cloud',(x,y,-d*.205-4+R()*6),(0,0,R()*6),(s*1.7,s*1.7,s*(.6+R()*.4)))
shoot(W,int(W*(HI-LO)/360),OUT)
