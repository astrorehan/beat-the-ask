"""Red Shift. A deep red sonic tunnel in a studio of polished chrome."""
from math import sin,cos,pi,tau
from random import Random
import numpy as np
from landscape import W,H, sky, stars, plate_space, composite, colored_rgb as rgb, fade
from shift import env, norm


def backdrop(p,rng):
    sky(p,'red',[(0,'#160b1c'),(.28,'#591022'),(.52,'#b51021'),(.74,'#640b1e'),(1,'#130c17')])
    stars(p,rng,356,['#ffbbb6','#ff313a','#ff613e','#ffb66e'],1000,flash=8)
    p.glow(1082,506,691,'#ff2f19',1,398)
    p.glow(1098,512,359,'#ff9b44',.77)
    for j in range(27):
        size=62*1.128**j
        k=j/26
        x=1107-91*k*k+78*sin(k*pi*2)
        y=500+97*k*cos(k*pi*3)
        c=['#ffb294','#ff4827','#ffbf93','#490b23','#ff7b55','#be141d'][j%6]
        with p.g(f'translate({x} {y}) rotate({-21+30*k})'):
            p.ellipse(0,0,size*1.42,size,'none',c,max(1,k*3.41),
                      stroke_dasharray='4 10' if j%4==0 else 'none',opacity=.65)
            if j%3==2:
                p.ellipse(0,0,size*1.4-18,size-14,'none','#490c22',1+13*k,opacity=.67)
            if j%5==0:
                p.ellipse(0,0,size*1.42+5,size+5,'none','#ffe0c6',.7+2.6*k,opacity=.67)
                for i in range(41):
                    a=i*tau/42
                    r=size+12
                    d=rng.uniform(4,25)*k
                    p.line(r*cos(a)*1.42,r*sin(a),(r+d)*cos(a)*1.42,(r+d)*sin(a),'#ffbd8d',1.7,opacity=.91)
    for i in range(70):
        a=i*tau/70
        x=1110+1500*cos(a)
        y=500+1400*sin(a)
        b=1103+rng.uniform(310,915)*cos(a)
        d=497+rng.uniform(260,823)*sin(a)
        p.poly([(x,y),(b,d),(x-12*sin(a),y+19*cos(a))],'#ff6735',opacity=rng.uniform(.2,.65))
    p.circle(1100,506,98,'#311027','#ffcf93',5)
    p.glow(1100,506,296,'#f30f29',.8)
    p.circle(1100,506,88,'#1a0c1b','#ff1635',7)
    p.glow(1100,506,151,'#fa182c',.17)
    p.star(1172,441,27,'#fff7df',78,.12,19)


def corona(p):
    rng=Random(393)
    backdrop(p,rng)
    x,y=plate_space()
    img=np.array(p.raster(y.size*2)).astype('f')
    # Height maps of three displaced toroids. Accumulate nearest surfaces to
    # compute continuous normals and use the same reflected light panels as the sleeve.
    z=np.zeros(x.shape[1]*y.shape[0],dtype=np.float32).reshape((y.shape[0],x.shape[1]))-782
    for j in range(3):
        q=j*pi/3
        a=(x-1084)*(.98+.12*j)+(y-534)*.065*j
        b=(y-534)*1.28-.22*(x-1069)
        phase=np.arctan2(b,a)
        radius=np.hypot(a,b)
        center=495+j*186+106*np.sin(3*phase+q+.46)+57*np.sin(4*phase-q*1.3)
        width=26+23*j+(21+14*j)*np.sin(phase+1.5*q)+5*np.sin(7*phase)
        mask=1-((radius-center)/width)**2
        h=width*np.sqrt(np.maximum(mask,0))-105*j+138*np.sin(2*phase+1.71*q)
        z=np.where(mask>=0,np.maximum(z,h),z)
    coords=[(115,461,126),(411,165,47),(739,576,43),(1528,464,61),(1797,312,79),
            (1111,226,42),(1952,654,84),(1161,807,47),(1494,542,21),(1678,776,111),
            (560,755,68),(462,484,26),(169,662,39),(1343,262,27),(908,835,35),
            (971,360,22),(1234,617,37),(1338,689,16),(1024,389,12),(1141,337,14)]
    for i,(cx,cy,r) in enumerate(coords):
        a=(x-cx)**2+(y-cy)**2
        mask=a<r**2
        z[mask]=np.sqrt(r*r-a[mask])+356
    main=z>-740
    gy,gx=np.gradient(z,2000/z.shape[1])
    u,v,t=norm(-gx[main],gy[main],np.ones_like(gx[main]))
    lighting=env(u*2*t,v*2*t,2*t*t-1,t)
    depth=fade((z[main]+255)/469)
    img[main]=lighting*rgb(.26+.74*depth, (.98,.81,.87)) + rgb(1-depth,(91,12,22))
    p.draw.clear()
    for cx,cy,r in coords:
        if r<41:continue
        px=cx-.48*r
        py=cy-.77*r
        p.glow(px,py,r*.81,'#ff9839',.69)
        p.star(px,py,r*.32,'#fff4c3',r*.46,.095,19)
    p.rect(0,0,W,H,p.gradient('filter',[(0,'#080d1a',.71),(.25,'#230b17',.29),(.49,'#240819',.11),(.7,'#1b0312',.31),(1,'#0a0611',.64)]))
    return composite(img,p)

