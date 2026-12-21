"""Signal Path. A radio observatory listening to a northern sky."""
from random import Random
from math import exp, sin
import numpy as np
from PIL import Image,ImageFilter
from landscape import W,H, stars, meteor, colored_rgb as rgb, composite, plate_space, noise, fade
from ridge import pine, observatory


def curtain(x):
    return 319+103*np.sin(x*.0043+.39)+42*np.sin(x*.009+.2)+21*np.sin(x*.0197-.27)


def glow():
    rng=np.random.default_rng(491)
    x,y=plate_space()
    horizon=fade(y/560)**1.72
    base=rgb(1-horizon,(8,17,34))+rgb(horizon,(14,89,97))
    haze=noise(rng,x,y,361,5)
    base=base+rgb(fade(.19*haze+.11),(31,58,65))
    diffuse=noise(rng,x,y,126,5)
    column=noise(rng,x+.28*y+13*diffuse,0*x+7,59,5)
    for j,col in enumerate([(55,225,142),(129,243,123),(54,200,201)]):
        u=(x+y*(.12+.06*j)-378*j)
        bottom=curtain(u)+31*j
        above=bottom-y
        # A sharp folded edge facing the ridge, a broad, wispy falloff above.
        height=160+49*column+58*np.sin(x*.01)
        density=np.exp(-np.abs(above)/np.maximum(15,np.where(above<0,18,height)))
        density*=fade(.59+.14*column+.09*haze+.07*diffuse)
        base+=rgb(density*(.93 if not j else .35),col)
        base+=rgb(density**3*.21,(165,255,156))
    base+=rgb(fade(horizon**2*.72+.13*diffuse),(146,104,11))
    return base


def crag(p,rng,x,y,w,h,inks):
    shade,base,mid,reflection,white = inks
    with p.g(f'translate({x} {y}) scale({w/540} {h/298})'):
        p.path('M-272 0L-221 -81L-197 -93L-137 -176L-102 -188L-59 -230L-40 -229L-5 -292L15 -265L60 -219L65 -197L91 -159L136 -152L150 -111L166 -79L232 -45L268 0Z',shade)
        p.path('M-272 0L-220 -81L-196 -93L-137 -176L-102 -188L-59 -230L-40 -229L-5 -291L-21 -204L11 -146L18 -77L-33 -95L-92 -54L-123 -59L-157 -27Z',base)
        p.path('M-221 -81L-197 -93L-137 -174L-102 -188L-57 -225L-88 -174L-105 -114L-142 -93L-166 -32L-211 -25L-150 -105Z M-37 -226L-7 -282L-32 -176L-23 -142L-77 -55L-63 -103L-106 -84L-59 -153L-57 -193Z',mid)
        p.path('M6 -245L60 -219L66 -197L91 -159L137 -152L151 -111L166 -79L133 -121L95 -132L106 -96L72 -133L62 -176L41 -166Z M-2 -240L39 -166L21 -171L16 -119L8 -201Z',base)
        p.path('M-224 -72L-198 -93L-137 -177L-101 -187L-59 -230L-40 -230L-5 -292L28 -251L60 -220L84 -172L25 -230L34 -190L0 -249L-25 -161L-19 -189L-53 -124L-40 -188L-77 -129L-70 -166L-110 -131L-86 -181L-116 -164L-130 -117L-135 -139L-174 -94L-165 -116Z',reflection)
        p.path('M-125 -173L-102 -188L-59 -231L-39 -229L-5 -293L10 -269L-5 -261L-38 -202L-46 -203L-66 -172L-59 -211Z M55 -214L84 -166L66 -184Z M-157 -149L-137 -178L-129 -170Z',white)
        for _ in range(19):
            xx=rng.uniform(-145,130)
            yy=rng.uniform(-177+abs(xx)*.6,0)
            p.path(f'M{xx} {yy}l{-20+rng.uniform(-17,7)} 29l16 -13Z',reflection,opacity=.23)


def station(p):
    rng=Random(599)
    base=glow()
    stars(p,rng,583,['#8feecd','#b5ff82','#ffec9c','#94dedd'],445,flash=25)
    for j in [(-10,323,394),(948,330,445),(742,321,169),(1473,283,159)]:
        meteor(p,*j,-28,'#fffac9',.8)
    p.glow(1065,458,292,'#eeffc4',.64)
    p.circle(1065,474,114,p.gradient('moon',['#fffed3','#d9ffc6','#ffde93']))
    p.circle(1065,474,124,'none','#f4edab',1.5,opacity=.54)
    p.path('M-86 919 C302 50 816 67 1198 530 M-47 264Q764 -315 1282 405',
           stroke='#eeffae',sw=1.35,opacity=.64)
    p.star(1282,405,7,'#fcf796',14)
    for j in range(2):
        colors=[('#266469','#348672','#4e9a73','#a7d988','#ccf795'),
                ('#102e3d','#0f514c','#10745f','#5ab778','#bcf6a1')][j]
        peaks=[[(51,777,315),(471,645,338),(724,501,222),(993,592,129),
                (1531,722,301),(1741,891,376),(1998,716,268)],
               [(241,700,391),(598,477,273),(783,418,224),(887,701,197),
                (1414,702,238),(1667,432,299),(1834,571,356)]][j]
        for n,(x,w,h) in enumerate(peaks):
            with p.g(f'translate({x} 0) skewX({-18+n*4}) scale({1 if n%2 else -1},1)'):
                crag(p,rng,0,643+10*j,w,h,colors)
    crag(p,rng,1171,636,702,212,('#0b3343','#10434b','#176853','#62bf85','#c2fba3'))
    for j,(col,y) in enumerate([('#207c63',640),('#135455',650),('#0e3643',674)]):
        shape=[]
        for k in range(380):
            x=k*5.4
            base_y=y-abs(x-1020)*.128-27*sin(.011*x+1.32*j)
            shape.append((x,base_y))
            pine(p,x,base_y+1,rng.uniform(11,45),col,rng)
        p.poly(shape+[(2020,710),(0,710)],col)
    p.glow(971,574,388,'#cef9a6',.47,70)
    # Reflect the complete mountain panorama in the lake.
    full=composite(base,p)
    lake=round(.634*full.height)
    below=full.height-lake
    horizon=np.array(full)[lake-below:lake][::-1].astype('f')
    ripple=np.random.default_rng(667)
    d=np.linspace(0,1,below,dtype=np.float32)[:,None]
    yy=np.clip(np.arange(below)[:,None]+(1+6*d)*ripple.normal(size=(below,1)),0,below-1).astype('i')
    reflection=horizon[yy[:,0]]*(.81-.55*d[...,None])
    reflection+=rgb(1-d,(9,35,23))
    full.paste(Image.fromarray(np.clip(reflection,0,255).astype('uint8')),(0,lake))
    p.draw.clear()
    for i in range(411):
        x,y=rng.randrange(510,1545),rng.uniform(632,967)
        p.line(x,y,x+rng.randrange(4,91),y,'#c6f994' if abs(x-980)<191 else '#4ee0be',
               rng.uniform(.68,2.7),opacity=rng.uniform(.14,.6)*(1098-y)/484)
    for j in [0,1]:
        with p.g(f'translate({W*j} 0) scale({1-2*j} 1)'):
            p.path('M0 600 Q523 535 857 692L753 717L906 754L421 872L682 951L876 1006H0Z','#092433')
            for k in range(2):
                tone=['#104443','#09222e'][k]
                for i in range(84):
                    x=rng.randrange(0,833)
                    y=600+81*k+.14*x
                    h=(1-x/899)*rng.uniform(22,348)
                    pine(p,x,y,h,tone,rng)
            with p.g('translate(80 24) scale(.905)' if not j else 'translate(417 297) scale(.519)'):
                observatory(p)
            for i in range(39):
                x=rng.randrange(-100,613)
                pine(p,x,993,.62*(642-x)+rng.uniform(80,280),'#071b2b',rng)
    p.rect(0,0,W,H,p.gradient('filter',[(0,'#091024',.19),(.49,'#101531',.03),(.7,'#091327',.18),(1,'#081024',.86)]))
    return composite(full,p)

