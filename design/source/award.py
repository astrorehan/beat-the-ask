"""An enamel score medal with pressed brass trim. The score is live text."""
import math
from io import BytesIO
import cairosvg
from PIL import Image
from press import Paper, OUT

INK='#241022'
WHITE='#fff9cb'
DEEP='#81401d'
SUN='#f9a739'
IVORY='#ffe6a0'

def medal():
    p=Paper()
    edge=p.gradient('rim',[
        (0,'#fbae3d'),(.17,'#ffefb4'),(.34,'#e27521'),(.48,'#ffeab5'),
        (.53,'#ffd367'),(.75,'#a04419'),(.92,'#faac34'),(1,'#faca5e')],(.25,0,.68,1))
    metal=p.gradient('gold',[
        (0,'#ffc859'),(.16,'#fffacc'),(.28,'#ffc460'),(.38,'#c5701a'),
        (.55,'#ffc957'),(.66,'#fff0b9'),(.77,'#ffdb7b'),(.95,'#d66a0c'),(1,'#a74613')],(.09,.18,.77,.89))
    core=p.gradient('enamel',[
        (0,'#513b43'),(.63,'#271c2e'),(.94,'#120d1d'),(1,'#060512')],(.41,.27,.73),True)
    sun=p.gradient('shine',[WHITE,'#fff9ae',SUN,'#f69124'],(.1,0,.65,1))
    shadow=p.gradient('shadow',['#ea813a','#6d321e','#bb672b','#623515'],(.1,.32,.85,.71))
    p.circle(500,516,469,INK,INK,27)
    p.circle(500,518,464,shadow,DEEP,16)
    # Knurling around the turned rim.
    with p.g('translate(500 517)'):
        for i in range(148):
            with p.g(f'rotate({360*i/148})'):
                p.path('M-7 -472L-11 -450L-2 -429L5 -467Z',IVORY,opacity=.73)
    p.circle(500,490,461,edge,IVORY,9)
    p.circle(500,490,446,metal,'#e68230',7)
    p.circle(500,490,422,'none',WHITE,5)
    p.circle(500,490,405,shadow,DEEP,6)
    p.circle(500,490,392,core,INK,9)
    p.circle(500,490,374,'none',metal,4)
    p.circle(500,490,365,'none',IVORY,4,stroke_dasharray='4 14',opacity=.65)
    for i in [13,31,49,67,85,103,121,139,157,175,193,211,229,247,265,283,301,319,337,355]:
        with p.g(f'rotate({i} 500 490)'):
            p.circle(500,55,6,'#762c14')
            p.circle(500,51,5,WHITE)
    for d in [-1,1]:
        with p.g('translate(1000 0) scale(-1 1)' if d==1 else None):
            p.path('M396 782C236 712 155 543 237 328',stroke=metal,sw=9)
            for i in range(8):
                with p.g(f'rotate({i*12} 500 490)'):
                    with p.g('translate(339 750) rotate(30)'):
                        p.path('M0 0Q-62 0 -90 48Q-51 54 0 0Z',metal)
                        p.path('M0 0Q-25 -49 -89 -53Q-49 -1 0 0Z',sun)
                        p.path('M0 0l-83 45Q-34 39 0 0',DEEP,opacity=.42)
    # A specular reflection moves across the bevel, leaving a quiet dial at the centre.
    with p.clip('M500 118A372 372 0 1 0 500.01 118Z'):
        p.path('M-30 520L689 -31H987L207 549Z',WHITE,opacity=.032)
    # Five raised grooves repeat the store mark. They are part of the rim,
    # not a second grading system competing with the numeric result.
    with p.g('rotate(-14 500 255)'):
        for i,h in enumerate([19,38,59,39,19]):
            x=500+(i-2)*29
            p.line(x,258-h,x,258+h,INK,20)
            p.line(x,255-h,x+.2,255+h,sun,18)
            p.line(x-3,255-h,x-3,255-h*.27,WHITE,5)
    p.star(371,279,30,IVORY,43,angle=-12)
    p.star(627,279,30,IVORY,43,angle=12)
    p.star(470,24,100,WHITE,13,angle=-3)
    p.glow(164,196,76,WHITE,.68)
    p.star(164,196,47,WHITE,98,angle=33)
    p.star(847,764,41,WHITE,55,angle=39)
    p.path('M374 775Q498 825 628 775',stroke=metal,sw=4)
    for x in [480,500,520]:
        p.circle(x,825-(x!=500)*6,6,metal)
    raw=cairosvg.svg2png(bytestring=p.svg().encode(),output_width=1400,output_height=1400)
    return Image.open(BytesIO(raw)).convert('RGBA').resize((454,454), Image.Resampling.LANCZOS)

if __name__=='__main__':
    medal().save(OUT/'score.webp',quality=94,method=6)


