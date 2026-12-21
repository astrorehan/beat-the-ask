"""Low Orbit · approach over a blue limb."""
from press import Paper,press,random,math

NIGHT='#080d2b'
DARK='#061445'
DEEP='#102877'
BLUE='#184de8'
MIDDLE='#3275fe'
SKY='#59d3ff'
ICE='#aceaff'
WHITE='#f9fbfc'
TANGERINE='#ff5224'
WARM='#ffb933'

def space(p):
    rng=random.Random(421)
    p.rect(0,0,1000,1000,p.gradient('space',[NIGHT,DEEP,BLUE],(.14,.05,.85,.78)))
    p.glow(737,434,682,'#284eff',.74)
    p.glow(106,851,333,'#263cff',.65)
    for i in range(560):
        x,y=rng.uniform(0,1000),rng.uniform(0,1000)
        r=rng.uniform(.42,1.65)
        p.circle(x,y,r,ICE,opacity=rng.uniform(.15,1))
    for x,y,r in [(188,273,11),(673,66,7),(859,217,12),(864,97,4),(912,113,22),
                  (355,236,14),(53,538,14),(152,613,5),(721,315,5),(112,395,3)]:
        p.glow(x,y,r*4,SKY,.77)
        p.star(x,y,r*.8,WHITE,r*1.2,.13,7)
    for i in range(22):
        x,y=rng.randrange(1000),rng.randrange(700)
        w=rng.random()**3*200+18
        p.path(f'M{x} {y}l{w} {-w*.74}l{-w*.9} {w*.69}Z',ICE,opacity=.36)
    # Long orbits keep their shape even on a tiny sleeve.
    p.path('M-40 839C292 386 808 -24 1241 -161 M-46 928C357 354 875 -6 1166 -75',stroke=MIDDLE,sw=2)
    p.path('M-20 818C286 413 717 -8 1314 -215',stroke=SKY,sw=1.4,stroke_dasharray='1 8')
    p.path('M1069 24C580 82 107 643 -6 852',stroke=SKY,sw=1.1,opacity=.65)
    p.path('M182 237Q316 -12 662 -23',stroke=ICE,sw=.8,opacity=.4)
    p.path('M24 727L139 565L139 570L126 589Z',BLUE)
    # A tiny relay station.
    with p.g('translate(173 378) rotate(-32)'):
        p.rect(-21,-10,42,20,NIGHT)
        p.rect(-13,-13,30,13,WHITE)
        p.rect(-18,-9,9,4,WARM)
        p.rect(-4,-25,3,50,NIGHT)
        p.rect(-2,-32,2,26,SKY)
        p.line(-61,-2,52,-2,ICE,2)
        for x in (-85,24):
            p.rect(x,-14,60,29,NIGHT)
            p.rect(x,-14,60,2,ICE)
            for i in range(4):
                p.rect(x+2+i*15,-10,11,10,BLUE)
                p.rect(x+2+i*15,2,11,10,DEEP)
        p.circle(22,0,9,ICE)
        p.rect(17,1,14,6,MIDDLE)
        p.line(21,-1,29,-7,NIGHT,2)
        p.star(-83,-13,11,WHITE,20)

def blue_marble(p):
    cx,cy,r=1050,1295,913
    glow=p.gradient('atmosphere',[(0,BLUE),(.85,BLUE,.6),(.906,MIDDLE,.8),(.95,MIDDLE,.33),(1,BLUE,0)],(.5,.5,.5),True)
    p.circle(cx,cy,r+115,glow)
    for dr,width,c,alpha in [(18,1,SKY,.76),(9,10,SKY,.6),(3,7,ICE,.8),(0,6,WHITE,.91)]:
        p.circle(cx,cy,r+dr,'none',c,width,opacity=alpha)
    earth=p.gradient('ocean',[DARK,(.49,NIGHT),(.66,DEEP),(.8,'#183fd0'),(.93,'#1874f7'),(.98,'#44cfff'),ICE],(.5,.5,.5),True)
    p.circle(cx,cy,r,earth)
    rng=random.Random(56)
    def dot(angle,radius):
        a=math.radians(angle)
        return cx+math.cos(a)*radius,cy+math.sin(a)*radius
    # Compress weather systems near the horizon.
    for i in range(800):
        theta=rng.uniform(195,274)
        f=rng.uniform(.02,.91)
        k=f**2
        a=theta+8*math.sin(k*8+theta*.12)+3*math.sin(theta*.32+k*17)
        weight=.32*math.sin(a*.43+k*16)+.4*math.sin(a*.8-k*8)+.42*math.cos(k*21+a*.55)
        if weight<-.31:continue
        dist=r-k*570
        span=rng.uniform(.7,5.3)*(weight+.95)
        radius=rng.uniform(1,11)*(.31+f*3)
        item=[]
        for j in range(15):
            at=j/14
            item.append(dot(a+span*at,dist+radius*(math.sin(math.pi*at)*.73+rng.uniform(-.2,.2)-at*.45)))
        for j in range(13,-1,-1):
            at=j/14
            item.append(dot(a+span*at,dist-radius*(math.sin(math.pi*at)*.56+rng.uniform(-.16,.19)+at*.45)))
        palette=[ICE,SKY,WHITE,BLUE] if f<.35 else [DEEP,MIDDLE,SKY,ICE] if f<.65 else [BLUE,DEEP,MIDDLE,SKY]
        p.poly(item,rng.choice(palette),opacity=rng.uniform(.15,.88))
    for i in range(16):
        a=rng.uniform(192,270)
        r0=r-rng.uniform(4,120)
        p.lines([dot(a+j*.63,r0-.12*j) for j in range(rng.randrange(2,16))],ICE,rng.uniform(.7,2.4),opacity=.68)
    p.path('M559 1014Q573 898 718 860Q853 823 1007 698M774 1065Q808 932 974 849L1074 793',stroke=SKY,sw=1.3,opacity=.59)
    # Sunrise flares over the limb.
    p.glow(846,408,284,SKY,.97)
    p.glow(845,407,89,WHITE,.98)
    p.star(846,406,170,WHITE,13,.12,-12)
    p.star(845,406,32,WHITE,54,.16,-13)
    p.circle(845,406,14,WHITE)

def tether(p):
    path='M456 503 C275 496 350 892 693 874 C1060 857 989 495 769 606 C627 681 804 841 1066 856'
    p.path(path,stroke=NIGHT,sw=22)
    p.path(path,stroke=BLUE,sw=13)
    p.path(path,stroke=ICE,sw=7)
    p.path(path,stroke=WHITE,sw=3,transform='translate(-1 -4)')
    p.path(path,stroke=NIGHT,sw=5,stroke_dasharray='2 15',opacity=.66)
    with p.g('translate(737 722) rotate(55)'):
        p.rect(-30,-13,60,26,NIGHT,6)
        p.rect(-14,-10,38,20,WHITE,4)
        p.rect(-21,-11,14,22,TANGERINE,3)
        p.line(9,-9,9,9,DARK,4)
    path='M-44 462 C35 847 530 806 410 537'
    p.path(path,stroke=NIGHT,sw=13)
    p.path(path,stroke=TANGERINE,sw=8)
    p.path(path,stroke=WARM,sw=3,transform='translate(0 -2)')

def pack(p):
    p.path('M-178 -191H-62L16 -143L56 85L-10 185L-240 93L-245 -147Z',NIGHT,NIGHT,10)
    p.path('M-238 -142L-193 -178H-143L-159 -142Z',ICE)
    p.path('M-221 -153L-225 -207H-218L-204 -161Z',DARK,NIGHT,5)
    p.line(-225,-209,-220,-302,WHITE,3)
    p.line(-211,-150,-203,-274,NIGHT,5)
    p.line(-209,-150,-201,-274,SKY,2)
    p.circle(-220,-302,4,TANGERINE)
    p.path('M-238 -132H-183L-170 101L-238 82Z',BLUE)
    p.path('M-235 -131H-212L-223 -29L-219 53L-236 39Z M-202 -61L-186 -73V17Z',SKY)
    p.rect(-235,-54,71,56,NIGHT,4)
    for x in range(5):
        p.rect(-232+x*10,-39,5,24,MIDDLE)
    p.path('M-206 -131L-225 -112L-227 -75L-207 -94Z',WHITE)
    p.rect(-248,-101,27,32,NIGHT,3)
    p.rect(-243,-98,13,11,TANGERINE)
    p.rect(-234,40,84,28,NIGHT,3)
    p.path('M-188 -130H-148V87L-190 83Z',DEEP)

def arm(p,front=True):
    arm='M-135 -82C-155 -91 -196 -82 -208 -41L-232 18L-225 33L-239 62L-231 81L-252 107L-271 159L-308 195L-358 221L-381 235L-356 289L-312 296L-245 258L-213 251L-157 171L-123 128L-119 87L-75 -12Z'
    p.path(arm,WHITE,NIGHT,10)
    with p.clip(arm):
        p.path('M-201 -46L-188 -54L-197 -25L-190 -15L-145 -50L-160 -20L-146 17L-176 61L-168 72L-192 102L-219 111L-237 134L-209 130L-239 161L-233 169L-281 202L-308 210L-291 221L-349 259L-354 299L-186 272L-49 -2L-97 -155Z',ICE)
        p.path('M-183 69L-159 77L-217 147L-202 143L-240 183L-215 177L-273 212L-239 206L-318 256L-334 289L-136 288L-11 -45L-140 -64Z',MIDDLE)
        p.path('M-140 4L-151 69L-198 145L-171 132L-225 189L-211 194L-257 224L-249 230L-325 282L-341 307L-174 281L-47 -7Z',DEEP)
        p.path('M-173 115L-143 73L-162 122L-212 197L-184 184L-233 239L-281 271L-311 299L-126 256L-33 2Z',NIGHT)
        p.path('M-263 138L-242 134L-251 147L-220 150L-226 154L-255 151L-271 166L-262 191L-302 183Z',MIDDLE)
        p.path('M-322 192Q-303 238 -270 272L-292 286Q-309 257 -341 266L-352 220Z',TANGERINE)
        p.path('M-341 215L-304 243L-318 219L-314 197Z',WARM)
        p.path('M-307 201L-328 237 M-269 164L-248 174 M-309 254L-283 230 M-253 215L-231 214 M-226 61L-176 87 M-207 103L-191 103',stroke=DARK,sw=4)
    p.path('M-245 49L-207 54L-169 72L-146 96L-169 114L-228 78L-249 73Z',TANGERINE,NIGHT,5)
    p.path('M-243 55L-210 59L-175 79L-199 75L-243 68Z',WARM)
    p.path('M-222 -21L-202 -42L-167 -34L-181 2L-214 -6Z',DARK)
    p.circle(-194,-20,14,TANGERINE)
    p.star(-193,-21,11,WHITE,14,.16,27)
    p.ellipse(-194,-19,18,6,'none',ICE,1.2,angle=-15)
    # Glove with flexed thumb and four loose fingers.
    with p.g('translate(-351 257) rotate(-22)'):
        outline='M0 -33L-43 -30L-87 -51L-101 -46Q-106 -37 -93 -30L-78 -20L-125 -22Q-139 -20 -131 -8L-108 -1L-149 2Q-159 12 -141 19L-117 20L-139 27Q-141 40 -127 42L-107 40L-119 50Q-117 63 -85 55L-49 43L-26 33L6 31Z'
        p.path(outline,WHITE,NIGHT,6)
        p.path('M-138 14L-87 4L-58 10L-63 -14L-25 -23L-15 29L-65 40L-86 54L-116 53L-101 36L-136 33L-111 20Z',MIDDLE)
        p.path('M-131 31L-104 22L-65 18L-31 8L-35 31L-88 51L-110 50L-77 31Z',DEEP)
        p.path('M-123 -3L-82 -6M-121 20L-85 15M-108 39L-82 31M-77 -20L-47 -23M-48 -22L-57 5',stroke=NIGHT,sw=3)
        p.path('M-25 -36H13L16 36H-24Z',DEEP,NIGHT,4)
        p.rect(-20,-29,26,32,SKY)

def console(p):
    suit='M-115 -114L35 -152Q128 -136 151 -76Q191 -62 176 -5L172 88L203 130L193 170L201 197L150 222L137 219L-73 211L-106 180L-118 140L-92 93L-145 -31Z'
    p.path(suit,WHITE,NIGHT,10)
    p.path('M-130 -62L-66 -90L35 -50L69 29L108 50L89 151L187 131L186 196L106 231L-101 204L-100 187L-116 178L-114 137L-95 89Z',MIDDLE)
    p.path('M-150 -36L-97 -14L-80 -71L-38 -82L-53 -2L-10 -28L-36 25L-28 75L14 80L-11 124L143 143L10 167L-111 163L-82 113L-104 131L-93 90Z',ICE)
    p.path('M-111 -95L-70 -137L-68 -36L-98 0L-74 77L-113 59L-154 -65Z M93 -85L133 -72L172 60L158 79Z',NIGHT)
    p.path('M-107 -58L-65 -48L-72 -27L-115 -42Z',TANGERINE)
    p.path('M130 36L178 21L171 99L199 145L184 161L135 161Z',SKY)
    p.path('M-106 90L-41 91L-12 105L-90 101L-104 136L-67 128L-113 169L-101 141L-122 120Z',DEEP)
    p.path('M130 39L178 16L169 39Z M154 124L162 74L139 119L115 146Z M100 106L83 122L117 116Z',MIDDLE)
    p.path('M-113 154L184 129L191 174L126 182L-92 203L-132 193Z',DARK,NIGHT,7)
    p.path('M-116 160L170 139L151 148L-114 178Z',SKY)
    for x in range(4):
        y=166-x*6
        p.rect(-83+72*x,y,36,30,DEEP,3,stroke=NIGHT,stroke_width=5)
        p.rect(-81+72*x,y+1,27,14,ICE,2)
    p.rect(-5,161,39,31,TANGERINE)
    p.rect(-129,151,43,46,ICE,6,stroke=NIGHT,stroke_width=5)
    p.rect(-123,167,17,24,BLUE,3)
    # Chest unit with rotary patch and indicator bars.
    with p.g('rotate(-7)'):
        p.rect(-78,-64,211,176,DEEP,23,stroke=NIGHT,stroke_width=9)
        p.rect(-70,-69,188,163,WHITE,17,stroke=NIGHT,stroke_width=4)
        p.rect(-64,-54,166,59,ICE,6)
        p.rect(-42,-39,127,29,NIGHT,5)
        for i in range(6):p.rect(-31+i*19,-32,9,13,WARM if i<3 else BLUE)
        p.circle(65,44,29,NIGHT)
        p.circle(65,44,21,TANGERINE)
        p.circle(65,44,14,WHITE)
        p.circle(65,44,8,NIGHT)
        p.rect(-51,16,66,55,DARK,3)
        for i in range(5):p.rect(-43+i*11,24,6,36,SKY)
        p.rect(92,18,8,46,BLUE)
        p.line(-52,80,87,80,MIDDLE,4)
    # Life-support line.
    path='M-177 69C-134 256 30 197 62 43'
    p.path(path,stroke=NIGHT,sw=36)
    p.path(path,stroke=BLUE,sw=25)
    p.path(path,stroke=ICE,sw=22,stroke_dasharray='3 7')
    p.path(path,stroke=WHITE,sw=4,transform='translate(2 -4)',opacity=.7)
    p.circle(65,42,14,TANGERINE,NIGHT,4)
    p.line(59,46,70,35,WARM,5)

def boot(p):
    outline='M-68 135Q-127 149 -160 213L-164 273L-214 372L-201 394L-222 420L-254 518L-279 524L-309 569L-303 606L-231 621L-183 606L-147 538L-149 522L-116 472L-110 437L-85 409L-96 377L-68 354L5 274L35 198Z'
    p.path(outline,WHITE,NIGHT,10)
    with p.clip(outline):
        p.path('M-181 193L-96 202L-118 269L-107 286L-132 327L-137 315L-166 379L-201 405L-189 423L-208 479L-232 509L-218 545L-281 567L-307 557L-362 615L-139 646L48 309L82 166L-95 134Z',ICE)
        p.path('M-170 248L-91 265L-134 292L-138 303L-124 312L-111 288L-69 267L-66 281L-127 363L-178 399L-138 390L-160 447L-178 453L-187 481L-207 493L-213 527L-271 592L-213 627L-85 589L127 200L-108 136Z',MIDDLE)
        p.path('M-147 178L-65 203L-22 227L-40 267L-87 292L-34 282L-74 326L-63 308L-116 343L-164 370L-146 362L-125 375L-101 362L-151 432L-120 428L-199 542L-164 592L59 416L130 108Z',DEEP)
        p.path('M-172 240L-156 269L-111 287L-108 301L-135 291L-160 275L-172 284Z M-146 344L-154 362L-194 378L-171 350Z',BLUE)
        p.path('M-211 406L-146 431L-178 452L-134 452L-127 415L-109 409L-202 396Z',NIGHT)
        p.path('M-201 339L-161 346L-111 370L-88 365L-93 347L-136 325L-200 314Z',TANGERINE)
        p.path('M-193 317L-138 336L-160 343L-210 331Z',WARM)
        p.path('M-263 492L-203 511L-191 534L-138 516L-117 554L-147 584L-232 595L-317 571L-307 545L-243 535Z',DEEP)
        p.path('M-291 545L-213 539L-220 557L-300 571Z M-175 514L-146 506L-161 531Z',SKY)
        p.path('M-305 566L-199 586L-121 529L-125 609L-238 650L-334 611Z',NIGHT)
        p.path('M-296 579L-210 599',stroke=TANGERINE,sw=9,stroke_dasharray='9 8')
        p.path('M-194 370L-150 380M-211 435L-182 446M-148 274L-106 247',stroke=DEEP,sw=4)

def helmet(p):
    p.path('M-105 -66Q-75 -81 82 -94L146 -106L172 -98L159 -73Q135 -48 76 -42Q-59 -22 -99 -54Z',MIDDLE,NIGHT,7)
    p.path('M-68 -67Q106 -56 144 -84Q126 -48 -14 -49Z',ICE)
    shell=p.gradient('shell',[WHITE,(.55,WHITE),(.72,ICE),(.86,SKY),(1,MIDDLE)],(.24,.28,.74),True)
    p.ellipse(30,-201,169,149,shell,NIGHT,10,angle=-14)
    p.path('M-135 -208Q-135 -158 -62 -151L-31 -97L35 -74L9 -58Q-111 -51 -135 -208Z',DEEP)
    p.path('M-107 -147L-20 -165L79 -87L108 -70L43 -54L-56 -78Z',MIDDLE)
    p.path('M-104 -134Q-48 -109 -26 -76L9 -61L-20 -63L-76 -88Z',SKY)
    p.path('M-105 -258Q-92 -320 25 -345Q-72 -274 -42 -169L-94 -194Z',ICE)
    p.path('M-122 -230Q-79 -251 -57 -219Q-73 -289 -16 -337Q-112 -317 -122 -230Z',MIDDLE)
    p.path('M-29 -282Q-23 -350 68 -342Q7 -351 -29 -282Z',SKY)
    p.path('M-21 -251Q4 -307 72 -313L86 -323L143 -303L165 -268L83 -259L-12 -213Z',BLUE)
    p.ellipse(72,-205,131,121,NIGHT,NIGHT,6,angle=-17)
    p.ellipse(81,-206,122,110,ICE,angle=-14)
    p.ellipse(85,-206,119,107,NIGHT,angle=-14)
    glass=p.gradient('visor',[NIGHT,(.4,DARK),(.68,DEEP),(.82,BLUE),(.91,SKY),(1,WHITE)],(.36,.23,.79),True)
    p.ellipse(90,-202,106,96,glass,angle=-15)
    p.path('M-3 -188Q100 -300 195 -230Q76 -267 -3 -158Z',BLUE)
    p.path('M-3 -188Q100 -300 195 -230Q91 -286 -3 -185Z',ICE)
    p.path('M35 -231Q131 -301 185 -238Q110 -275 35 -231Z',WHITE,opacity=.82)
    p.path('M47 -226Q66 -250 101 -251L83 -245L88 -241L57 -231Z',ICE)
    p.path('M5 -154Q123 -212 194 -217L184 -176Q142 -92 54 -114L12 -143Z',NIGHT)
    p.path('M10 -147Q103 -123 193 -213Q154 -94 34 -125Z',MIDDLE)
    p.path('M22 -144Q93 -128 177 -180Q92 -84 22 -144Z',TANGERINE)
    p.path('M25 -141Q106 -117 166 -169Q86 -102 25 -141Z',WARM)
    p.glow(155,-241,46,SKY,.92)
    p.star(155,-241,41,WHITE,31,.12,-13)
    p.circle(147,-213,5,SKY)
    p.circle(168,-209,2,WHITE)
    p.circle(-87,-185,49,ICE,NIGHT,6)
    p.circle(-88,-184,39,BLUE,NIGHT,5)
    p.circle(-86,-186,29,DEEP,NIGHT,4)
    p.circle(-86,-186,21,TANGERINE)
    p.circle(-86,-186,12,WARM)
    p.path('M-115 -217Q-91 -238 -57 -221',stroke=WHITE,sw=6)
    p.path('M-42 -126L-15 -135L22 -99L22 -79L-28 -93Z',WHITE,NIGHT,4)
    for i in range(3):p.line(-22+8*i,-117+6*i,-25+8*i,-110+6*i,BLUE,4)
    p.path('M-63 -259Q-56 -278 -50 -282L-45 -270L-44 -283Q-6 -315 45 -315L20 -300L-7 -292L-19 -271L-31 -250L-54 -240Z',WHITE)
    p.path('M62 -330Q121 -324 161 -300M123 -143Q95 -123 69 -123',stroke=WHITE,sw=3)
    p.rect(-23,-335,62,19,TANGERINE,4,transform='rotate(-11 9 -324)')
    p.path('M-6 -332L33 -341L19 -333Z',WARM)

def sketch(p):
    space(p)
    blue_marble(p)
    tether(p)
    with p.g('translate(505 510) rotate(24) scale(.72)'):
        with p.g('scale(-.84 .89) rotate(10)'):boot(p)
        with p.g('translate(30 0) scale(-1 1) rotate(49)'):arm(p,False)
        pack(p)
        boot(p)
        console(p)
        helmet(p)
        arm(p)

def lettering(p):
    p.text(41,148,'LOW',131,WHITE,w=700,spacing=-4,width=316)
    p.text(397,148,'ORBIT',131,WHITE,w=700,spacing=-4,width=514)
    p.text(51,193,'BTA   /   002',20,ICE,w=500,spacing=4)
    p.line(288,185,914,185,ICE,2)
    p.rect(931,50,21,97,TANGERINE)
    p.text(943,958,'EVA   16',17,WHITE,w=600,spacing=3,anchor='end')
    for i in range(6):p.path('M0 0h10l-11 18h-10Z',WHITE,transform=f'translate({701+i*16} 943)')
    p.star(962,184,11,WHITE,18,.18)

if __name__=='__main__':
    press(1,sketch,lettering,grain=6,bloom=.21,ink=.21,halftone=.135,fringe=.36,weather=.33)
