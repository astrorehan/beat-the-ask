"""High Tide. Last ferry out past a lagoon at the end of the afternoon."""
from math import pi, sin, cos, sqrt
from random import Random
from landscape import W, H, stars, sky, cloud


def palm(p,rng,x,y,lean,height,color,edge):
    # A continuous rib underlies the cut-out leaves and the small leaf gaps.
    with p.g(f'translate({x} {y}) scale({height/400}) rotate({lean})'):
        p.path('M-13 0 Q-29 -201 -4 -400 H5Q-10 -155 12 0Z',color)
        p.path('M-5 -385 Q-16 -292 -14 -218 L-18 -243 Z',edge)
        for i in range(1,32):
            t=i/33
            a=-35*(1-t)*t
            w=10-6*t
            p.line(a-w,-400*t,a+w,-400*t-4,color,4)
            p.line(a-w+2,-400*t,a-1,-400*t-2,edge,1.5,opacity=.53)
        for a,sz,flip in [(12,1.1,-1),(49,.92,-1),(-15,.89,1),(-42,.86,-1),
                           (41,1.05,1),(-68,.62,1),(-10,1.29,-1),(14,1.25,1),
                           (82,.76,1),(68,.61,-1)]:
            with p.g(f'translate(0 -397) scale({sz*flip} {sz}) rotate({a})'):
                p.path('M-1 2Q57 -84 153 13Q62 -72 3 6Z',color)
                for i in range(2,26):
                    t=i/26
                    xx=114*t+39*t*t
                    yy=-168*t+181*t*t
                    dx=rng.uniform(8,18)*(1.3-t*.83)
                    dy=(sin(t*pi)*.81+.32)*rng.uniform(24,39)
                    p.path(f'M{xx-3} {yy}q{dx*.48} {dy*.09} {dx} {dy*.86} l-4 -5 -1 9 Q{xx+2} {yy+9} {xx-5} {yy+6}Z',color)
                    if i%2:
                        p.path(f'M{xx} {yy} q3 {-rng.uniform(10,16)} {6+12*t} {-17+9*t} l-9 7 -3 9 -6 4Z',color)
                    if i%4==0:
                        p.line(xx,yy+2,xx+dx,yy+dy*.77,edge,1.04,opacity=.7)
        for i in range(4):
            p.circle(5*i-9,-391+(i%2)*6,6.8,color)


def mountain(p,rng,z,peak,color,light,x0=-30,x1=2030):
    phase=rng.random()*pi
    step=13
    def height(x):
        return peak*(.13+.31*sin(x*.0124+phase)**4+.042*sin(x*.034+phase)
                     + .76*abs(x-1047)/1000)*(.89+rng.uniform(-.049,.065))
    pts=[(x,z-height(x)) for x in range(x0,x1,step)]
    p.poly([(pts[0][0],z+3),*pts,(pts[-1][0],z+3)],color)
    for i,(x,y) in enumerate(pts[:-1]):
        nx,ny=pts[i+1]
        if (ny-y)*(x-1047)<0:
            p.poly([(x,y),(nx,ny),(x+(x-1047)*.087,z)],light,opacity=rng.uniform(.18,.5))


def sail(p,x,y,scale,rng,shade):
    with p.g(f'translate({x} {y}) scale({scale})'):
        p.path('M-45 0L54 -3L41 6H-31Z',shade)
        p.line(4,-96,4,0,shade,2)
        p.path('M0 -86V-11L-39 -6Q-8 -44 0 -86Z M10 -76L12 -8L44 -7Q31 -32 10 -76Z',shade)
        p.path('M0 -79V-24L-27 -20Q-4 -54 0 -79Z','#ffc375',opacity=.58)
        p.path('M6 -95L23 -90L6 -88Z','#a13658')
        for _ in range(20):
            off=rng.randrange(6,64)
            p.rect(rng.randint(-19,11),off,rng.randrange(9,24),2,shade,opacity=.57*(1-off/80))


def tropical(p,rng,x,y,length,a,side,ink,lit):
    with p.g(f'translate({x} {y}) rotate({a}) scale({length/160*side} {length/160})'):
        p.path('M0 0C-70 -81 -7 -143 47 -154L32 -128L49 -136L15 -84L43 -100L36 -74L13 -47L27 -53Q27 -31 0 0Z',ink)
        p.path('M0 0 Q-13 -87 47 -154 Q-7 -119 -11 -86 L-21 -102 L-15 -59 L-24 -63Z',lit,opacity=.6)
        p.path('M0 0Q-8 -94 43 -149 M3 -53L28 -83M5 -67L-11 -91M19 -112L28 -117',
               stroke=lit,sw=1.4,opacity=.79)


def lagoon(p):
    r=Random(414)
    sky(p,'watercolor',[(0,'#0e1839'),(.18,'#104672'),(.29,'#087792'),(.42,'#0faca6'),
                        (.497,'#6daead'),(.564,'#ffc073'),(.60,'#ff8160'),(1,'#033342')])
    p.glow(1109,548,603,'#fff4a0',.74,201)
    stars(p,r,239,['#a5fff8','#afeae9','#ffd398'],450,flash=10)
    for _ in range(47):
        x,y=r.randrange(-360,1974),r.randint(170,552)
        cloud(p,x,y,r.randint(187,625),r.randint(14,78),'#0f6681' if y<460 else '#3f8395',
              '#bafff0' if y<452 else '#ffad84',r,tilt=-r.randint(0,3),op=r.uniform(.23,.67))
    p.glow(1056,456,328,'#fd9a5e',.78)
    p.glow(1056,460,220,'#ffaf49',.63)
    p.circle(1056,494,156,p.gradient('star',['#fff9b9',(.32,'#ffce70'),(.72,'#ff8b50'),'#ee3651']))
    for i in range(7):
        y=489+i*15
        dx=sqrt(156**2-(y-494)**2)
        p.rect(1054-dx,y,dx*2+4,1.6+1.16*i,'#d55a50',opacity=.61)
    p.circle(1056,494,169,'none','#fffaca',1.1,opacity=.69)
    p.circle(1056,494,180,'none','#fffaca',1,opacity=.39,stroke_dasharray='8 22')
    for x,y,size in [(668,415,374),(784,390,201),(1170,453,286),(1079,434,303),(1080,495,186)]:
        p.poly([(x,y),(x+size,y-9),(x+size*.37,y+2)],'#fff1b3',opacity=.63)
    for x,y,s,a in [(1140,392,.98,9),(1186,373,.5,-16),(1172,359,.35,-5),(1230,356,.35,8),
                    (916,441,.74,-8),(940,432,.5,-22),(961,416,.37,10)]:
        p.path('M-21 -10 Q-6 -6 0 2 Q13 -7 21 -5 Q11 -5 0 9 Q-8 -3 -21 -10Z','#582e45',
               transform=f'translate({x} {y}) rotate({a}) scale({s})')
    mountain(p,r,589,190,'#546774','#f39275')
    mountain(p,r,593,119,'#285468','#b08881')
    mountain(p,r,599,112,'#13445a','#287577')
    p.glow(1070,589,445,'#ffa672',.88,131)
    p.rect(0,597,W,411,p.gradient('water',['#26cdb4',(.25,'#0c968e'),(.53,'#055372'),'#081631']))
    p.glow(1058,597,421,'#ffb478',1,113)
    p.glow(1058,601,235,'#ffef8b',1,248)
    for i in range(1956):
        t=r.random()**1.6
        y=597+t*405
        x=r.uniform(-51,2018)
        dx=r.uniform(4,29+169*t)
        high=abs(x+.5*dx-1062)<r.uniform(48,253)*(1-t*.5)
        shade=r.choice(['#ffe894','#fffbc3','#ffb257','#ff7946'] if high else 
                       ['#82fee4','#1ae6b3','#12869a','#147180','#ffe5ba'])
        p.poly([(x,y),(x+.81*dx,y-.35),(x+dx,y+(1+t)),(x+dx*.13,y+1+t*3)],shade,
               opacity=r.random()*(.52 if not high else .89)*(1-.68*t))
    for x,y,s in [(824,621,.46),(884,611,.25),(1143,658,.83),(1422,626,.34)]:
        sail(p,x,y,s,r,'#112238')
    for i in range(6):
        x=r.randrange(-360,1853)
        y=r.randint(704,936)
        w=r.randint(372,680)
        col='#46eac5' if y<790 else '#2ca1a0'
        with p.g(f'translate({x} {y}) scale({w/656} 1)',opacity=.74):
            p.path('M0 6C82 26 132 -14 193 -8C231 -6 251 6 276 8C332 15 378 1 406 -4Q481 -13 594 4L640 12Q452 -7 383 15C231 45 253 10 160 6Q45 32 0 6Z',col)
            p.path('M30 12Q87 17 158 -8L146 -14Q158 -11 185 -14L207 -10Q159 -9 94 12Z M350 7L460 -13L506 -6L482 -3L410 -1Z','#94f5d4')
    for scale,x0 in [(1,0),(-1,W)]:
        with p.g(f'translate({x0} 0) scale({scale} 1)'):
            lag='#052d3a'
            p.path('M0 478Q166 541 285 581Q573 628 720 659H0Z',lag)
            for _ in range(29):
                x=r.randint(173,654)
                y=538+x*.163+r.randint(-4,11)
                size=r.uniform(.074,.29)
                palm(p,r,x,y,r.randrange(-22,37),size*273,lag,'#07606a')
            p.path('M0 824 Q282 780 590 874 Q740 942 1120 1003 H0Z','#051a2e')
            group= [(24,-4,680),(146,24,495),(170,11,636)] if scale==1 else [
                (65,21,567),(133,9,453),(345,-3,340),(62,-6,700)]
            for x,lean,height in group:
                palm(p,r,x,888,lean,height,
                     '#07162a','#158585')
            for layer in range(3):
                for _ in range(48-layer*7):
                    x=r.uniform(-36,856)
                    y=856+71*layer+152*pow(x/840,1.7) if x>0 else 841
                    L=(1-.75*max(x/856,0))*r.uniform(90,290)
                    colors=[('#05314a','#0c6f76'),('#0a203c','#07586c'),('#08132c','#0b3554')]
                    tropical(p,r,x,y,L,r.uniform(-57,67),r.choice([-1,1]),*colors[layer])
    for i in range(5):
        x,y=r.randrange(894,1210),r.randint(607,733)
        p.glow(x,y,42,'#fff2ba',.55)
        p.star(x,y,r.uniform(7,13),'#fff9ce',r.uniform(12,17))

