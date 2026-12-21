"""Stereo Bloom. Hand-drawn fairground at the far end of the city."""
from math import cos, sin, tau
from random import Random
from landscape import W, H, sky, stars
from bloom import INK, CREAM, BLUSH, GREEN, LIME, PINK, YELLOW, EMERALD, flower, leaf


def wheel(p,x,y,k):
    with p.g(f'translate({x} {y}) scale({k})'):
        metal='#092837'
        for dx in (-1,1):
            p.line(0,0,dx*78,261,metal,13)
            p.line(0,0,dx*78,261,'#e14873',4)
        for rad,c,sw in [(180,metal,8),(165,metal,3),(48,PINK,5),(178,YELLOW,2)]:
            p.circle(0,0,rad,'none',c,sw)
        for i in range(20):
            with p.g(f'rotate({i*18})'):
                p.path('M0 -11V-178L26 -164L53 -171',stroke=metal,sw=2.5)
                p.line(0,-10,26,-162,metal,1.4)
                for j in range(4):
                    p.circle(0,-73-j*27,3,CREAM)
                with p.g(f'translate(0 -179) rotate({-i*18})'):
                    p.rect(-12,4,24,24,[PINK,EMERALD,LIME,'#e34340'][i%4],7,stroke=metal,stroke_width=3)
                    p.rect(-11,9,22,9,metal)
                    p.rect(-9,10,18,3,'#feae41')
                    p.path('M-16 8 Q-6 -10 12 0 L16 8Z',YELLOW,metal,3)
                    p.glow(6,-5,23,PINK,.74)
                    p.circle(6,-5,3,CREAM)
        p.circle(0,0,33,YELLOW,metal,5)
        p.circle(0,0,25,metal)
        p.circle(0,0,18,PINK)
        p.star(0,0,13,CREAM,17)


def bubble(p,x,y,r,angle,rng):
    with p.g(f'translate({x} {y}) rotate({angle}) scale({r})'):
        shape='M-118 18Q-153 -3 -133 -25Q-121 -46 -68 -36C-52 -82 22 -93 41 -51Q101 -62 108 -22Q160 -22 155 6Q152 35 117 36L-76 36Q-123 42 -118 18Z'
        p.path(shape,'#124f61',opacity=.54,transform='translate(-6 10)')
        p.path(shape,p.gradient('gum'+str(rng.randrange(10**8)),['#f8ffd1','#ffd6ad','#ff638d']))
        p.path('M-89 9Q-109 -34 -53 -18C-48 -65 11 -70 46 -35Q68 -45 89 -14C51 -27 30 -12 3 8Q-44 -6 -66 15Z',CREAM,opacity=.68)


def music_note(p,x,y,h,c,angle):
    with p.g(f'translate({x} {y}) rotate({angle}) scale({h/90})'):
        note='M0 -7V-75L54 -86V-17Q54 2 34 2Q9 2 23 -15Q29 -24 43 -20V-55L10 -48V-1Q10 18 -12 18Q-29 18 -19 2Q-16 -5 0 -7Z'
        p.path(note,'#072f3c',stroke='#072f3c',sw=9,transform='translate(-2 3)')
        p.path(note,c,'#1b1f35',4)
        p.line(6,-69,48,-79,CREAM,3)


def hills(p,rng):
    for i in range(3):
        y=582+i*50
        fg=['#258359','#0b624d','#043b3c'][i]
        lit=['#aad948','#46b735','#179355'][i]
        d=f'M-65 {y}'
        for j in range(9):
            d+=f' q{139} {-rng.uniform(45,189)} 250 0'
        p.path(d+'V814H-65Z',fg,lit,6)
        for j in range(18):
            x=rng.randrange(0,2001)
            h=rng.uniform(25,168)
            w=rng.uniform(16,49)
            p.rect(x,y-h-22,w,h+35,fg,w*.5,stroke=lit,stroke_width=1.4)
            p.rect(x+5,y-h-12,w*.25,h*.47,lit,5,opacity=.61)
        if i==1:
            wheel(p,1105,473,.8)
            wheel(p,248,520,.54)
        if i==2:
            with p.g(opacity=.8):
                for j in range(97):
                    x=j*22
                    h=62+sin(x*.017)*53+rng.uniform(-11,24)
                    for z in range(int(h/13)):
                        color=YELLOW if z*13>h-21 else LIME
                        p.rect(x,692-z*13,17,9,color,2,opacity=.53)
    # A checkerboard following the curvature of the ground.
    def corner(a,b):
        y=700+14*b+b*b*2.64
        return (1000+a*(38+3*b+b*b*1.1),y+sin(a*.29+b*.22)*(34+b*5))
    p.rect(-1,680,W+2,H-679,'#055344')
    for j in range(-1,12):
        for i in range(-33,33):
            color='#039265' if (i+j)%2 else '#073a43'
            p.poly([corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1)],color,color,1.5)


def bloom(p):
    rng=Random(715)
    sky(p,'sky',['#081c3c',(.24,'#096569'),(.4,'#16af7a'),(.54,'#a7cd3c'),(.73,'#f8bb36'),'#106147'])
    for i in range(24):
        with p.g(f'translate(1040 536) rotate({i*15})'):
            p.path('M0 0L-29 -961L146 -1274Z',LIME,opacity=.067)
    p.glow(1064,557,791,'#e0ef2c',.57,373)
    stars(p,rng,317,[CREAM,'#3bffc0',YELLOW],470,flash=29,r=1.12)
    for i in range(12):
        x,y=rng.randint(-52,2049),rng.randint(138,552)
        if 825<x<1270 and y>351:continue
        bubble(p,x,y,rng.uniform(.35,1.13),rng.uniform(-5,9),rng)
    for x,y,r in [(629,323,27),(1253,257,38),(139,430,13),(916,417,16),(1792,371,18),(1112,167,22),
                  (491,524,28),(1495,570,10),(927,136,11),(1360,399,25)]:
        p.star(x,y,r,'#122b38',r*1.4,.18,-8)
        p.star(x,y,r*.73,CREAM,r,.17,-8)
    hills(p,rng)
    # A ribbon of festoon bulbs dips and rises over the small ferris wheel.
    for i in (-1,1):
        with p.g(f'translate({1000-1000*i} 34) scale({i},1)'):
            p.path('M-60 167 Q545 629 1006 -67',stroke='#0c2e40',sw=4)
            for n in range(26):
                t=n/26
                x=-60*(1-t)**2 +2*545*t*(1-t)+1006*t*t
                y=167*(1-t)**2+2*629*t*(1-t)-67*t*t
                p.rect(x-2.4,y-2,5,11,INK)
                c=[YELLOW,PINK,CREAM,EMERALD][n%4]
                p.glow(x,y+12,29,c,.64)
                p.circle(x,y+12,6,c)
                p.circle(x-1,y+11,3.4,CREAM)
        for j in range(14):
            x=rng.randint(0,738) if i>0 else rng.randint(1260,2019)
            y=rng.randint(262,587)
            if j<3:
                music_note(p,x,y,rng.randint(42,72),[CREAM,YELLOW,PINK][j],rng.randint(-29,18))
            else:
                p.circle(x,y,rng.uniform(5,17),'none',BLUSH if j%2 else LIME,rng.randrange(3,6))
    for side in (-1,1):
        with p.g(f'translate({1000-1000*side} 0) scale({side} 1)'):
            for j in range(16):
                x=rng.randrange(-130,692)
                y=717+x*.145+rng.uniform(-60,80)
                leaf(p,x,y,rng.randrange(146,300),rng.randint(-42,47),rng.choice([1,-1]))
            for x,y,r,j in [(30,427,155,0),(260,479,89,2),(402,621,75,0),(127,696,157,3),
                            (370,888,207,1),(791,850,54,2),(637,760,105,3),(13,883,95,0)]:
                flower(p,x+rng.randrange(-51,33),y+rng.randrange(-65,30),r,rng.randrange(-22,32),
                       (j+(1 if side==1 else 0))%4,face=j!=2)
    p.rect(0,0,W,H,p.gradient('filter',[(0,'#06152e',.35),(.31,'#163058',.06),(.58,'#021937',.08),(1,'#070920',.65)]))

