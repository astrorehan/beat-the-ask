"""Afterglow. The city beyond the ferry rail."""
from random import Random
from math import sqrt
from landscape import W, H, WARM, sky, stars, cloud, meteor, skyline, radio


def suspension(p, x, y, scale, rng):
    with p.g(f'translate({x} {y}) scale({scale})'):
        ink = '#201632'
        light = '#ff7141'
        width = 636
        for i in range(5):
            with p.g(f'translate({i*width} 0)'):
                p.rect(-4,-200,9,245,ink)
                p.rect(2,-200,2,185,light)
                p.rect(3,-190,25,6,ink)
                p.rect(17,-184,6,230,ink)
                p.rect(-13,37,43,6,ink)
                p.rect(-26,41,67,5,ink)
                p.rect(-27,45,69,1.5,light)
                for j in range(26):
                    x=rng.randrange(-16,23)
                    p.rect(x,48+j*3,rng.randrange(7,27),1.7,ink,opacity=(1-j/26)*.7)
                p.rect(-5,-206,8,3,'#ff9d41')
                p.rect(-6,-221,4,21,ink)
                p.circle(-4,-220,1.7,WARM)
                p.glow(-4,-220,14,light,.94)
                for u in range(4):
                    p.line(0,-174+u*42,18,-132+u*42,ink,3)
                    p.line(18,-174+u*42,0,-132+u*42,ink,3)
                for j in [0,18]:
                    p.path(f'M{j} -189 q{width*.5} 330 {width} 0',stroke=ink,sw=3)
                for n in range(1,40):
                    q=n/40
                    sy=-189 + 660*q*(1-q)
                    sx=q*width
                    p.line(sx,sy,sx,0,ink,1.5)
                    if n%2==0:
                        p.circle(sx,sy,1.6,'#ffbc66')
                        p.glow(sx,sy,8,light,.66)
                p.rect(0,-6,width,13,ink)
                p.line(0,-6,width,-6,'#f96750',2)
                for i in range(22):
                    xx=rng.randint(1,width-36)
                    p.line(xx,rng.choice([-2,-4]),xx+rng.randint(4,38),-4,rng.choice([WARM,'#fa4336']),2)


def wires(p, x, y, size, rng, *, slant=-2, pole='#0f0d22', edge='#e95845'):
    """The poles stand on the deck side of the river."""
    with p.g(f'translate({x} {y}) scale({size}) rotate({slant})'):
        p.path('M-6 550L-5 5Q1 -2 6 5L12 550Z',pole)
        p.line(-4,12,-6,460,edge,1.6)
        for u, top in [(-43,35),(-71,112),(-48,158)]:
            p.rect(u,top,-u*2,6,pole)
            p.line(u+4,top-1,-u-8,top-1,edge,1.1)
            p.line(u+9,top,0,top+29,pole,3.7)
            p.line(-u-9,top,0,top+29,pole,3.7)
            for k in [-1,-.68,.68,1]:
                col=(u+9)*k
                p.rect(col,top-13,4,13,pole)
                p.rect(col-2,top-13,8,4,pole)
                p.rect(col-1,top-7,6,3,pole)
        p.rect(-16,174,49,7,pole)
        p.rect(12,125,17,64,pole,4)
        p.rect(-24,201,22,31,pole,2)
        p.line(17,134,17,167,edge,1.8)
        p.path('M-28 104Q-52 165 -29 210Q-2 267 5 198Q50 183 24 112',stroke=pole,sw=3)
        # The next pole is lower and smaller as the tram line turns away.
        for u,top,v,drift in [(-34,23,-188,152),(30,22,-205,168),(-61,100,-22,178),
                              (53,100,48,210),(-41,147,122,168),(32,145,201,147)]:
            delta=rng.randint(-30,30)
            offset = -387+u*.48
            landing = 143+top*.48
            p.path(f'M{u+364} {v-100} Q{97+delta} {top+drift*.25} {u} {top} Q{-165+delta} {top+drift*.66} {offset} {landing} q-72 27 -183 34',
                   stroke=pole,sw=rng.uniform(.9,2.22))
        with p.g('translate(-387 143) scale(.48)'):
            p.rect(-6,0,13,488,pole)
            for bar,y in [(42,22),(72,100),(49,147)]:
                p.rect(-bar,y,bar*2,9,pole)
                for k in [-1,1]:p.rect((bar-9)*k,y-8,4,10,pole)
                p.path(f'M{-bar} {y+5}L0 {y+31}L{bar} {y+5}',stroke=pole,sw=4)
        with p.g('translate(-570 177) scale(.48)'):
            p.rect(-5,0,10,436,pole)
            for bar,y in [(42,22),(72,100),(49,147)]:
                p.rect(-bar,y,bar*2,6,pole)


def sunset(p):
    """The ferry at dusk. Build from sky to water to foreground."""
    r = Random(825)
    sky(p,'sky',[(0,'#090f23'),(.16,'#251936'),(.31,'#653051'),(.42,'#ba3f50'),
             (.53,'#f66644'),(.58,'#ffa85b'),(.68,'#ff7640'),(1,'#261333')])
    stars(p,r,250,['#fddbf3','#ffbb82','#fff8df','#e4748c'],439)
    sun_x,sun_y,sun_r = 1060,498,126
    p.glow(sun_x,sun_y,915,'#ff353e',.63,457)
    p.glow(sun_x,sun_y+16,650,'#ff992a',.86,303)
    for y in range(290,567,25):
        for j in range(3):
            x = r.randint(-480,1896)
            w = r.randrange(98,502)
            p.poly([(x,y),(x+w*.62,y-r.randint(4,22)),(x+w,y-r.randint(10,23))],
                   r.choice(['#f58283','#ff9b76','#ffc293']), opacity=r.uniform(.04,.35))
    for _ in range(26):
        x = r.randrange(-280,1998)
        y = r.randrange(100,504)
        if 748<x<1090: continue
        cloud(p,x,y,r.randrange(180,720),r.randrange(14,72),'#502042' if y>255 else '#22182c',
              '#ff917e' if y<371 else '#ffbc80',r,tilt=-r.randrange(1,6),op=r.uniform(.26,.68))
    for x,y,l in [(825,168,188),(860,161,382),(1675,242,428),(58,400,109),(1907,157,48),(273,296,242)]:
        meteor(p,x,y,l,-17,'#ffab80',.69 if l>310 else .38)
    p.glow(sun_x,sun_y,282,'#ffab23',1)
    p.glow(sun_x,sun_y,194,'#ffd65f',1)
    p.circle(sun_x,sun_y,sun_r,p.gradient('sun',['#fffbd4',(.31,'#fff8b2'),(.72,'#ffc351'),'#ff7b35']))
    for i in range(11):
        y=516+i*9.45
        dx=sqrt(sun_r**2-(y-sun_y)**2)+3
        p.rect(sun_x-dx,y,2*dx,1+.47*i,'#ff842e',opacity=.8)
    p.path('M915 490 A146 146 0 0 1 1168 400 M934 463A135 135 0 0 1 1037 365 M1112 370A137 137 0 0 1 1196 470',
           stroke='#ffd096',sw=1.35,opacity=.51)
    for x,y,w,phi in [(956,405,387,-8),(742,504,340,-5),(908,387,110,-5),(1067,483,322,-2)]:
        p.path(f'M{x} {y}l{w} {phi*2}l{-w*.54} {phi*-1.8}Z','#fff29d',opacity=.57)
    for x,y,s,a in [(913,415,.62,6),(932,393,.4,-4),(956,381,.25,-13),(866,423,.4,12),
                    (1203,336,.41,-7),(1236,321,.3,-10),(1216,303,.18,9)]:
        p.path('M-25 -9 Q-5 -5 0 4 Q7 -7 26 -10 Q14 -6 0 11 Q-10 -4 -25 -9Z','#4b233c',
               transform=f'translate({x} {y}) scale({s}) rotate({a})')
    skyline(p,r,646,146,24,['#eb6049','#da4c48','#c64951'],'#ff9350',['#ffd573','#ff9756'])
    radio(p,1247,628,.954,'#843346','#ffc05c')
    skyline(p,r,651,164,28,['#a83751','#a73647','#8a3552'],'#ff8856',['#fe6a45','#ffc484'])
    p.glow(sun_x,588,377,'#ffae48',.72,105)
    radio(p,283,632,1.28,'#5b223d','#f26958')
    skyline(p,r,662,194,41,['#4b2543','#422043','#402248','#60253e'],'#eb5b4c',['#ff7944','#ce3844','#ffda72'])
    sky_color = p.gradient('sea',['#cc4a4e',(.17,'#a23558'),(.52,'#442044'),(.73,'#211937'),'#111224'])
    p.rect(0,656,W,344,sky_color)
    p.glow(1040,658,608,'#ff4931',1,245)
    p.glow(1060,686,270,'#ff9d63',1,180)
    for _ in range(1350):
        d = r.random()**1.65
        y = 654+d*337
        x = r.randint(-103,2010)
        dx = r.uniform(5,42+146*d)
        mid = abs((x+dx*.5)-sun_x) < (132+98*d)*r.uniform(.1,1.6)
        c = r.choice(['#ffffb3','#ffb74b','#ff7747','#ffbc61','#f54e28'] if mid
                     else ['#382144','#192041','#4f2242','#fc4365','#742743','#231b37','#fb815a'])
        p.rect(x,y,dx,r.uniform(.65,2.1+d*3),c,opacity=r.uniform(.25,.86))
    suspension(p,-365,625,.8,r)
    for x,y in [(0,609),(1930,671)]:
        p.glow(x,y,199,'#f74c57',.5,194)
    # Edge lights and power lines along the shore.
    with p.clip('M0 0H544V709L462 742L348 750V752L0 819Z M1580 0H2000V834L1645 735H1580Z'), p.g('translate(-345 -37) scale(1.23)'):
        skyline(p,r,647,245,45,['#14132b','#211735','#1e1832'],'#ce414a',['#df3154','#77417a','#ff9848'])
    # Keep the central stretch of water unobstructed.

    p.path('M0 721L589 731L622 755L712 770L0 936Z M2000 737L1590 730L1490 752L1586 772L1394 783L2000 887Z','#141127')
    wires(p,1840,353,.82,r)
    with p.g('translate(2080 0) scale(-1 1)'):
        wires(p,1924,386,.86,r,slant=-2)
    for k in (0,1):
        with p.g(f'translate({W*k} 0) scale({1-2*k} 1)'):
            ink='#130f26'
            p.path('M0 693L720 685L720 699L0 718Z',ink)
            p.line(0,692,720,684,'#f6563c',2)
            for x in range(431,720,35):
                p.rect(x,697,7,29,ink)
                p.rect(x-2,719,16,3,'#ad384e')
                p.line(x,698,x+16,716,ink,3)
                p.line(x,679,x,691,ink,3)
                p.glow(x,683,11,'#ff7541',.73)
                p.circle(x,683,1.45,WARM)
            # Low ferry in the distance and its narrow wake.
            x=789+83*k
            y=672+32*k
            p.path(f'M{x} {y} h86 l-10 6 h-65z M{x+14} {y}l3 -7h43l7 7z',ink)
            p.rect(x+35,y-12,12,8,ink)
            p.line(x+39,y,x+39,y-22,ink,1.5)
            for j in range(7):
                p.rect(x+22+j*5,y-5,3,1.7,'#ffb363')
            p.path(f'M{x+4} {y+7} l84 -1 l85 6 z','#f88d5b',opacity=.68)
    for i in [0,1]:
        with p.g(f'translate({i*W} 0) scale({1-2*i} 1)'):
            p.path('M-60 773L903 897L913 1100H-110Z','#0d1021')
            for j in range(11):
                height=165-j*7
                x=j*93
                y=790+j*12
                p.rect(x,y-height,7,height,'#0e0e1b')
                p.line(x+4,y-height,x+4,y-height+9,'#ff7254',2)
                if j%2==0:
                    p.glow(x+3,y-height,29,'#fd5843',.56)
                    p.circle(x+3,y-height,2,'#ffe2a3')
            for j in range(3):
                p.line(-4,632+j*47,923,822+j*23,'#0d0e1e',j*1.2+2.2)
    p.rect(0,0,W,H,p.gradient('veil',[(0,'#080d21',.12),(.5,'#080d21',0),(.72,'#0c0b1b',.09),(1,'#0a0a12',.87)]))


