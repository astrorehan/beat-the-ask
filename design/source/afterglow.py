"""Afterglow · wind on the last ferry."""
from ferryrider import draw_rider
from press import Paper,press,random,math

BLACK="#180f2b"
DEEP="#29112f"
CHERRY="#781934"
RED="#c02b38"
EMBER="#ff5131"
GOLD="#ffae46"
LIGHT="#fff2ac"


def buildings(p,y,peak,color,wall,lit,front=False):
    rng=random.Random(y)
    x=380
    while x<1050:
        w=rng.choice([10,14,20,27,32,40])*(1.5 if front else 1)
        h=rng.randint(25,peak)
        if x>960:h*=1.5
        top=y-h
        p.rect(x,top,w,h,color)
        p.rect(x,top,max(w*.15,2),h,wall)
        p.rect(x+w*.2,top-5,w*.6,6,color)
        if rng.random()<.6:
            p.line(x+w*.7,top,x+w*.7,top-rng.randint(7,50),color,1.8)
        if rng.random()<.2:
            p.line(x+w*.5,top,x+w*.5,top-18,color,2)
            p.circle(x+w*.5,top-18,2,lit)
        p.rect(x,top,w,2,lit,opacity=.6)
        for j in range(int(h/9)):
            if rng.random()>.48:continue
            y0=top+5+j*9
            if rng.random()<.27:
                p.rect(x+w*.25,y0,w*.6,2.5,lit,opacity=.63)
            else:
                for k in range(int(w*.66/5)):
                    if rng.random()<.52:p.rect(x+w*.25+k*5,y0,2,3,lit,opacity=.76)
        x+=w-rng.randint(0,6)

def sky(p):
    rng=random.Random(1910)
    sky=p.gradient('sky',['#901e47',(0.14,'#d72c42'),(.36,'#ff5229'),(.61,'#ff8527'),(.81,'#ff9c43'),'#ffd383'])
    p.rect(0,0,1000,725,sky)
    p.glow(612,360,670,'#ff7625',.68)
    for i in range(70):
        x=rng.random()*1000
        y=rng.uniform(0,500)
        p.circle(x,y,rng.uniform(.35,1.9),LIGHT,opacity=rng.uniform(.23,.95))
    for i in range(10):
        x=rng.randrange(1000)
        y=rng.randrange(270)
        w=rng.randrange(30,165)
        p.path(f'M{x} {y}l{w} {-w*.22}l{-w*.89} {w*.22}z',LIGHT,opacity=.32)
    for x,y,k in [(660,51,8),(818,101,9),(111,276,8),(969,225,12),(132,107,4),(788,70,4)]:
        p.star(x,y,k,LIGHT,k*1.4)
    p.glow(656,404,521,'#ffac2b',.86)
    p.glow(656,404,369,'#ffe75d',.9)
    sun=p.gradient('sun',['#fffab9',(.35,'#fff294'),(.68,'#ffd259'),'#ff912c'])
    p.circle(661,416,301,sun)
    p.circle(661,416,300,'none','#ffeb97',2)
    for i in range(11):
        y=480+i*18
        dx=math.sqrt(300**2-(y-416)**2)
        p.rect(661-dx-2,y,dx*2+4,1.75+1.25*i,'#ff7a2a',opacity=.89)
    p.path('M528 84 C702 34 918 112 981 323',stroke='#ffd16f',sw=1.1,opacity=.53)
    p.path('M446 167 A328 328 0 0 1 873 150',stroke=LIGHT,sw=1.2,opacity=.6)
    p.path('M979 448 A322 322 0 0 1 953 550',stroke=LIGHT,sw=1.25)
    for x,y,r in [(554,316,5),(931,159,4),(628,63,5)]:p.circle(x,y,r,LIGHT)
    p.path('M879 304 L1000 286 L1000 294Z M666 233 L1015 176 L1015 178Z M813 400L1000 385V389Z','#fff6b8')
    for x,y,length in [(733,92,312),(855,335,206),(734,429,310),(618,535,390),(22,179,314),(204,112,231)]:
        with p.g(f'translate({x} {y}) scale({length/270} 1)',opacity=.74):
            p.path('M0 0l81 -6 17 -6 65 -4 57 -10 98 -1 4 13 -86 4 -34 7 -84 0 -12 5z','#ff7333')
            p.path('M74 10L264 -4L239 1Z M25 17L144 10L105 15Z M80 -9L157 -22L139 -17Z','#ffe473')
    p.path('M879 87L967 16 943 38 901 73Z M919 65l43 -36 -41 38Z',LIGHT)
    for x,y,r,a in [(790,287,1,-16),(759,260,.54,-2),(832,266,.68,28),(808,242,.35,-10)]:
        p.path('M-28 -3 Q-7 -6 0 5 Q8 -7 26 -10 Q7 0 0 11 L-7 6 Q-15 -1 -28 -3Z',CHERRY,
          transform=f'translate({x} {y}) rotate({a}) scale({r})')

def tower(p):
    with p.g('translate(829 351) scale(1.02)'):
        main='#742039'
        warm='#ff512f'
        p.path('M-2 71L-1 2H1L2 71Z',main)
        for y in range(10,72,12):
            p.rect(-3,y,6,6,main)
            p.rect(-2,y,4,3,warm)
        p.rect(-5,61,10,55,main)
        for y in (56,71,87,99,106):p.rect(-7,y,14,3,main)
        p.circle(0,3,3.8,RED)
        p.star(0,3,8,LIGHT,9)
        p.path('M-4 110L-18 233L-53 306M4 110L18 233L53 306M0 110L-8 214L-26 298M0 110L8 214L26 298',
               stroke=main,sw=4)
        p.path('M-12 215L0 190L13 215L45 295L18 294L0 247L-18 294L-45 295Z',main)
        p.rect(-9,102,18,12,main)
        p.rect(-13,101,26,3,main)
        p.rect(-7,105,14,3,warm)
        p.rect(-18,180,36,13,main)
        p.rect(-23,176,46,5,main)
        p.rect(-18,182,36,4,warm)
        for n in range(8):
            w=5+n
            y=115+n*8
            for s in [-1,1]:
                p.line(s*w,y,-s*(w+1),y+8,main,1.6)
        for n in range(5):
            w=14+n*6
            y=196+n*16
            p.line(-w,y,w,y,main,2)
            for s in [-1,1]:
                p.line(s*(w-5),y,s*(w+7),y+16,GOLD,1.3)
    p.glow(829,354,17,EMBER,.77)
    p.circle(829,354,1.7,LIGHT)

def bay(p):
    rng=random.Random(2000)
    buildings(p,676,130,'#f35b2c','#ff872e','#ffab3e')
    buildings(p,671,101,'#d63635','#ff6135',GOLD)
    tower(p)
    buildings(p,691,94,'#922538','#d93532','#ffad41')
    buildings(p,714,66,'#452039','#88223b','#ff9d41',True)
    sea=p.gradient('water',['#fd7034',(.18,'#dd3640'),(.49,'#8d2641'),(.79,'#3c1c39'),BLACK])
    p.rect(0,707,1000,302,sea)
    p.rect(0,699,1000,9,BLACK)
    for i in range(442):
        x=rng.uniform(370,1050)
        y=708+rng.random()**1.4*290
        dx=rng.uniform(7,y*.27-165)
        highlight=abs(x-620)<rng.uniform(95,235)
        color=rng.choice([GOLD,LIGHT,'#ff6431','#ff8631','#ffb449'] if highlight else ['#eb4136',CHERRY,BLACK,'#40203d'])
        p.rect(x,y,dx,rng.uniform(.7,3.9),color,opacity=rng.uniform(.37,.87))
    # Catenary and oblique power cables.
    p.path('M284 722V690H1000V708L856 711L823 717L782 716Z',BLACK)
    p.path('M952 620L971 620L974 727H951Z M947 588H974V605H947Z',BLACK)
    p.line(959,539,962,704,BLACK,7)
    p.line(965,539,969,704,BLACK,4)
    for x,y in [(931,549),(938,572),(939,624)]:
        p.rect(x,y,61,5,BLACK)
        for d in [2,12,48,54]:p.rect(x+d,y-8,4,8,BLACK)
    for x0,h in [(936,542),(976,540),(941,560),(992,564)]:
        p.path(f'M450 607 Q753 {744+(x0-930)*.5} {x0} {h}L1010 {h-31}',stroke=BLACK,sw=2)
    p.path('M908 705L930 679H1009V747L929 738Z',BLACK)

def sketch(p):
    sky(p)
    bay(p)
    draw_rider(p)

def lettering(p):
    p.text(43,921,'AFTERGLOW',111,BLACK,w=900,spacing=-4,width=895,slant=11)
    p.text(45,916,'AFTERGLOW',111,LIGHT,w=900,spacing=-4,width=895,slant=11)
    p.text(49,956,'BEAT THE ASK',17,LIGHT,w=700,spacing=3)
    p.line(268,948,698,948,LIGHT,1.5)
    p.text(924,956,'BTA   001',17,LIGHT,w=700,spacing=3,anchor='end')
    for x in (729,742):p.circle(x,948,10,'none',LIGHT,2)
    p.line(764,940,764,954,LIGHT,2)
    p.line(772,940,772,954,LIGHT,2)

if __name__=='__main__':
    press(0,sketch,lettering,grain=7.5,bloom=.19,ink=.23,halftone=.095,fringe=.39,weather=.5)
