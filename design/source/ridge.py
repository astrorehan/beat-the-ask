"""Signal Path · a radio telescope on an alpine ridge."""
from press import Paper,press,random,math

NIGHT='#071e27'
FIR='#0b3234'
PINE='#115345'
GREEN='#187456'
MIST='#41a66c'
MINT='#86d888'
AURORA='#def58a'
WHITE='#fffbcc'
PEACH='#ff9c3e'
FIRE='#e64c2f'

def polar(p):
    sky=p.gradient('polar',[NIGHT,(.2,PINE),(.4,MIST),(.52,MINT),(.72,WHITE)])
    p.rect(0,0,1000,1000,sky)
    rng=random.Random(8276)
    for i in range(430):
        x,y=rng.randrange(1000),rng.randrange(700)
        r=1+rng.random()**3*2.8
        p.circle(x,y,r,WHITE,opacity=rng.uniform(.18,.87))
    for x,y,r in [(825,44,7),(889,272,11),(225,304,12),(433,230,8),(605,63,13),(105,138,13),(723,157,5),(42,279,5)]:
        p.glow(x,y,r*3.5,AURORA,.73)
        p.star(x,y,r,WHITE,r*1.45,.13,0)
    for i in range(46):
        m=i/46
        p.path(f'M-31 {245+m*106}Q{439-68*m} {-382+157*m} {772+53*m} {374+56*m}C671 {118-90*m} 312 {-126+10*m} -31 {212+77*m}Z',AURORA,opacity=.019)
    curtain=p.gradient('light',[(0,GREEN,0),(.66,MINT,.11),(.97,'#dfff83',.75),(1,AURORA,.75)],(.66,.03,.43,1))
    p.path('M-144 57Q275 -173 737 -201L395 219C305 245 196 112 -42 330Z',curtain)
    p.path('M539 238Q551 183 614 7L900 -19L794 213L830 205L889 55L1114 -32L1053 317C929 212 724 413 539 238Z',curtain)
    for x in range(-100,1100,2):
        f=x/1000
        y=175+73*math.sin(f*8.72+2.66)+47*math.sin(f*4.4+.85)
        l=rng.uniform(.3,1)*210
        p.path(f'M{x} {y}l{l*.58} {-l}l{-l*.59+3} {l}Z',AURORA,opacity=.075)
    p.path('M-29 475C218 318 526 443 635 257Q574 379 305 414L352 430Q98 410 -29 475Z',MINT)
    p.path('M-29 449Q119 368 396 385Q156 390 -29 449 M319 372Q535 363 579 313Q541 366 319 372Z',AURORA)
    p.path('M587 364Q718 26 1013 43L1013 48Q730 37 587 364Z M657 238Q855 93 998 138Q851 98 657 238Z',MINT)
    p.glow(547,353,329,AURORA,.88)
    p.circle(534,327,159,WHITE)
    p.circle(534,327,172,'none',WHITE,1.7)
    p.circle(534,327,187,'none',MINT,1.4)
    p.circle(534,327,224,'none',MINT,1.2,stroke_dasharray='1.3 12')
    for i in [18,35,100]:
        p.path(f'M{500-i} {290+i*.7}L{1327-i*6} {-702+i}L{507-i} {298+i*.7}Z',WHITE,opacity=.31)
    p.path('M201 244L398 81L291 175Z M679 119L816 8L713 99Z M888 159L928 117L902 149Z',WHITE)

def alpine(p):
    p.path('M-32 382L15 440L32 430L52 455L71 436L157 446L193 417L233 466L342 428L392 458L578 401L683 322L731 352L799 295L867 369L922 317L980 338L1031 299V676H-28Z',MIST)
    p.path('M704 413L760 367L788 314L828 377L801 348L811 379L787 358L737 416L674 428Z M904 351L923 318L980 336L971 346L931 336L922 354L919 348Z',MINT)
    p.path('M-9 418L115 493L192 462L298 484L515 255L562 275L685 389L732 385L863 463L1068 344L1014 703L-4 682Z',GREEN)
    p.path('M58 530L247 498L284 463L302 469L335 423L374 396L378 379L434 347L457 304L501 273L518 243L536 277L545 303L557 288L582 330L604 355L627 341L721 460L998 571L992 647L-10 623Z',PINE)
    p.path('M125 546L275 473L292 474L365 399L388 383L420 328L447 326L508 254L519 244L519 300L498 311L507 324L450 398L471 385L411 452L433 449L385 502L369 492L286 552Z',MIST)
    p.path('M247 516L318 468L378 397L406 379L420 352L450 326L440 348L483 302L505 264L482 317L490 320L473 334L468 362L439 373L413 416L381 459L361 465L366 445L302 505Z',MINT)
    p.path('M369 402L422 328L441 320L482 274L503 268L519 243L539 277L567 289L636 361L586 335L575 334L565 318L543 299L548 316L523 295L534 325L518 313L517 344L501 319L475 356L490 312L471 328L490 294L442 339L454 319L432 354L415 369L419 349Z',WHITE)
    p.path('M546 313L575 347L645 400L606 363L675 403L629 348L670 413L698 429L742 472L621 400L613 408L551 340Z M532 323L592 410L563 389L622 455L580 424L560 427L539 379L544 392L521 362Z',MIST)
    p.path('M486 404L505 352L479 372L485 356L445 402L487 370L464 409L499 387L472 422L421 469L465 444L497 415L490 407Z',MINT)
    p.path('M547 373L532 333L567 391L549 372L612 449L570 427Z M646 410L647 392L679 423Z',AURORA)
    p.path('M716 431L866 309L926 401L957 357L1037 442V612L778 542L654 504Z',FIR)
    p.path('M698 443L807 352L830 353L865 302L883 398L899 394L925 444L905 421L880 452L873 397L857 425L803 460L794 442L752 475Z',GREEN)
    p.path('M735 426L826 354L872 307L844 385L826 388L810 381L768 433Z',MINT)
    p.path('M2 467Q286 573 598 457Q864 420 1008 576V793H-10Z',MIST)
    p.path('M319 493L606 437L776 431L682 455L791 459L706 476L455 491L475 473Z M443 526L778 458L746 494L605 494L553 513Z',MINT)
    p.path('M344 460L572 425L693 423L447 449L527 447Z M669 465L755 455L689 471Z M677 482L921 478L864 490Z',WHITE)

def pine(p,x,y,s,color,rng):
    tree=[(x,y-s)]
    k=rng.uniform(.11,.22)*s
    for direction in [1,-1]:
        for j in (range(1,9) if direction>0 else range(8,0,-1)):
            dx=k*j/8*rng.uniform(.69,1.23)*direction
            dy=y-s+s*j/8
            points=[(x+dx*.4,dy-s*.15),(x+dx,dy+rng.random()*s*.11)]
            tree+=points[::direction]
    p.poly(tree,color)

def valley(p):
    rng=random.Random(726)
    p.path('M0 516 Q389 489 1003 525V930H0Z',MINT)
    p.path('M-26 569L493 546L973 554L1009 632L635 595L825 580L628 579L137 601Z',AURORA)
    for x,y,l in [(136,546,79),(460,589,63),(594,610,72),(606,631,116),(309,622,170),(567,670,220)]:
        p.path(f'M{x} {y}l{l} -8l{-l*.53} 9l{l*.4} 3Z',WHITE)
    p.path('M-10 481Q287 411 611 533L496 538L534 556L324 551L439 574L-37 591Z',GREEN)
    p.path('M500 598L665 570L614 563L742 516L934 499L1004 438L1015 716L851 686L715 642L838 636L715 605L764 602Z',PINE)
    p.path('M405 622L509 603L692 608L618 629L729 631L649 646L612 654L686 667L834 702L427 696L294 683L245 619L371 587Z',MINT)
    p.path('M170 598L330 568L539 625L460 631L488 654L403 646L542 672L595 678L251 692L140 663Z',GREEN)
    for i in range(91):
        x=rng.randrange(617,1015)
        y=561-(x-617)*.19-12*math.sin(x*.021)
        pine(p,x,y+23,rng.uniform(15,58),PINE,rng)
    for i in range(330):
        x=rng.uniform(274,991)
        y=rng.uniform(539,679)
        p.rect(x,y,rng.uniform(4,93),rng.uniform(.8,2.5),rng.choice([PINE,AURORA,MINT]),opacity=rng.uniform(.13,.44))
    for side in ('right','left'):
        def topo(x):
            if side=='right':return 737-124*(x-610)/390+16*math.sin(x/62)
            return 501+182*(x/414)+13*math.cos(x/45)
        path=range(610,1041,8) if side=='right' else range(-70,588,8)
        col=FIR if side=='right' else PINE
        p.poly([(x,topo(x)) for x in path]+[(path[-1],915),(path[0],915)],col)
        for x in path:pine(p,x,topo(x)+15,rng.uniform(27,103),col,rng)
    for i in range(69):
        x=rng.choice([rng.randrange(-20,265),rng.randrange(761,1020)])
        y=rng.randint(693,824)
        pine(p,x,y,rng.uniform(68,166),NIGHT,rng)
    for i in range(14):
        x=rng.randrange(895,1021)
        y=791-(x-895)*.27
        pine(p,x,y,rng.uniform(157,325),NIGHT,rng)
    p.path('M-25 775L129 661L314 679L402 716L534 707L585 754L608 781L721 727L897 687L1003 623L1025 771V1034H-36Z',NIGHT)
    p.path('M-24 811L126 651L303 682L391 710L540 718L567 753L445 743L406 760L248 714L190 736L169 711L99 741Z',GREEN)
    p.path('M85 719L276 701L460 756L367 741L303 719L216 716L218 727L128 732Z M781 727L967 663L878 701L869 708Z',MINT)
    p.path('M366 697L523 699L551 722L449 717L402 729Z M92 727L134 705L189 696L227 705L136 714Z',AURORA)

def observatory(p):
    # Tracking dish on the last ridge. The tower rotates away from the peak.
    with p.g('translate(214 535) rotate(25)'):
        p.path('M-133 -75L131 -75Q125 7 0 15Q-125 6 -133 -75Z',FIR,NIGHT,8)
        p.ellipse(0,-78,133,38,MINT,NIGHT,7)
        p.ellipse(0,-75,121,28,PINE)
        p.path('M-133 -74Q-103 -33 -35 -40Q-65 -28 -83 -29L-73 -12L-100 -30L-120 -44Z',GREEN)
        p.path('M-32 6L-77 -44M-8 5L-27 -34M11 5L35 -39M40 1L79 -42',stroke=NIGHT,sw=4)
        p.path('M-99 -59L-65 -120L-7 -169L78 -104L95 -58M-66 -120L-9 -55M-7 -149L-9 -59M-4 -161L72 -54',stroke=NIGHT,sw=5)
        p.rect(-20,-181,27,26,NIGHT,3)
        p.rect(-17,-178,18,8,PEACH)
        p.line(-7,-193,-7,-181,NIGHT,4)
        p.glow(-7,-194,34,FIRE,.88)
        p.circle(-7,-194,6,PEACH)
        p.star(-7,-194,10,WHITE,26,.12)
        for i in range(3):
            d=35+i*27
            p.path(f'M{-10-d*.8} {-196-d*.61}Q-8 {-199-d*1.38} {-8+d*.8} {-196-d*.64}',stroke=WHITE,sw=4.4-i*.53)
    p.path('M128 677L203 515L231 521L273 668H244L210 563L149 672Z',NIGHT)
    p.path('M191 566H242L154 659L249 593H187L211 624L180 643M161 635L243 571M191 564L262 658',stroke=NIGHT,sw=6)
    p.path('M178 529H250V553H178Z M165 541H261V551H165Z M154 601H261V613H154Z',NIGHT)
    p.rect(176,544,52,5,PEACH)
    p.rect(192,604,65,5,FIRE)
    p.path('M75 633L146 595L187 636L187 687H76Z',FIR,NIGHT,7)
    p.path('M49 633L144 581L200 637H176L139 605L79 634Z',FIRE,NIGHT,6)
    p.glow(116,660,82,PEACH,.73)
    p.rect(95,645,43,27,PEACH)
    p.rect(112,645,5,28,NIGHT)
    p.line(95,661,139,661,NIGHT,4)
    p.rect(154,651,14,32,NIGHT)
    p.line(90,629,90,540,NIGHT,4)
    p.rect(85,551,33,12,FIRE)
    for x in [60,90,228,261,283]:p.rect(x,654,3,38,NIGHT)
    p.path('M56 661Q180 679 301 668',stroke=NIGHT,sw=3)

def camper(p):
    with p.g('translate(529 681) rotate(-4)'):
        p.path('M-14 36L-12 3L-11 -38L19 -47L16 -8L19 40L23 49L13 49L3 -2L-3 41Z',NIGHT)
        p.path('M-27 -51L-12 -75L-20 -83L-31 -106L-22 -118Q10 -133 22 -113L23 -102L33 -92L28 -81L34 -49L24 -8L15 -7L9 -21L-25 -26Z',FIRE,NIGHT,5)
        p.circle(-9,-91,17,NIGHT)
        p.path('M-28 -104L-32 -92L-18 -101L18 -111L23 -102L17 -119L-13 -124Z',PEACH)
        p.path('M-8 -70L4 -67L14 -28L4 -55L-13 -61Z M9 -100L16 -91L12 -83L9 -81L3 -72L27 -77L23 -102Z',PEACH)
        p.rect(-28,-76,43,55,NIGHT,12)
        p.rect(-26,-69,36,32,FIR,6)
        p.rect(-24,-64,32,6,MINT,2)
        p.circle(6,-38,3.4,WHITE)
        p.rect(-29,-50,12,27,GREEN,5)
        p.path('M-36 42L-29 -32 M48 49L28 -23',stroke=NIGHT,sw=4)

def sketch(p):
    polar(p)
    alpine(p)
    valley(p)
    observatory(p)
    camper(p)

def lettering(p):
    p.text(51,914,'SIGNAL PATH',112,WHITE,w=600,width=897,spacing=0)
    p.line(60,938,941,938,MIST,2)
    p.text(60,973,'BEAT THE ASK',21,AURORA,w=450,spacing=4)
    p.text(933,973,'BTA   007',21,AURORA,w=450,spacing=4,anchor='end')
    p.line(354,965,742,965,PINE,2)
    for i in range(21):
        h=3+9*math.sin(i*3.1)*math.sin(i*1.15)
        p.line(401+i*14,965-h,401+i*14,965+h,MINT,3)

if __name__=='__main__':
    press(6,sketch,lettering,grain=7,bloom=.11,ink=.14,halftone=.11,fringe=.28,weather=.52)
