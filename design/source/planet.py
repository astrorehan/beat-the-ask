"""Low Orbit. Sunrise above a marbled ocean, seen from a relay station."""
from random import Random
from math import pi, sin, cos, sqrt
import numpy as np
from landscape import W,H, stars, meteor, composite, noise, colored_rgb as rgb, fade, plate_space

ICE='#bdeaff'
STAR='#fffadf'


def earth():
    rng=np.random.default_rng(44709)
    x,y=plate_space()
    # The atmosphere is shared between the night side and the illuminated edge.
    cx,cy,r=577,2860,2422
    xr,yr = x-cx,cy-y
    dist=np.hypot(xr,yr)
    below=r-dist
    angle=r*np.arctan2(xr,yr)
    horizon=np.exp(-np.abs(below)*.0084)
    star_x=1003
    star_y=cy-sqrt(r*r-(star_x-cx)**2)-3
    light=np.exp(-((x-star_x)/568)**2)
    flares=np.exp(-((x-star_x)/256)**2)
    sky=rgb(.21+.68*y/H,(12,15,57))+rgb(.41-.27*y/H,(6,15,36))
    dust=noise(rng,x,y,364,6)
    vein=noise(rng,x+39*dust,y-53*dust,161,6)
    strip=y-470+.32*(x-700)+84*np.sin(x*.006)+48*dust
    band=np.exp(-np.abs(strip)*.0052)
    nebula=fade((dust*.45+vein*.48+.57)*band)
    sky=sky+rgb(nebula,(34,32,128))+rgb(band*band*fade(vein*.98),(65,83,137))
    sky+=rgb(np.exp(-np.abs(strip)*.009)*fade(-vein*.7+.24),(37,28,94))
    sky+=rgb((.72+.26*np.sin(x/170))*horizon,(5,38,154))
    # Distort the cloud space with latitude. Short scales become weather fronts.
    lat=np.sqrt(np.maximum(below,0))*82
    long=angle*(.95+.17*np.sin(lat*.0012))
    twist=noise(rng,long,lat,480,5)
    clouds=noise(rng,long+twist*48+lat*.42,lat+twist*154,210,6)
    ridges=fade((clouds+.58*twist-.41)*.94)
    ridges*=.71+.25*np.sin(8*clouds+twist)
    ground=rgb(.51+.19*dust,(7,19,68))
    ground+=rgb(.4*fade(.9-twist), (8,16,65))
    ground+=rgb((.3+.7*horizon)*ridges,(88,119,190))
    ground+=rgb(.28*ridges,(52,59,96))
    ink=fade(.38*clouds+.32*twist)
    speck=rng.random(dist.shape,dtype=np.float32)
    cities=fade(ink-2*ridges)*fade((speck-.74)*5)*fade(below/100)
    ground+=rgb(cities, (242,142,33))
    ground+=rgb(cities**3, (221,199,143))
    ground+=rgb(horizon, (10,64,183))
    ground+=rgb(horizon**4, (22,61,187))
    base=np.where((below>0)[...,None],ground,sky)
    base+=rgb(horizon**3.7,(17,43,102))
    base+=rgb(np.exp(-np.abs(below)/5.1) * (.61+.61*light),(120,197,211))
    base+=rgb(np.exp(-np.abs(below+1.3)/1.6),(210,214,203))
    base+=rgb(horizon*(.34+.77*light),(18,61,127))
    base+=rgb(flares*horizon**2,(112,125,128))
    base+=rgb(np.exp(-np.hypot(x-star_x,y-star_y)*.014),(162,158,151))
    base+=rgb(flares*np.exp(-np.abs(y-star_y-1.4)/3),(250,184,85))
    base+=rgb(np.exp(-((x-star_x)/42)**2)*np.exp(-np.abs(y-star_y-1.4)/12),(255,191,116))
    return base


def relay(p,x,y,angle,size):
    shade='#070b2c'
    with p.g(f'translate({x} {y}) rotate({angle}) scale({size})'):
        p.rect(-67,-7,134,14,shade)
        p.rect(-70,-9,140,4,ICE)
        p.rect(-2,-45,4,90,shade)
        p.line(1,-44,1,45,'#839deb',1)
        p.line(0,-38,-13,-75,ICE,1.2)
        p.line(0,-39,18,-63,ICE,1.3)
        p.rect(-20,-24,40,46,shade,7)
        p.rect(-21,-25,28,39,'#173376',4)
        p.rect(-19,-24,15,38,'#73b7ff',3)
        p.rect(-11,-23,9,26,ICE,3)
        p.rect(-23,-23,45,6,'#5775df',1)
        p.rect(-16,-5,37,8,'#f48636')
        p.ellipse(0,-26,18,5,'#21366d',ICE,1.7)
        p.ellipse(0,21,11,7,'#091636','#4d65d7',2)
        for sign in (1,-1):
            with p.g(f'scale({sign},1)'):
                for a in [47,136]:
                    p.rect(a,-22,81,50,'#0b1335',.7,stroke='#6883ea',stroke_width=2)
                    p.rect(a,-23,79,2,'#70d2ff')
                    for i in range(8):
                        for j in range(4):
                            p.rect(a+3+i*9.7,-19+j*11,8,9,['#203f96','#13286f','#2651bc'][(i+j)%3])
        p.star(138,-22,12,STAR,18)
        p.glow(138,-22,29,'#82edff',.82)
        p.circle(-25,-4,3,'#ff6324')
        p.glow(-25,-4,15,'#ff8a45',.7)


def orbit(p):
    base=earth()
    r=Random(3661)
    # Keep stars behind the limb and give the second planet a rim.
    with p.clip('M0 0H2000V893A2422 2422 0 0 0 0 501Z'):
        stars(p,r,1473,[ICE,'#deeaff','#288aff','#eea859',STAR],890,flash=33,r=1.28)
        for _ in range(1500):
            x=r.randint(-10,1960)
            y=419-.33*(x-800)+80*sin(x*.006)+r.gauss(0,85)
            p.circle(x,y,r.uniform(.2,1.15),ICE,opacity=r.uniform(.27,.72))
        for i in range(14):
            x,y=r.randrange(-150,2060),r.randint(180,645)
            w=r.uniform(38,445)
            meteor(p,x,y,w,-29,ICE,r.uniform(.23,.75),r.uniform(.4,1.4))
    bx,by=1639,356
    p.glow(bx,by,291,'#335ffc',.36)
    moon=p.gradient('moon',[(0,'#111344'),(.71,'#10185d'),(.84,'#2432a7'),(.965,'#6ac6ff'),(1,'#fffdff')],(.45,.43,.61),True)
    p.circle(bx,by,125,moon)
    p.path('M1516 374 A125 125 0 0 0 1755 401',stroke=ICE,sw=2.1)
    with p.clip(f'M{bx} {by-124} a124 124 0 1 0 .01 0Z'):
        for i in range(45):
            p.path(f'M{bx-150} {by-128+i*7}q114 55 301 23',stroke='#6053d5',
                   sw=r.uniform(.54,4.8),opacity=r.uniform(.045,.21))
    for i in range(3):
        p.path(f'M-10 {882+i*19} Q424 {300+i*58} 1943 {-89+i*57}',stroke='#76d4ff',sw=1.31,opacity=[.34,.68,.28][i],
               stroke_dasharray='8 9' if i==2 else 'none')
    p.path('M320 790 Q1293 233 2167 461',stroke='#76b6ef',sw=1.55,opacity=.33)
    p.path('M268 863 Q1070 246 2168 432',stroke=ICE,sw=.82,opacity=.39)
    relay(p,453,430,-29,.79)
    relay(p,1841,543,24,.49)
    for x,y,radius in [(1004,473,56),(1017,475,14),(939,464,6),(1154,497,3)]:
        p.glow(x,y,radius*1.64,'#ffe3a6',.5)
        p.star(x,y,radius*2.85,STAR,radius*.31)
    p.glow(1379,557,126,'#4353dd',.56,25)
    p.glow(583,364,163,'#5b6bd4',.39,59)
    # A few coastal cities, compressed along the camera's tangent at the horizon.
    for j in range(24):
        a = r.uniform(-1.81,-1.065)
        radius = r.uniform(1910,2324)
        with p.g(f'translate({577+cos(a)*radius} {2860+sin(a)*radius}) rotate({a*180/pi+90}) scale(1 {(2510-radius)/940})'):
            p.glow(0,0,79,'#ff9635',.17)
            for _ in range(6):
                heading = r.random()*pi*2
                x = y = 0
                for n in range(r.randrange(5,22)):
                    stretch = r.uniform(2,6)
                    heading += r.uniform(-.41,.41)
                    x += cos(heading)*stretch
                    y += sin(heading)*stretch
                    p.circle(x,y,r.uniform(.57,1.94),'#ffd07c',opacity=r.uniform(.37,.94))
                    if r.random()<.36:p.circle(x+r.gauss(0,6),y+r.gauss(0,7),1.4,ICE)
    for i in range(97):
        a=r.uniform(-1.735,-1.143)
        d=r.uniform(1887,2289)
        x,y=577+cos(a)*d,2860+sin(a)*d
        p.glow(x,y,11,'#ffa623',.26,6)
        p.line(x,y,x+r.uniform(1,8),y+max(-2,cos(a)*7),'#ffd681',r.uniform(.73,1.7),opacity=.84)
    return composite(base,p)

