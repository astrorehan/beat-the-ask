"""The two guest portraits. Small avatars use the same silhouettes in web/ui.js."""
from io import BytesIO
import cairosvg
from PIL import Image
from press import Paper, OUT

INK = '#100d20'
EYE = '#1c1230'
WHITE = '#fffdfa'
CREAM = '#ffefc8'

def hardware(p, gold):
    tube = p.gradient('rail', [INK, '#464056', '#e1dae3', '#f9f6ef', '#9c9ca7', '#312c3d', '#9e8d97'])
    bend = p.gradient('bend', ['#312b4c', '#121226', '#2b2c42', '#0c0e18', '#070810', '#1c1729'])
    glint = p.gradient('glint', ['#847f99', '#ded4d5', WHITE, '#88899a', '#201f35', '#27283a', '#aca5af'], (.3,0,.79,1))
    plastic = p.gradient('case', ['#5d5e75','#343852','#252036','#100f1e','#555061'], (.4,0,.65,1))
    leather = p.gradient('plush', ['#55536b','#252134','#0c0b1a','#171a2c','#2d2446'], (.33,.23,.86),True)
    crown = 'M136 562C70 4 700 -111 864 400'
    # One cushion sits behind the face. The other holds the gold waveform badge.
    p.path(crown,stroke=INK,sw=102)
    p.path(crown,stroke=bend,sw=83)
    p.path('M106 510C81 62 634 -123 853 303',stroke=glint,sw=18)
    p.path('M116 445C131 80 612 -61 824 295',stroke='#51536c',sw=14)
    p.path('M208 192Q315 55 501 61',stroke=WHITE,sw=7)
    p.path('M555 63Q728 83 850 291',stroke=gold,sw=8)
    with p.g('translate(836 491) rotate(-12)'):
        p.rect(-32,-180,85,255,plastic,39,stroke=INK,stroke_width=10)
        p.rect(-28,-139,150,276,plastic,81,stroke=INK,stroke_width=19)
        p.ellipse(72,0,48,130,bend,glint,9)
        p.ellipse(75,-12,49,118,leather,gold,15)
        p.ellipse(28,-14,68,158,leather,INK,8)
    return tube, bend, glint, plastic, leather

def face(p, tangerine, trim):
    if tangerine:
        colors = ['#ffeac3','#ffd08c','#ff995c','#fa7043','#be3b2c','#913342','#ff8875']
        outline, glow, cheek = '#65203e', '#ff987a', '#ff474d'
    else:
        colors = ['#ffe7fc','#e4cbff','#c2a4ff','#a385fa','#7455d4','#482e94','#ac80fd']
        outline, glow, cheek = '#392168', '#f0abff', '#e68bee'
    ball=p.gradient('vinyl',[(k,c) for k,c in zip([0,.32,.62,.76,.90,.97,1],colors)],(.42,.35,.67),True)
    p.ellipse(521,544,368,370,INK,INK,21)
    p.ellipse(521,540,367,370,ball,outline,8)
    p.path('M229 394C318 167 596 106 783 310C682 237 558 243 452 291Q330 349 229 394',WHITE,opacity=.11)
    p.path('M324 250C486 111 704 186 791 296Q655 190 459 221Q376 237 324 250',CREAM,opacity=.64)
    p.path('M816 337Q907 495 838 657Q874 473 816 337Z',CREAM,opacity=.67)
    p.path('M359 821C536 950 815 850 872 615Q818 837 611 883Q467 912 359 821',glow,opacity=.82)
    p.glow(391,277,145,WHITE,.75,72)
    p.ellipse(404,259,71,24,WHITE,angle=-22,opacity=.85)
    p.ellipse(316,302,15,9,WHITE,angle=-36,opacity=.83)
    p.ellipse(663,228,40,11,WHITE,angle=16,opacity=.7)
    p.glow(818,392,37,WHITE,.45,78)
    for x,y,w in [(406,578,90),(781,530,62)]:
        p.glow(x,y,w,cheek,.99,57)
        for i in range(3):
            p.line(x-19+i*21,y-12,x-26+i*21,y+7,WHITE,7,opacity=.67)
    dark=p.gradient('eyes',['#423358','#221631',INK,'#140e25'],(.46,0,.63,1))
    for x,y,w in [(485,468,41),(726,440,37)]:
        if tangerine and x>600:
            p.path('M673 462Q700 428 755 458',stroke=CREAM,sw=37,opacity=.52)
            p.path('M673 458Q697 410 755 449',stroke=INK,sw=39)
        else:
            p.ellipse(x,y+7,w+4,89,WHITE,angle=-6,opacity=.53)
            p.ellipse(x,y,w+3,89,outline,angle=-6)
            p.ellipse(x,y-4,w,83,dark,INK,6,angle=-6)
            p.ellipse(x-11,y-47,12,17,WHITE,angle=10)
            p.circle(x+11,y-20,5,WHITE)
            p.ellipse(x+7,y+53,20,12,trim,opacity=.35)
    # A recessed smile and reflected light underneath the lower lip.
    smile='M450 627Q606 696 766 568C725 766 587 803 450 627Z'
    p.path('M478 667Q631 835 743 636',stroke=WHITE,sw=24,opacity=.37)
    p.path(smile,EYE,INK,20)
    with p.clip(smile):
        p.path('M446 607Q580 689 779 548L741 635Q615 733 490 682Z',WHITE)
        p.path('M524 754Q569 675 646 715Q719 654 754 721L731 806H559Z','#ff7d98',INK,8)
        p.path('M613 742Q694 709 745 719L641 768Z','#fa465b')
    p.path(smile,stroke=INK,sw=15)
    p.path('M428 639Q443 633 457 601M735 556Q758 568 782 576',stroke=INK,sw=19)
    p.ellipse(406,716,20,10,glow,opacity=.51,angle=46)

def earpiece(p, gold, trim, line, materials):
    tube,bend,glint,plastic,leather=materials
    p.path('M288 348Q437 406 373 724Q302 847 191 665L180 431Z',INK,opacity=.25)
    with p.g('translate(217 536) rotate(-9)'):
        p.rect(-113,-215,77,305,glint,18,stroke=INK,stroke_width=13)
        p.rect(-102,-198,56,111,plastic,18,stroke=INK,stroke_width=5)
        p.path('M-97 -164h45m-43 13h45m-43 13h45',stroke='#9995ad',sw=5)
        p.rect(-94,-124,40,146,tube,14)
        p.ellipse(41,29,130,215,leather,INK,17)
        p.ellipse(53,21,116,195,plastic,INK,3)
        p.ellipse(58,20,104,187,leather)
        p.path('M62 -166Q162 -160 161 30M111 168Q92 192 63 196',stroke='#c3b9d9',sw=5,opacity=.79)
        for y in range(-128,174,18):
            delta=128-0.0028*(y-31)**2
            p.path(f'M{delta-18} {y}l24 -6',stroke='#131022',sw=4,opacity=.48)
        p.ellipse(-11,25,139,184,plastic,INK,22)
        p.ellipse(-27,21,118,178,bend,glint,12)
        p.ellipse(-42,20,105,163,INK,INK,7)
        p.ellipse(-54,16,103,158,plastic,gold,18)
        p.ellipse(-54,14,95,147,leather,INK,5)
        p.ellipse(-58,10,92,142,plastic,'#777287',4)
        p.path('M-138 -19Q-96 -147 -25 -105Q8 -83 21 -36L-134 41Z',WHITE,opacity=.09)
        p.ellipse(-64,7,71,102,bend,INK,8)
        p.ellipse(-64,7,65,96,leather,line,5)
        p.path('M-154 0Q-135 -109 -85 -122M-68 -128Q-23 -130 0 -87',stroke=WHITE,sw=7,opacity=.72)
        p.path('M-137 -51Q-159 28 -137 74',stroke=trim,sw=8)
        with p.g('translate(-68 8) skewY(-13) rotate(-13)'):
            for i,h in enumerate([14,30,57,31,14]):
                x=(i-2)*19
                p.line(x,-h,x+.3,h,gold,13)
                p.line(x-3,-h,x-3,h-2,CREAM,3,opacity=.72)
        p.circle(20,146,11,trim,INK,3)
        p.circle(16,144,4,WHITE)

def portrait(slot):
    p=Paper()
    orange=slot==2
    trim='#94ffe0' if orange else '#ffcf75'
    gold=p.gradient('trim', ['#ab641c', '#ffe196', '#fff2ba', '#edab36', '#81452e', '#efb45d'],(.21,0,.79,1))
    line='#8b8ca0'
    with p.g('translate(1000 0) scale(-1 1)' if orange else None):
        tube=hardware(p,gold)
        face(p,orange,trim)
        earpiece(p,gold,trim,line,tube)
        p.glow(193,445,101,WHITE,.4)
        p.star(193,445,45,WHITE,61,angle=16)
        p.star(703,198,28,WHITE,50,angle=-17)
    raw=cairosvg.svg2png(bytestring=p.svg().encode(),output_width=1600,output_height=1600)
    out=Image.open(BytesIO(raw)).convert('RGBA')
    out=out.resize((400,400), Image.Resampling.LANCZOS)
    out.save(OUT/f'guest-{slot}.webp',quality=91,method=6)

if __name__=='__main__':
    for index in (1,2):
        portrait(index)

