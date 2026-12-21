"""Velour. Night-time rooftop above the candy-colored clouds."""
from math import sin,cos,pi
from random import Random
from landscape import sky, stars, meteor, W, H, skyline

NIGHT='#160f2b'
PEARL='#ffe3db'
CREAM='#fff5c8'
PINK='#f26d9b'


def soft_cloud(p,x,y,w,color,glow,rng,opacity=1):
    # Scalloped tops and two reflected rims give the cloud some body.
    with p.g(f'translate({x} {y}) scale({w/620})',opacity=opacity):
        caps=((9,50,54),(111,12,87),(226,14,62),(342,-5,135),(435,32,61),(502,43,73),(587,60,57))
        for layer in range(3):
            offset=12*layer
            for k,(bx,by,size) in enumerate(caps):
                rad=size+7*layer
                fill=glow if layer==0 else PINK if layer==1 else color
                p.circle(bx,by+offset,rad,fill,opacity=.92)
            p.rect(9,43+offset,602,188,color)
        for i in range(12):
            bx,by,rad=rng.choice(caps)
            rr=rad*rng.uniform(.12,.48)
            xx,yy=bx-rng.uniform(-1,.82)*(rad-rr),by+rng.uniform(0,.53)*rad
            p.path(f'M{xx-rr} {yy}q{rr} {-rr*1.85} {2*rr} 0q{-rr} {-rr*1.25} {-2*rr} 0',glow,opacity=.15)


def cat(p,x,y,k):
    with p.g(f'translate({x} {y}) scale({k})'):
        p.path('M-38 -21Q-48 -69 -20 -96Q-36 -112 -35 -135L-42 -174Q-18 -174 -9 -151Q6 -155 19 -150L45 -171L42 -130Q50 -107 26 -92Q58 -82 67 -34Q69 -6 46 -3L-30 -3Q-52 -5 -38 -21Z',NIGHT)
        p.path('M-29 -6Q-109 -7 -132 -61Q-151 -111 -107 -116Q-71 -115 -80 -87C-85 -67 -110 -83 -104 -88C-91 -98 -109 -105 -117 -91Q-130 -60 -91 -40Q-75 -28 -17 -26Z',NIGHT)
        p.path('M19 -151L44 -170L39 -144L37 -162Z M-39 -170L-14 -151L-34 -163Z M46 -12 Q77 -35 26 -92Q61 -63 46 -12Z','#e07499')
        p.path('M-16 -89 Q4 -80 29 -89',stroke='#fcae90',sw=3)
        for v in [-1,1]:
            with p.g(f'scale({v} 1)'):
                p.path('M22 -119L63 -124M23 -116L70 -112M21 -112L62 -100',stroke=NIGHT,sw=2.5)


def dream(p):
    rng=Random(531)
    sky(p,'pink',[(0,'#1c123e'),(.13,'#271554'),(.38,'#813382'),(.56,'#ce5fa2'),
                    (.66,'#fa87a2'),(.83,'#83388e'),(1,'#280f4b')])
    for i in range(9):
        y=rng.randint(113,546)
        p.path(f'M-312 {y+40}Q1102 {y+42} 2413 {y-449}Q1361 {y+185} -312 {y+200}Z',
               '#ae8ded',opacity=.045)
    p.glow(1169,401,594,'#ff7191',.72,448)
    p.glow(1005,482,391,'#ffb182',.46,241)
    stars(p,rng,491,['#f8bccc','#ffe9df','#fff09e','#ffd78d'],570,r=1.86,flash=48)
    # Dark side of the moon is transparent. Stars remain visible within the curve.
    with p.g('translate(1086 455) rotate(-23)'):
        p.circle(0,0,172,'none',PEARL,1.1,opacity=.48)
        p.circle(0,0,190,'none',PEARL,1.4,opacity=.35,stroke_dasharray='2 9')
        p.path('M-49 -145A155 155 0 1 0 145 54A139 139 0 0 1 -49 -145Z',
               p.gradient('moon',['#fffada','#ffebb3','#ffbd97']),CREAM,2)
        p.path('M-106 -119 A160 160 0 0 0 67 146 M-41 -155 A143 143 0 0 0 -38 -24',
               stroke='#ffe5af',sw=2.5,opacity=.48)
        p.glow(-103,57,90,CREAM,.75)
        p.star(-98,59,26,CREAM,47,.14,16)
        p.glow(37,-49,84,CREAM,.37)
        p.star(37,-49,28,CREAM,39)
        p.star(86,-81,11,PEARL,15)
    for x,y in [(100,611),(618,460),(812,390),(1244,280),(1312,428),(1697,504)]:
        meteor(p,x,y,rng.randint(123,488),-19,'#ffdbcc',.79)
    for i in [1,-1]:
        with p.g(f'translate({1000-i*1000} 0) scale({i} 1)'):
            p.path('M-88 70 Q543 532 891 -41',stroke='#ffbecb',sw=2.2,opacity=.65)
            for j in range(1,9):
                t=j/9
                x=-88*(1-t)**2+1086*t*(1-t)+891*t*t
                y=70*(1-t)**2+1064*t*(1-t)-41*t*t
                drop=rng.randint(40,165)
                p.line(x,y,x,y+drop,'#ffc1ae',1.17,opacity=.73)
                p.circle(x,y+drop*.46,4,CREAM)
                p.glow(x,y+drop,48,'#ffa66f',.73)
                p.star(x,y+drop,rng.randrange(6,18),CREAM,rng.randrange(14,28),.33,8)
    skyline(p,rng,795,302,52,['#6a386f','#733269','#5d3366'],'#ffb799',
            ['#ffc78d','#ff7e78','#c778a2'])
    for x,y,w in [(-112,523,650),(284,646,420),(483,692,550),(941,717,608),
                  (1200,641,441),(1395,598,604),(1710,482,512)]:
        soft_cloud(p,x,y,w,'#943e86','#ffddc8',rng,.9)
    skyline(p,rng,907,237,92,['#291848','#3e1c44','#42215b'],'#ff8d84',
            ['#ff986c','#a457c1','#ff89b4'])
    for x,y,w in [(-261,740,880),(378,888,647),(904,928,676),(1301,893,714),(1534,771,624)]:
        soft_cloud(p,x,y,w,'#48205e','#ffc2d7',rng)
    p.path('M0 681L412 579L760 738L688 738V1012H0Z M1084 818L1724 575L2000 682V1003H1245V825Z',NIGHT)
    p.path('M0 673L411 577L760 738L404 603L0 694Z M1084 818L1724 575L2000 682L1728 609L1109 830Z','#571f50')
    p.path('M0 669L410 574L775 741L412 582Z M1080 820L1723 572L2000 679L1724 582Z','#ed7481')
    for x,y in [(124,719),(283,715),(1421,766),(1540,760),(1855,742)]:
        for i in range(3):
            p.rect(x+i*22,y,17,55,'#f27989' if i%2 else '#ecab77')
            p.rect(x+i*22,y+29,18,4,NIGHT)
        p.glow(x+38,y+15,87,'#ff6b6a',.47)
    p.rect(0,852,W,150,NIGHT)
    p.rect(550,771,831,12,NIGHT)
    for i in range(16):
        p.rect(572+i*53,780,5,90,NIGHT)
    cat(p,874,775,.98)
    cat(p,1789,617,1.12)
    p.glow(1043,645,308,'#e66f8a',.36,75)
    p.rect(0,0,W,H,p.gradient('filter',[(0,'#0a0d29',.24),(.5,'#211631',.04),(.65,'#15112e',.24),(1,'#09091c',.58)]))

