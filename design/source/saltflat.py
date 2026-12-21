"""Hot Lap. A fast bend at the edge of the salt flats."""
from math import cos, sin, pi, sqrt
from random import Random
from landscape import W, H, stars, sky, cloud


def mesa(p,x,y,h,c,lit,flip=1):
    with p.g(f'translate({x} {y}) scale({flip*h/300} {h/300})'):
        p.path('M-266 0L-168 -75L-142 -82L-112 -154L-105 -131L-86 -229L-78 -246L-43 -247L-19 -295L2 -287L9 -298L49 -290L58 -240L90 -229L118 -231L134 -204L139 -142L161 -130L180 -83L202 -67L280 0Z',c)
        p.path('M-168 -75L-140 -84L-109 -151L-115 -83L-70 -173L-82 -230L-73 -241L-46 -243L-42 -187L-60 -190L-56 -150L-89 -84L-67 -77L-128 -25Z',lit,opacity=.64)
        p.path('M-43 -246L-19 -295L1 -284L-8 -218L-29 -195L-4 -201L-43 -109L-18 -235L-28 -226L-23 -254Z M40 -289L49 -290L58 -245L43 -157L57 -196L44 -93L26 -95L32 -127L7 -81L16 -186L32 -245Z',lit)
        p.path('M-197 -18L-109 -52L-116 -36L-91 -53L-89 -34L-47 -95L-33 -106L-44 -58L-88 -9Z M65 -236L85 -229L87 -182L66 -141L71 -112L52 -71Z',lit,opacity=.59)
        p.path('M84 -221L106 -197L94 -132L83 -159L75 -135Z M-38 -238L-25 -246L-46 -189Z',lit)
        p.line(-19,-295,12,-283,lit,3.5)


def horizon(p,rng):
    sky(p,'sky',[(0,'#1b102b'),(.14,'#57152d'),(.31,'#c4342a'),(.48,'#f86821'),(.58,'#ffe276'),(1,'#751927')])
    for _ in range(28):
        x,y=rng.randrange(-450,1930),rng.randint(158,543)
        cloud(p,x,y,rng.randint(217,860),rng.randrange(9,48),'#621837' if y<362 else '#ba352d',
              '#ff8b48',rng,tilt=-rng.randint(0,7),op=rng.uniform(.19,.59))
    for i in range(35):
        x,y=rng.randint(-300,1874),rng.randint(176,570)
        w=rng.randint(46,425)
        p.poly([(x,y),(x+w,y-w*.11),(x+w*.5,y-w*.045)],'#ffd68a',opacity=rng.uniform(.21,.52))
    p.glow(1087,604,663,'#ffba2b',1,399)
    p.glow(1087,588,361,'#fff648',.75)
    p.circle(1087,573,172,p.gradient('sun',['#fffcb7',(.5,'#fff294'),'#ff9b54']))
    for i in range(9):
        y=483+i*14
        p.rect(905,y,379,1.74+i*.5,'#ff963b',opacity=.72)
    for j in range(3):
        for x in range(-200,2240,256):
            xc=x+rng.randint(0,240)
            height=rng.randint(154,396)*(.037+abs(1125-xc)/1100)+16*j
            mesa(p,xc,598+j*11,height,['#b93927','#9b1b28','#51152e'][j],
                 ['#ff6543','#f63316','#c52624'][j],
                 -1 if x<981 else 1)
    for i in range(35):
        x=rng.randrange(-200,2022)
        y=563+rng.randint(0,42)
        w=rng.randint(52,400)
        p.poly([(x,y),(x+w*.27,y-rng.randint(3,15)),(x+w,y+9)],'#ff773c',opacity=.46)
    # The last turn in the distance. 
    p.glow(1103,576,312,'#ffdf85',.72,75)
    p.path('M0 547L574 584L871 604L953 597L1167 593L1435 579L1718 532L2000 467V1000H0Z',
           p.gradient('ground',['#e75121',(.28,'#751731'),(1,'#300e27')]))
    for i in range(128):
        x=rng.randrange(-20,2040)
        y=590+rng.uniform(0,375)*(.09+abs(985-x)/981)
        w=rng.randrange(10,281)
        p.poly([(x,y),(x+w*.74,y-9),(x+w,y)],rng.choice(['#ffa540','#fc3930','#151229','#3f1524']),
               opacity=rng.uniform(.18,.67))


def route(t):
    # Sample the road and pointing chevrons at the same depth.
    return 1112-250*sin(4.8*t)+14*t*t,587+70*t+390*t*t,9+196*t+1027*t**3


def stripe(p,lo,hi,c,a=0,b=1.15,op=1):
    pts=[]
    for i in range(110):
        t=a+(b-a)*i/109
        x,y,w=route(t)
        pts.append((x+w*lo,y))
    for i in range(109,-1,-1):
        t=a+(b-a)*i/109
        x,y,w=route(t)
        pts.append((x+w*hi,y))
    p.poly(pts,c,opacity=op)


def corner(p,x,y,s,mirror):
    ink='#100e1f'
    with p.g(f'translate({x} {y}) scale({s*mirror} {s}) skewY(-5)'):
        p.rect(-5,-85,10,89,ink)
        p.rect(-47,-151,94,98,ink,5)
        p.rect(-43,-147,86,90,'none',4,stroke='#ff9225',stroke_width=2.5)
        p.path('M-31 -140H-2L33 -104L-2 -66H-31L1 -104Z','#ffce39')
        p.path('M-32 -139L-1 -139L33 -104',stroke='#fff0b6',sw=3.9)
        p.glow(8,-110,74,'#ff8234',.38)


def windsock(p,x,y,s):
    dark='#2b1021'
    with p.g(f'translate({x} {y}) scale({s})'):
        p.rect(-3,-243,8,244,dark)
        p.rect(-4,-242,2,242,'#ff7031')
        p.path('M3 -239L32 -203V-256Z','none',dark,2)
        for j in range(7):
            x0=31+j*23
            y0=-228+j*3
            w0=26-j*2
            p.poly([(x0,y0-w0),(x0+23,y0-w0+5),(x0+23,y0+w0+1),(x0,y0+w0)],
                   '#fd3925' if j%2==0 else '#ffddb0')
        p.circle(1,-245,4,'#fffcab')
        p.glow(1,-245,12,'#ffc046',.74)


def circuit(p):
    rng=Random(3533)
    horizon(p,rng)
    for i in range(4):
        windsock(p,163+i*53,606-i*7,1.3-i*.21)
    windsock(p,1579,606,.88)
    windsock(p,1637,604,.97)
    stripe(p,-1.08,1.08,'#15111f')
    stripe(p,-.99,.99,p.gradient('asphalt',['#95303a',(.18,'#41152a'),(.48,'#27162b'),'#130f1e']))
    for j in (-1,1):
        stripe(p,1*j,1.08*j,'#ffebc1')
        for i in range(16):
            t1=(i/16)**1.62
            t2=((i+.56)/16)**1.62
            stripe(p,1*j,1.081*j,'#d42525',t1,t2)
        stripe(p,.949*j,.957*j,'#fba55f')
        stripe(p,.936*j,.941*j,'#f53827')
        for i in range(14):
            a=rng.random()
            lo=rng.uniform(.15,.93)*j
            stripe(p,lo,lo+.004,'#ff8855',a,min(1.1,a+.21),.25)
    for i in range(16):
        t1=(i/16)**1.8
        t2=((i+.37)/16)**1.8
        stripe(p,-.01,.01,'#ffd291',t1,t2)
    # Long exposures from passing headlights.
    for j,c in [(-1,'#ffa32c'),(1,'#ff352e')]:
        for off in [.31,.46,.63,.78]:
            stripe(p,(off+.09)*j,(off-.06)*j,c,.035,1.1,.13)
            stripe(p,off*j,(off+.025)*j,c,.03,1.12,.94)
            stripe(p,off*j,(off+.009)*j,'#ffea98',.05,1.08,.95)
    for i in range(9):
        t=.42+.052*i
        x,y,w=route(t)
        corner(p,x-1.32*w,y,.22+t*t*1.42,1)
    for j in (1,-1):
        for i in range(18):
            t=.038+i*.037
            x,y,w=route(t)
            q=y-3-37*t
            x+=j*1.31*w
            p.rect(x-1,q,2+t*3,y-q,'#28112c')
            p.glow(x,q,7+t*27,'#ff4b30',.83)
            p.circle(x,q,1.6+t*3,'#fff7a7')
    p.glow(911,636,308,'#ff4115',.82,67)
    p.glow(948,651,202,'#ff9b3a',.68,16)
    # Close to camera, these streaks pick up the red and cream stripes.
    for j in (1,-1):
        with p.g(f'translate({(1-j)*1000} 0) scale({j} 1)'):
            for i in range(17):
                x,y=rng.randrange(-326,122),rng.randint(495,918)
                h=740-y
                dx=rng.randint(270,764)
                p.poly([(x,y),(x+dx,y+h*.57),(x-83,y+rng.randrange(7,81))],rng.choice(['#ff4821','#ff9a1b','#fee2a2','#220c2e']),
                       opacity=rng.uniform(.13,.57))
    p.rect(0,0,W,H,p.gradient('veil',[(0,'#0d0e20',.42),(.4,'#331022',.01),(.72,'#200c22',.04),(1,'#100d1d',.55)]))

