"""Velour · last call at the listening bar."""
from press import press,math,random
BLACK='#241338'
INK='#301647'
PURPLE='#4d246a'
MAUVE='#83469a'
LILAC='#b685dc'
FUCHSIA='#ed398f'
PINK='#ff74ae'
BLUSH='#ffacc8'
ROSE='#ffcfde'
ICE='#b1ffff'
WHITE='#fff3ce'
GOLD='#ffd048'

def wallpaper(p):
    rng=random.Random(61)
    p.rect(0,0,1000,1000,p.gradient('rose',[BLUSH,(.46,PINK),(.79,FUCHSIA),'#bc326e']))
    for x in range(-100,1100,108):
        for y in range(-100,1010,108):
            p.path(f'M{x} {y}l54 54-54 54-54-54Z',FUCHSIA,opacity=.19)
            p.star(x+54,y+54,6,BLUSH,10,opacity=.55)
    p.circle(490,556,440,'none',ROSE,3)
    p.circle(490,556,416,'none',ROSE,1.7,opacity=.62)
    p.circle(490,556,426,'none',WHITE,1.3,stroke_dasharray='1 13')
    p.glow(540,513,602,'#ffbcca',.86)
    for i in range(60):
        x,y=rng.random()*1000,rng.random()*800
        p.circle(x,y,rng.uniform(.8,3.6),WHITE,opacity=rng.uniform(.3,.83))
    for x,y,r,a in [(69,335,38,-13),(155,225,17,-2),(64,425,12,7),(855,167,31,17),(896,127,9,-4),
                     (912,275,22,13),(945,536,12,-10),(691,60,12,2),(72,50,9,13),(101,88,25,7),(38,610,13,-6)]:
        p.glow(x,y,r*2.8,WHITE,.35)
        p.star(x,y,r,WHITE,r*1.36,.135,a)
        p.circle(x,y,r*.93,'none',WHITE,1.7,opacity=.9)
    for x,y,r,a in [(64,718,.8,-14),(883,355,1,26),(912,394,.5,7),(147,419,.65,-21),(931,641,.63,18)]:
        with p.g(f'translate({x} {y}) rotate({a}) scale({r})'):
            p.path('M-22 -29Q-7 -33 0 -20Q13 -38 26 -28C48 -11 8 26 0 36C-8 24 -46 -13 -22 -29Z',FUCHSIA)
            p.path('M-18 -13Q-15 -22 -10 -19',stroke=ROSE,sw=6)

def disc(p):
    p.rect(0,793,1000,222,MAUVE)
    p.path('M-54 786H1047L1025 939H-57Z',PURPLE)
    p.ellipse(480,915,475,139,BLACK)
    p.ellipse(478,900,465,129,LILAC)
    p.ellipse(478,892,465,129,BLACK)
    p.ellipse(478,882,465,129,PINK)
    p.ellipse(478,873,465,129,BLACK)
    for i in range(24):
        r=451-i*11
        p.ellipse(478,873,r,r*.265,'none',PURPLE if i%8 else MAUVE,1.4)
    p.path('M92 926L413 854L481 863L256 982L111 947Z M572 853L898 876L897 917L542 891Z',MAUVE,opacity=.33)
    p.path('M197 962L382 899L440 878L254 980Z M673 886L902 912L886 932Z',BLUSH,opacity=.31)
    p.ellipse(478,873,181,51,FUCHSIA,BLACK,8)
    p.ellipse(478,872,172,45,BLUSH,PINK,5)
    p.ellipse(478,872,152,37,'none',PURPLE,2)
    p.ellipse(478,872,95,22,'none',FUCHSIA,3)
    p.ellipse(478,873,38,8,BLACK)
    p.rect(466,851,25,22,BLACK,5)
    p.ellipse(478,853,12,6,ICE)
    p.path('M904 828L837 937L724 956',stroke=BLACK,sw=43)
    p.path('M904 828L836 934L713 954',stroke=LILAC,sw=26)
    p.path('M904 824L830 926L723 946',stroke=WHITE,sw=10)
    p.path('M766 919L777 972L646 993L600 955L666 932Z',BLACK)
    p.path('M754 926L765 965L659 980L621 954L676 938Z',PINK)
    p.path('M754 926L762 943L654 962L620 953L644 945Z',ROSE)
    p.rect(897,752,87,106,BLACK,14)
    p.rect(902,742,76,96,MAUVE,12)
    p.circle(941,773,26,BLACK)
    p.circle(941,769,17,PINK)
    p.circle(941,762,11,BLUSH)

def ears(p):
    outer='M-179 -137Q-330 -306 -344 -267Q-384 -143 -277 66L-140 4Z'
    p.path(outer,INK,BLACK,13)
    p.path('M-311 -141Q-283 -151 -266 -124Q-293 -177 -298 -234Q-327 -205 -309 -160 M-342 -226L-327 -259L-302 -245L-291 -226L-329 -239Z',PURPLE)
    p.path('M-308 -38Q-345 -158 -323 -235Q-281 -206 -217 -111L-238 -47Z',FUCHSIA,MAUVE,9)
    p.path('M-316 -101Q-340 -227 -318 -232Q-286 -201 -273 -171Q-301 -195 -308 -192L-295 -142L-303 -147Z',BLUSH)
    p.path('M-280 -73L-296 -124L-266 -112L-273 -148L-253 -126L-247 -151L-228 -111L-208 -128L-230 -68Z',BLACK)
    p.path('M-290 -70L-284 -120L-262 -83L-271 -121L-250 -96L-249 -124L-237 -117L-245 -75Z',PURPLE)
    p.path('M-354 -205Q-359 -249 -341 -270Q-321 -287 -269 -246Q-300 -278 -341 -274Q-363 -262 -354 -205Z',ROSE)
    p.path('M-344 -274Q-319 -291 -312 -272',stroke=WHITE,sw=4)

def whiskers(p):
    p.path('M-71 26Q-134 47 -189 4Q-164 55 -93 18',BLACK)
    p.path('M-181 -8Q-143 48 -70 17Q-159 53 -181 -8Z',LILAC)
    p.path('M-188 -4Q-138 53 -78 12',stroke='#110b1e',sw=16)
    p.path('M-191 -16L-174 -4L-182 -29L-158 -1L-119 17L-159 9L-164 22L-184 13L-201 0Z',BLACK)
    p.ellipse(-155,68,55,23,FUCHSIA,angle=8,opacity=.52)
    for i in range(4):
        p.line(-189+i*19,71,-177+i*19,58,PINK,5)
    p.path('M-118 91Q-262 56 -397 97 M-111 108Q-293 107 -378 161 M-117 121Q-248 145 -317 209',stroke=ROSE,sw=3.6)
    for x,y in [(-99,82),(-80,105),(-66,85)]:p.circle(x,y,4,BLACK)
    p.path('M-214 -22L-190 -58L-213 -49L-205 -62L-225 -60Z',MAUVE)

def phones(p):
    candy=p.gradient('shell'+str(len(p.defs)),[PINK,BLUSH,(.59,PINK),FUCHSIA,'#bc276e'],(.12,.03,.68,.89))
    p.ellipse(-284,33,108,161,BLACK,angle=17)
    p.ellipse(-291,32,98,150,MAUVE,BLACK,5,angle=17)
    p.ellipse(-303,26,90,145,INK,angle=17)
    p.ellipse(-308,33,68,146,BLACK,angle=17)
    p.ellipse(-337,16,80,143,BLACK,angle=17)
    p.ellipse(-338,15,75,135,candy,ROSE,3,angle=17)
    p.ellipse(-352,11,61,123,candy,BLACK,5,angle=17)
    p.path('M-306 -95Q-369 -110 -398 38Q-366 -52 -306 -95Z',WHITE)
    p.path('M-342 -106Q-284 -154 -268 -60Q-275 -116 -342 -106Z',ROSE)
    p.ellipse(-350,15,47,98,INK,BLUSH,3,angle=17)
    p.ellipse(-354,11,38,81,PURPLE,FUCHSIA,6,angle=17)
    p.ellipse(-354,11,30,70,INK,MAUVE,3,angle=17)
    with p.g('translate(-355 3) rotate(16) scale(.6 1)'):
        p.path('M-29 -21Q-13 -30 0 -12Q17 -37 32 -17Q49 5 0 49Q-53 -5 -29 -21Z',PINK)
        p.ellipse(-17,-10,8,5,WHITE,angle=-23)
    p.path('M-323 -111L-305 -160L-234 -138L-256 -85Z',BLACK,BLACK,6)
    p.path('M-309 -109L-293 -148L-242 -128L-254 -92Z',FUCHSIA)
    p.path('M-309 -107L-298 -138L-254 -125L-263 -104Z',BLUSH)
    p.path('M-302 -99L-280 -89L-279 -49L-291 -63Z',WHITE)
    p.path('M-357 114Q-324 110 -299 81',stroke=ROSE,sw=4)
    p.star(-389,-64,32,WHITE,45,.13,-8)

def kit(p):
    ears(p)
    with p.g('scale(-1 1)'):ears(p)
    fur=p.gradient('fur',[PURPLE,(.7,INK),BLACK],(.42,.32,.67),True)
    contour='M0 -181C126 -189 238 -155 282 -57Q313 3 290 80L325 69L286 117L316 123L245 143L261 159C202 199 136 233 15 223C-113 239 -211 193 -277 146L-252 136L-312 111L-282 84L-311 69L-277 58C-310 -53 -248 -151 -139 -166L-152 -187L-62 -169L-84 -200Z'
    p.path(contour,fur,BLACK,10)
    p.path('M-221 -64Q-160 -157 48 -156Q176 -158 240 -57Q137 -123 38 -100Q-79 -147 -221 -64Z',PURPLE)
    p.path('M-105 -148L-75 -109L-78 -141L-37 -94L-43 -144L2 -87L37 -137L31 -112L58 -129L44 -73L96 -120L75 -143L128 -124L105 -142L51 -161Z',INK)
    p.path('M-102 -131L-135 -97L-120 -134L-171 -108L-154 -130L-198 -108L-159 -144Z M108 -130L121 -101L133 -123L166 -99L159 -112L185 -88L171 -119Z',MAUVE)
    p.path('M-38 -35Q-7 -78 18 -46L49 45Q95 23 125 88Q128 115 198 129L143 148L153 155Q70 229 -7 224Q-131 201 -168 135L-139 139L-157 121Q-114 39 -64 46Q-41 48 -38 -35Z',BLUSH)
    p.path('M-20 -46L-24 3L-60 63Q-127 50 -136 121L-88 152L-115 153Q-32 238 133 149L114 151L154 125Q110 50 60 67Q23 67 13 -13L0 -55Z',WHITE)
    for s in [-1,1]:
        with p.g(f'scale({s} 1)'):
            p.path('M-181 -69Q-156 -102 -119 -71',stroke=MAUVE,sw=9)
            p.path('M-138 146Q-175 138 -204 109L-193 129L-239 112L-210 142L-236 144L-148 168Z',MAUVE)
            p.path('M-89 181Q-51 197 -21 184Q-83 181 -103 155Z',ROSE)
    p.path('M-28 58Q-31 41 -8 46L0 48L11 45Q36 41 27 58L7 78Q0 84 -8 77Z',PINK,BLACK,7)
    p.path('M-17 52L-5 54',stroke=WHITE,sw=5)
    p.path('M0 76L0 93Q-28 141 -56 106M0 93Q32 138 56 101',stroke=BLACK,sw=8)
    p.path('M-20 122Q0 138 19 119',stroke=PINK,sw=5)
    # Headband sits over fur and behind ears.
    p.path('M-278 -123C-193 -294 203 -287 279 -124',stroke=BLACK,sw=62)
    p.path('M-278 -123C-193 -294 203 -287 279 -124',stroke=FUCHSIA,sw=46)
    p.path('M-280 -127C-194 -302 208 -291 280 -127',stroke=BLUSH,sw=26)
    p.path('M-237 -184C-133 -282 146 -282 244 -178',stroke=WHITE,sw=8)
    for s in [-1,1]:
        with p.g(f'scale({s} 1)'):
            phones(p)
            whiskers(p)

def paw(p,x,y,a=1):
    with p.g(f'translate({x} {y}) scale({a} 1) rotate(-17)'):
        p.path('M-84 22Q-122 -76 -40 -85Q39 -103 83 -33Q142 19 92 66Q43 95 -14 81Q-59 92 -85 46Z',BLACK,BLACK,5)
        p.path('M-88 20Q-106 -89 -9 -75Q59 -63 66 -18Q82 -13 71 37L-75 43Z',PURPLE)
        p.path('M-90 9L-66 -27L-65 -16L-49 -37L-20 -21L-24 -48Q38 -31 49 -11Q72 -24 95 15Q128 66 65 71Q34 87 -12 70Q-79 83 -90 9Z',BLUSH,BLACK,6)
        p.path('M-79 -2L-52 -23L-40 -10L-31 -17L-8 -6L-15 -33L6 -20L17 -29L38 -6L67 -11Q101 1 95 38Q72 84 24 52Q-18 73 -49 50Q-77 48 -79 -2Z',WHITE)
        p.path('M4 16Q-16 50 0 72M48 6Q71 38 58 69',stroke=BLACK,sw=7)
        p.path('M-45 34L-28 38M10 38L33 39M69 30L83 26',stroke=PINK,sw=6)

def sketch(p):
    wallpaper(p)
    p.ellipse(503,767,313,192,INK,BLACK,9)
    p.ellipse(466,730,189,114,BLUSH,BLACK,6)
    p.path('M398 701L457 796L516 740L494 792L555 708Z',WHITE)
    disc(p)
    p.path('M168 614C32 644 6 749 158 755C311 753 62 867 -23 786',stroke=BLACK,sw=20)
    p.path('M168 614C32 644 6 749 158 755C311 753 62 867 -23 786',stroke=PINK,sw=10)
    with p.g('translate(492 503) rotate(-7) scale(.99)'):kit(p)
    paw(p,215,772)
    paw(p,731,754,-1)

def lettering(p):
    with p.g('translate(169 54) rotate(-3 312 56) scale(1.06 1.1) skewX(-8)'):
        logo(p)
    p.text(468,903,'BTA   006',17,BLACK,w=850,spacing=2,width=99,anchor='middle')

def main():
    press(5,sketch,lettering,grain=5,bloom=.115,halftone=.11,weather=.44,fringe=.18)

def logo(p):
    # A single hand-lettered line of italic brush strokes.
    script=[
      'M-48 59C-43 24 13 -13 34 24Q42 38 41 112C110 42 119 3 105 -6Q96 -11 83 12',
      'M69 104Q114 82 144 59C168 41 188 62 162 81Q146 91 122 86C110 139 202 105 241 41C265 1 250 -15 236 -6C206 18 193 92 203 102C219 119 247 87 257 73',
      'M296 53C254 51 230 129 280 113C309 104 322 45 293 53C283 65 315 87 354 56',
      'M356 51C327 129 351 138 397 61L404 51Q365 158 454 77L468 51C492 42 492 74 475 67Q469 66 467 106C497 56 501 57 532 62Q565 69 596 29',
      'M108 146Q260 120 528 137'
    ]
    for y,color,sw in [(7,BLACK,33),(0,BLACK,32),(0,WHITE,19)]:
        with p.g(f'translate(0 {y})'):
            for i,d in enumerate(script):
                p.path(d,stroke=color,sw=sw*(.43 if i==4 else 1))
    p.star(588,96,26,BLACK,33,.2)
    p.star(588,96,17,WHITE,23,.18)
    p.star(165,18,14,WHITE,22,.17)

if __name__=='__main__':main()
