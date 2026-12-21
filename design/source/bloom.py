"""Stereo Bloom · the sidewalk soundsystem."""
import math,random
from press import Paper,press

INK='#101e17'
DEEP='#034734'
GREEN='#009453'
EMERALD='#06b970'
LIME='#baf339'
YELLOW='#ffdb2d'
PINK='#ff61a8'
BLUSH='#ffacc5'
RUBY='#c92a65'
CREAM='#fff4ca'

def petals(p,count,radius,petal,stretch,fill,shadow):
    for i in range(count):
        a=i*360/count
        with p.g(f'rotate({a})'):
            p.ellipse(0,-radius,petal,stretch,fill,INK,7)
    for i in range(count):
        a=i*360/count
        with p.g(f'rotate({a})'):
            p.ellipse(0,-radius+13,petal-3,stretch-12,fill)
            p.path(f'M{-petal*.73} {-radius+24} Q-2 {-radius+36} {petal*.3} {-radius-8} Q{petal*.8} {-radius+27} 0 {-radius+70}Z',shadow)
            p.ellipse(-petal*.27,-radius-stretch*.62,petal*.42,stretch*.122,CREAM,angle=-22)

def flower(p,x,y,r,angle=0,mode=0,face=True):
    colors=[(PINK,RUBY,YELLOW),(CREAM,YELLOW,PINK),(YELLOW,'#ffa83b',CREAM),(BLUSH,PINK,EMERALD)]
    fill,shadow,head=colors[mode]
    with p.g(f'translate({x} {y}) rotate({angle}) scale({r/210})'):
        petals(p,9,143,56,73,fill,shadow)
        p.circle(0,7,119,INK)
        p.circle(0,-1,116,head,INK,7)
        if face:
            p.ellipse(-36,-26,14,39,INK,angle=-7)
            p.ellipse(37,-26,14,39,INK,angle=-7)
            p.circle(32,-45,5,CREAM)
            p.circle(-40,-45,5,CREAM)
            p.path('M-78 8C-58 45 2 83 77 5C62 92 -34 113 -78 8Z',INK,INK,8)
            p.path('M-31 56Q-14 46 1 52Q13 42 32 48Q4 80 -31 56',PINK)
            p.path('M-91 15Q-76 13 -67 1M61 2Q76 10 87 9',stroke=INK,sw=9)
            for x in [-86,86]:p.ellipse(x,-9,15,9,PINK,angle=-10)
        else:
            p.circle(0,0,71,'none',INK,5)
            p.circle(0,0,49,'none',INK,4)
            p.star(0,0,42,INK,56,.13,-11)

def leaf(p,x,y,l,r,s=1):
    with p.g(f'translate({x} {y}) rotate({r}) scale({l/285*s} {l/285})'):
        p.path('M0 0C-189 -87 -64 -237 67 -285Q87 -248 85 -177L58 -139L86 -157Q88 -87 53 -58L18 -49L47 -47Q36 -19 0 0',EMERALD,INK,8)
        p.path('M0 0Q-50 -138 66 -274Q60 -179 29 -109L46 -118L2 -51Z',GREEN)
        p.path('M-34 -52Q-79 -83 -61 -141L-37 -105L-48 -147L-7 -169Q-19 -139 -16 -96Z M-38 -196Q-17 -248 42 -251L9 -218L-2 -206L-4 -229Z',LIME)
        p.path('M0 0Q-39 -169 68 -281M-6 -122L42 -174M-5 -132L-27 -172M-12 -72L44 -113',stroke=INK,sw=7)

def box(p):
    p.rect(-290,-278,580,320,INK,46)
    p.rect(-290,-280,580,320,PINK,46,stroke=INK,stroke_width=10)
    p.rect(-252,-236,505,218,LIME,24,stroke=INK,stroke_width=9)
    p.rect(-202,-281,405,46,BLUSH,8,stroke=INK,stroke_width=7)
    for i in range(21):p.line(-188+i*19,-278,-194+i*19,-251,INK,4)
    p.rect(-352,-191,61,24,YELLOW,4,stroke=INK,stroke_width=8)
    p.rect(318,-198,41,36,INK,5)
    p.rect(325,-197,21,26,CREAM)
    for i in range(7):
        p.rect(-143+40*i,-198,36,24,YELLOW if i<6 else PINK,5,stroke=INK,stroke_width=7)
    p.rect(-392,-146,823,416,INK,39)
    p.rect(-410,-169,819,416,CREAM,35,stroke=INK,stroke_width=11)
    p.rect(-395,-158,791,380,BLUSH,28,stroke=INK,stroke_width=4)
    p.rect(-371,-132,741,66,INK,12)
    p.rect(-350,-116,438,34,PINK,4)
    p.rect(-346,-110,429,22,YELLOW,5)
    for i in range(33):
        x=-337+12.7*i
        p.line(x,-111,x,-97 if i%5 else -92,INK,4)
    p.rect(-262,-121,10,46,INK,4)
    p.circle(-258,-100,10,CREAM,INK,4)
    for x in (155,228,298):
        p.circle(x+4,-97,27,INK)
        p.circle(x,-100,23,CREAM,INK,5)
        p.circle(x,-100,17,PINK)
        p.line(x,-100,x+8,-116,INK,5)
    p.rect(-103,-36,205,226,CREAM,10,stroke=INK,stroke_width=7)
    p.rect(-91,-17,182,117,EMERALD,7,stroke=INK,stroke_width=6)
    p.rect(-75,2,150,69,INK,5)
    for x in (-39,39):
        p.circle(x,36,25,BLUSH)
        p.circle(x,36,14,INK)
        for i in range(6):
            k=i*math.pi/3
            p.circle(x+math.cos(k)*14,36+math.sin(k)*14,4,BLUSH)
    for i in range(5):
        p.rect(-87+34*i,123,28,42,YELLOW if i<4 else PINK,4,stroke=INK,stroke_width=5)
    p.path('M-374 232H369L386 216L362 238H-365Z',PINK)
    for x,a in [(-244,-14),(242,13)]:
        with p.g(f'translate({x} 78) rotate({a})'):
            p.circle(4,4,132,INK)
            p.circle(0,0,131,CREAM,INK,8)
            p.circle(0,0,116,INK)
            for r in range(78,116,8):p.circle(0,0,r,'none',GREEN,3)
            p.circle(0,0,75,INK,CREAM,4)
            p.circle(0,0,44,YELLOW)
            p.circle(0,0,32,PINK)
            p.star(0,0,38,CREAM,52,.22)
            p.path('M-104 -62Q-69 -114 -13 -119 M16 -118L31 -116M28 110Q82 98 110 29',stroke=CREAM,sw=8)
    for x in [-378,377]:
        for y in [-128,194]:p.circle(x,y,6,INK)
    p.path('M-315 -3L-267 -20L-273 -11 M281 126L263 149L295 114',stroke=CREAM,sw=3)

def sketch(p):
    p.rect(0,0,1000,1000,LIME)
    for i in range(11):
        y=20+i*94
        p.path(f'M-15 {y}c172 225 446 -166 733 -36Q962 {y+34} 1051 {y-53}',stroke='#d9ff5a',sw=42,opacity=.57)
    for x,y,r,a,d in [
        (460,614,453,-60,-1),(471,630,446,-27,1),(582,540,441,54,1),(661,646,438,73,-1),
        (356,763,440,-76,1),(101,742,270,-42,1),(827,712,472,19,1),(836,741,281,78,-1),
        (501,746,391,-40,-1),(619,796,467,8,1),(113,592,183,-65,-1),(776,640,369,15,-1)
    ]:leaf(p,x,y,r,a,d)
    with p.g('translate(458 622) rotate(-8) scale(.94)'):
        box(p)
    flower(p,252,351,175,-17,2,False)
    flower(p,817,277,117,18,1,False)
    flower(p,548,306,228,13,0)
    with p.g('translate(548 305) rotate(13)'):
        p.path('M-159 -6C-187 -224 185 -229 160 -3',stroke=INK,sw=24)
        p.path('M-159 -6C-187 -224 185 -229 160 -3',stroke=EMERALD,sw=10)
        for s in [-1,1]:
            with p.g(f'scale({s} 1)'):
                p.rect(-185,-32,56,107,INK,26)
                p.rect(-172,-38,43,99,GREEN,20,stroke=INK,stroke_width=7)
                p.rect(-149,-41,28,105,LIME,14,stroke=INK,stroke_width=6)
                p.rect(-140,-33,9,43,CREAM,4)
    flower(p,96,647,81,44,1,True)
    flower(p,864,680,159,-13,2,True)
    leaf(p,881,1001,244,-34)
    leaf(p,335,1037,285,-42,-1)
    leaf(p,480,1063,205,15)
    leaf(p,746,1015,236,-76,-1)
    leaf(p,819,982,204,43)
    flower(p,214,971,128,-23,1,False)
    flower(p,40,901,116,51,0,False)
    flower(p,623,945,107,22,1,False)
    flower(p,974,923,139,15,1,False)
    # Starbursts and syncopation marks.
    for x,y,r in [(87,268,19),(152,212,20),(409,22,13),(766,84,52),(937,126,26),(905,466,25),(43,464,27),
                  (373,901,32),(728,858,41),(95,792,45)]:
        p.star(x,y,r+6,INK,r*1.34+9,.22,7)
        p.star(x,y,r-2,CREAM,r*1.29,.19,7)
    p.path('M60 214L32 183L55 175L81 214 M78 188L74 136L95 144L90 184 M888 375L927 353L932 372L897 386 M899 396L980 391L953 410L899 407',INK)

def lettering(p):
    with p.g('translate(458 622) rotate(-8) scale(.94)'):
        p.text(0,117,'BTA  004',13,INK,w=800,spacing=1.4,anchor='middle')
    def stencil(text,cx,cy,arc,angle,size,spacing):
        with p.g(f'translate({cx} {cy}) rotate({angle})'):
            for offset,color,stroke,sw in [(9,INK,INK,141),(0,CREAM,INK,120),(0,CREAM,CREAM,7)]:
                for i,ch in enumerate(text):
                    d=i-(len(text)-1)/2
                    x=d*spacing
                    y=arc*d*d+offset
                    with p.g(f'translate({x} {y}) rotate({d*1.65*arc})'):
                        p.text(0,0,ch,size,color,font='outfit',w=900,anchor='middle',width=spacing*1.11,
                          stroke=stroke,stroke_width=sw,paint_order='stroke')
    stencil('STEREO',260,139,4.8,-8,125,68)
    stencil('BLOOM',687,924,3.2,-5,149,99)

if __name__=='__main__':
    press(3,sketch,lettering,grain=5,halftone=.16,fringe=.28,weather=.41)
