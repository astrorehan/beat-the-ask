"""Hot Lap · a little two-door crossing the salt flats."""
import math,random
from press import press
INK='#1d1321'
CRIMSON='#700f26'
MAROON='#40132b'
RED='#d41a28'
CHERRY='#fc3121'
TOMATO='#ff5024'
ORANGE='#ff781c'
GOLD='#ffaf1a'
YELLOW='#ffda4a'
PAPER='#fff5c2'
SILVER='#baa793'
BLUE='#54436a'

def heat(p):
    p.rect(0,0,1000,1000,p.gradient('sky',[ORANGE,(.22,GOLD),(.48,YELLOW),(.55,PAPER),GOLD]))
    p.circle(452,458,282,PAPER)
    for i in range(8):
        y=446+i*16
        p.rect(177,y,551,1.8+1.7*i,YELLOW)
    rng=random.Random(537)
    for i in range(23):
        x,y=rng.randint(-150,1100),rng.randrange(440)
        l=rng.randint(46,750)
        p.path(f'M{x} {y}l{l} {-l*.17}l{-l*.67} {l*.13}Z',PAPER,opacity=rng.uniform(.27,.77))
    p.path('M-50 333L130 333L146 325L198 420L274 428L295 390L326 396L333 456L626 426L700 375L760 365L811 213L965 220L970 316L1024 319V709H-51Z',ORANGE)
    p.path('M703 440L740 373L774 370L819 226L870 235L841 245L811 321L840 300L822 348L841 337L827 381L782 418Z M5 334L122 343L136 393L71 359Z',GOLD)
    p.path('M806 402L857 291L859 361L879 282L878 239L891 233L921 237L916 219L955 210L967 215L1002 311L1024 321L1022 542L663 506L771 421Z',CHERRY)
    p.path('M-57 437L74 338L82 250L101 238L123 289L143 287L154 375L189 398L210 407L233 438L248 413L279 417L291 449L329 491L367 511L609 498L734 470L825 449L1022 374V690H-40Z',TOMATO)
    p.path('M40 431L141 354L194 422L203 416L305 487L200 461L79 486L170 459L21 486Z M810 448L944 369L939 333L998 348V460L873 486Z',RED)
    p.path('M-34 273L54 247L97 351L51 325L198 476L95 429L155 484L-33 482Z',CRIMSON)
    p.path('M-54 414L255 510L371 498L454 515L785 475L923 401L983 394L1011 348L1021 1029H-14Z',MAROON)
    for i in range(37):
        r=rng.randrange(3,13)
        x=rng.randrange(1000)
        y=523+abs(x-479)*.03
        p.line(x,y,x,y-r*3,INK,r*.65)
        p.path(f'M{x} {y-r}l{-r} {-r*.75}v{-r*.86}',stroke=INK,sw=r*.5)
    p.path('M-23 518Q316 506 651 535Q791 550 886 492L1054 454V1034H-34Z',INK)
    p.path('M378 548L1000 502L1016 673L-12 882V604L357 561Z',RED)
    p.path('M-426 619Q-54 524 490 550L1000 503L853 571L-45 730Z',ORANGE)
    p.path('M-51 638Q114 573 555 552L294 580L-62 669Z M-19 740L716 580L522 637L-23 783Z',PAPER)
    p.path('M-253 1071L773 642L1034 601L622 788L91 1012Z M252 1033L1038 651L1027 754L658 857Z',CRIMSON)
    p.path('M144 1024L1034 659L770 788L308 1021Z M-40 922L732 661L539 756L-36 962Z',CHERRY)
    p.path('M-76 1056L476 802L662 739L217 1036Z M465 1024L942 779L744 913Z',GOLD)
    p.path('M-17 1036L593 767L205 960L162 975L139 984Z M599 937L958 777L869 827L527 989Z',PAPER)
    for i in range(25):
        x=rng.randint(-570,590)
        y=rng.randint(840,1220)
        f=rng.uniform(.1,1.12)
        p.path(f'M{x} {y}L{x+(996-x)*f} {y+(650-y)*f}L{x} {y+rng.randint(2,9)}Z',rng.choice([PAPER,RED,GOLD]),opacity=.57)

def dust(p):
    rng=random.Random(62)
    p.path('M521 722L1009 389L1020 711L612 766Z',TOMATO)
    for i in range(2):
        x0,y0=863,557+75*i
        for j in range(138):
            t=rng.random()
            x=x0+240*t
            y=y0-t**.8*137+rng.uniform(-74,64)
            r=(t+.3)*rng.uniform(3,64)
            p.circle(x,y,r,rng.choice([RED,CHERRY,ORANGE] if i==0 else [ORANGE,GOLD,YELLOW]))
    p.path('M683 674L1075 457L857 612L1043 543L907 643L1050 623L731 725Z',GOLD)
    for i in range(42):
        x=rng.randrange(765,1020)
        y=rng.randrange(481,765)
        l=rng.randrange(30,168)
        p.path(f'M{x} {y}l{l} {-l*.63}l{-l*.89} {l*.59}Z',rng.choice([PAPER,RED,YELLOW]))

def wheel(p,x,y,r,ratio,angle,steer=0):
    with p.g(f'translate({x} {y}) rotate({angle}) scale({ratio*r/100} {r/100})'):
        p.ellipse(-31,0,114,110,INK)
        p.circle(0,0,103,INK)
        p.circle(0,0,95,MAROON)
        p.circle(0,0,90,INK)
        p.circle(0,0,78,'none',RED,6)
        p.circle(1,0,72,'none',PAPER,7)
        p.circle(0,0,66,INK,BLUE,6)
        p.circle(4,1,63,'none',CRIMSON,4)
        p.circle(0,0,48,'none',MAROON,3)
        for i in range(7):
            with p.g(f'rotate({i*360/7+steer})'):
                p.path('M-10 -8L-19 -64L-2 -71L5 -24L11 -9Z',SILVER)
                p.path('M-20 -58L-12 -65L-5 -23L-9 -21Z',PAPER)
                p.path('M-13 -63Q8 -82 25 -63L-5 -59Z',PAPER)
        p.circle(0,0,27,SILVER,INK,3)
        p.circle(0,0,13,INK)
        p.circle(0,0,7,RED)
        for i in range(5):
            t=i*math.tau/5
            p.circle(math.cos(t)*20,math.sin(t)*20,3.8,INK)
        p.path('M-103 -4Q-96 -77 -56 -91M48 85Q89 57 93 30',stroke=BLUE,sw=5)
        p.path('M8 -91Q44 -91 61 -70 M73 -60L84 -42',stroke=GOLD,sw=3)
        for i in range(5):
            p.line(-71+5*i,89+2*i,-36+6*i,102,BLUE,2)

def chassis(p):
    p.path('M35 707L967 593L943 665L537 780L8 822Z',INK)
    p.path('M186 597L646 502L849 483L889 575L960 607L805 693L388 781L80 798Z',INK)
    wheel(p,138,679,107,.67,-6,11)
    wheel(p,846,595,90,.64,-4,-9)
    wheel(p,550,678,119,.63,-10)
    # Rear wing.
    p.path('M759 438L775 388L799 385L800 446M856 458L888 370L911 362L902 440Z',INK)
    p.path('M711 401L700 363L941 340L944 377Z',CHERRY,INK,7)
    p.path('M712 401L712 385L943 346L938 378Z',MAROON)
    p.path('M687 359L700 355L924 328L943 332L938 351L702 370Z',RED,INK,5)
    p.path('M705 359L888 342L709 366L696 375Z',GOLD)
    p.path('M913 329L941 327L966 350L967 404L919 398Z',RED,INK,7)
    p.path('M922 338L940 337L955 350L936 348L925 374Z',ORANGE)
    # Cabin, windshield and the fender line.
    paint=p.gradient('candy',[TOMATO,CHERRY,(.45,RED),(.64,'#ab101e'),CRIMSON],(.23,.1,.56,.96))
    shell='M59 647L84 564L315 457L417 345Q447 308 507 304L649 297Q692 292 729 324L824 424L917 431L940 483L933 527L946 539L924 621L907 626Q908 483 836 488Q782 498 765 655L638 699Q640 562 566 551Q490 541 466 715L470 753L57 785L30 724L49 684Z'
    p.path(shell,paint,INK,9)
    p.path('M295 485L418 344Q454 309 516 306L654 300L709 320L531 357L375 441L690 433L904 449L464 555L235 548Z',TOMATO)
    p.path('M310 464L419 344L464 317L636 305L682 314L621 443L532 474L464 496Z',RED)
    p.path('M319 453L425 348L476 329L628 318L651 335L590 436Z',INK,INK,6)
    p.path('M343 445L431 351L469 336L639 325L576 428Z',MAROON)
    p.path('M389 401L431 351L469 336L584 334L543 345L580 347L435 377L410 393L527 372L458 392L534 380L421 425L420 399Z',BLUE)
    p.path('M362 435L481 395L533 407L600 379L578 425Z',INK)
    p.path('M414 377L454 347L591 331L556 339L599 336L446 370L531 347Z',SILVER)
    p.path('M402 377L454 346L542 331L437 342Z',PAPER)
    p.path('M604 436L655 323L692 319L739 351L809 425L641 455Z',INK)
    p.path('M625 428L659 337L678 331L752 428L640 438Z',MAROON)
    p.path('M655 371L663 343L683 332L734 405L696 398L683 377L696 369Z',BLUE)
    p.path('M715 352L795 421L765 425Z',BLUE)
    p.path('M731 370L785 413L770 404Z',SILVER)
    p.path('M615 403L644 344L622 409L660 434L624 441Z',GOLD)
    p.path('M775 364L805 389L833 422L811 415Z M821 401L876 427L831 419Z',RED)
    p.path('M441 319Q475 301 604 299L650 293L683 302L617 301L526 313L506 311L449 326Z',PAPER)
    # Door, side intake, flared arch and race livery.
    p.path('M611 462L913 436L929 467L885 466L849 488Q789 461 776 588L754 643L637 683L590 542Z',RED)
    p.path('M607 501L827 462L767 490L762 561L635 642Z',CHERRY)
    p.path('M616 467L907 433L890 449L715 465L608 493Z',ORANGE)
    p.path('M684 461L790 448L777 462L742 462Z M787 467L819 454L794 473L779 552L759 570L761 534Z',INK)
    p.path('M793 500Q821 456 894 466L920 484L935 510L921 572Q901 503 882 501L867 481L847 472L804 508L781 577L774 559Z',CRIMSON)
    p.path('M899 480L925 478L941 490L934 508L912 511Z',INK)
    p.path('M890 458L929 469L916 472L892 466L857 459L800 475Z',PAPER)
    p.path('M552 523L774 476L771 497L594 536L590 551Z',PAPER)
    p.path('M628 559L782 518L770 532L632 575Z',GOLD)
    p.path('M602 488L629 564L633 645L779 610L647 667L608 669L577 516Z',CRIMSON)
    p.path('M632 660L777 614L779 633L643 678Z',INK)
    p.path('M628 682L775 635L771 652L642 695Z M621 606L627 633L775 582L765 591Z',PAPER)
    p.path('M721 586L764 563L757 577L696 603Z M759 457L777 453L776 474L741 473Z',MAROON)
    with p.g('translate(686 552) rotate(-12) skewX(-13)'):
        p.rect(-55,-52,110,105,PAPER,10)
        p.rect(-50,-49,100,12,INK)
        p.text(0,24,'05',60,INK,w=900,width=98,anchor='middle',slant=8)
        p.rect(-44,31,89,6,CHERRY)
    p.path('M645 690C629 644 648 530 564 532C490 528 443 638 464 739L485 727Q469 575 552 567Q610 567 623 664L627 690Z',INK)
    p.path('M455 656L453 604Q482 506 577 515L627 549L635 570L608 559Q566 514 518 545Q466 597 455 656Z',TOMATO)
    p.path('M466 601Q476 512 566 514L595 527Q517 498 466 601Z',PAPER)
    # Wing mirror.
    p.path('M584 447L611 446L625 418L670 402L684 412L664 445L634 451L611 461L584 458Z',INK,INK,5)
    p.path('M623 428L659 409L679 413L666 434L640 443L621 441Z',CHERRY)
    p.path('M622 432L627 422L662 409L681 413L664 415L651 424Z',PAPER)
    p.path('M720 476L742 474L741 485L718 488Z',INK)
    p.path('M284 498L318 448L304 433L267 433L265 451L290 470Z',INK)
    p.path('M272 449L271 435L308 433L296 456Z',CHERRY)

def bonnet(p):
    paint=p.gradient('bonnet',[GOLD,TOMATO,CHERRY,RED],(.2,-.3,.61,.96))
    p.path('M66 626L90 552L293 457L589 435L565 488L449 603L415 662L74 674Z',paint)
    p.path('M404 465L585 441L540 475L562 474L510 508L394 542L461 501L429 507L481 473Z M64 618L78 563L183 509L128 550L103 580Z',ORANGE)
    p.path('M83 556L299 455L392 447L289 465L129 543Z M309 455L561 439L516 463L530 450L421 453Z',PAPER)
    p.path('M418 448L224 621L286 620L475 443Z M474 444L291 620L309 615L491 446Z',PAPER)
    p.path('M359 450L193 593L196 607L385 450Z',RED)
    p.path('M194 511L357 493L333 514L180 536Z',INK)
    p.path('M310 469L482 464L461 477L279 487Z',CRIMSON)
    for i in range(4):p.line(293-i*10,503+2*i,339-i*12,499+3*i,BLUE,2)
    # Front apron.
    p.path('M51 638L457 595L475 616L460 697L477 739L484 770L55 806L26 787L31 705L41 689Z',RED,INK,7)
    p.path('M45 680L460 631L455 664L37 702Z',MAROON)
    p.path('M39 696L457 653L462 681L38 719Z',CHERRY)
    p.path('M18 782L479 729L487 765L468 797L35 835L9 824Z',INK,INK,7)
    p.path('M32 784L474 740L470 762L17 805Z',CHERRY)
    p.path('M21 803L465 758L463 775L7 817Z',CRIMSON)
    p.path('M30 782L470 730L465 740L18 799Z',ORANGE)
    p.path('M32 792L436 750L376 761L37 797Z',PAPER)
    p.path('M70 703L418 667L408 733L59 767Z',INK,INK,8)
    p.path('M128 713L350 689L344 733L116 754Z',BLUE)
    for i in range(5):
        p.line(121,722+i*7,348,698+i*7,INK,4)
    p.path('M83 716L103 715L97 742L75 746Z M371 682L398 680L395 709L368 714Z',TOMATO)
    p.path('M178 652L324 637L300 657L155 672Z',INK)
    p.path('M229 657L257 653L247 666L226 667Z',PAPER)
    p.path('M44 693L111 682L120 691L42 701Z M386 651L456 641L451 651L391 659Z',YELLOW)
    # Pop-up lamps.
    for x,y,s,a in [(55,595,.92,-6),(327,561,1.07,-7)]:
        with p.g(f'translate({x} {y}) rotate({a}) scale({s})'):
            p.path('M16 13L34 -30L72 -36H172L172 38L129 84H-11Z',INK,INK,6)
            p.path('M21 0L63 -39L195 -39L139 3Z',CHERRY,INK,5)
            p.path('M48 -22L65 -36L178 -36L148 -31L104 -31L97 -24Z',PAPER)
            p.path('M142 3L193 -36L177 47L129 85Z',MAROON,INK,4)
            p.path('M144 9L181 -21L176 17L156 24L164 14L145 20Z',RED)
            p.rect(15,10,105,57,PAPER,8,stroke=CRIMSON,stroke_width=7)
            p.rect(22,16,91,45,YELLOW,2)
            for i in range(8):
                p.line(26+i*11,23,23+i*11,51,PAPER,5)
            p.rect(26,27,80,16,PAPER,3)
            p.glow(70,38,119,GOLD,.91,80)
            p.ellipse(70,38,49,18,PAPER)
            p.star(67,38,122,'#fffddd',23,.12)
            p.star(69,38,32,'white',51,.1,18)
    p.path('M221 608L239 608L235 620L210 625Z',INK)
    p.path('M228 611L221 618L232 617Z',GOLD)

def sketch(p):
    heat(p)
    dust(p)
    with p.g('translate(29 36) rotate(-6 500 603) scale(.96)'):
        chassis(p)
        bonnet(p)

def lettering(p):
    with p.g('rotate(-5 478 186)'):
        p.text(38,249,'HOT',222,INK,w=900,width=430,spacing=0,slant=14)
        p.text(509,249,'LAP',222,INK,w=900,width=416,spacing=0,slant=14)
        p.text(38,231,'HOT',222,RED,w=900,width=430,spacing=0,slant=14,stroke=INK,stroke_width=47,paint_order='stroke')
        p.text(509,231,'LAP',222,RED,w=900,width=416,spacing=0,slant=14,stroke=INK,stroke_width=47,paint_order='stroke')

        p.text(38,231,'HOT',222,RED,w=900,width=430,spacing=0,slant=14)
        p.text(509,231,'LAP',222,RED,w=900,width=416,spacing=0,slant=14)
    with p.g('translate(737 929) skewX(-17)'):
        p.rect(0,0,218,41,INK)
        for r in range(3):
            for i in range(6):
                if (r+i)%2==0:p.rect(13.5*i,13.5*r,13.6,13.6,PAPER)
        p.text(94,30,'BTA 005',22,PAPER,w=900,spacing=-.35,width=106)
    p.star(905,234,27,PAPER,40,.13,12)

if __name__=='__main__':
    press(4,sketch,lettering,grain=7,ink=.16,fringe=.53,halftone=.18,bloom=.16,weather=.38)
