"""Shared drawing tools for the panoramic record artwork."""
from math import sin, pi, exp
import io
import cairosvg
from PIL import Image
import numpy as np
from press import Paper

W, H = 2000, 1000
# Keep the busiest objects away from lyric, price and timing overlays.
WARM = '#ffefd2'


def sky(p, name, stops):
    p.rect(0, 0, W, H, p.gradient(name, stops))


def stars(p, rng, n, colors, bottom=530, *, flash=12, r=1.65):
    for _ in range(n):
        x = rng.uniform(-5, W+5)
        y = rng.uniform(0, bottom)
        size = .28 + r * rng.random() ** 3
        shade = rng.choice(colors)
        if size > r * .98:
            p.glow(x, y, size*6, shade, .42)
        p.circle(x, y, size, shade, opacity=rng.uniform(.24, .84))
    for _ in range(flash):
        x, y = rng.randint(0, W), rng.randint(30, bottom)
        size = rng.uniform(2.8, 7)
        c = rng.choice(colors)
        p.glow(x, y, size*3.4, c, .33)
        p.star(x, y, size, c, size*1.3)


def meteor(p, x, y, width, phi, color, op=.9, thickness=1.4):
    with p.g(f'translate({x} {y}) rotate({phi})', op):
        p.poly([(0, -thickness), (0, thickness), (width, 0)], color)
        p.glow(0, 0, thickness*11, color, .52)
        p.star(0, 0, thickness*4, WARM, thickness*1.9)


def cloud(p, x, y, width, height, shade, highlight, rng, tilt=0, op=1):
    """Ragged masses, thin sunlit rims and stretched parallel contrails."""
    with p.g(f'translate({x} {y}) skewY({tilt})', opacity=op):
        ridge = [(0, 0)]
        for i in range(1, 27):
            phase = i/27
            level = -.12 - .27 * sin(pi * phase * 2.3)**2
            level -= .65*exp(-((phase-.71)/.14)**2)
            h = height*level*rng.uniform(.52, 1.2) * sin(pi*phase)**.62
            last = ridge[-1]
            at = phase*width
            k = (at-last[0])*rng.uniform(.32, .77)
            ridge.extend([(at-k, last[1]*.95), (at-.48*k, .4*last[1]+.6*h), (at,h)])
        p.poly([*ridge, (width,0), (width*.82, height*.06), (width*.66, height*.04),
                (width*.54, height*.16), (width*.43, height*.08)], shade)
        for i in range(6):
            px, py = rng.uniform(.15, .83)*width, height*rng.uniform(-.11, .23)
            s = rng.uniform(.04, .24)*width
            p.poly([(px-s, py+.063*height), (px+.35*s,py-.05*height), (px+s,py)], highlight,
                   opacity=rng.uniform(.27, .92))
        for i in range(5):
            px, py = rng.uniform(.15, .92)*width, height*rng.uniform(.18, .85)
            s = rng.uniform(.022, .14)*width
            p.poly([(px-s, py), (px+s,py-.033*height), (px+.08*s,py+.029*height)], shade,
                   opacity=rng.uniform(.35, .97))


def skyline(p, rng, y, depth, w, shades, rim, glass, direction=1, lightness=.72):
    """Create a receding set of window patterns, rooftop plant and antennae."""
    x = -50
    while x<W:
        width = rng.uniform(.6,1.65)*w
        edge = abs(x-1070)/1020
        height = depth*rng.uniform(.29,1.08)*(.46+.70*edge)
        top = y-height
        color = rng.choice(shades)
        side = x if x>1070 else x+width-3
        # Edges of towers vary in silhouette and warm/cool contrast.
        p.rect(x,top,width,height,color)
        step = rng.choice([0,0,.06,.14])*height
        if step:
            p.rect(x+width*.09,top-step,width*.82,step+1,color)
        p.rect(side,top-step,3,height*.94,rim,opacity=.40)
        p.rect(x+width*.18,top-height*.055,width*.46,height*.06,color)
        if rng.random()<.66:
            z = x+width*rng.uniform(.22,.83)
            roof = top-rng.uniform(.16,.4)*height
            p.line(z,roof,z,top+1,color,1.8)
            if rng.random()<.7:
                p.circle(z,roof,1.6,rim)
                p.glow(z,roof,7,rim,.52)
        if rng.random()<.52:
            p.line(x,top+1,x+width,top+1,rim,rng.uniform(.6,1.64),opacity=lightness)
        pitch = max(5.4, w*.187)
        glass_w = pitch*.54
        end = int((width-3)/pitch)
        stripes = rng.random()<.27
        for i in range(1, int(height/pitch)):
            if rng.random()>.64: continue
            row = top+pitch*i
            if stripes or rng.random()<.19:
                p.rect(x+width*.11,row,width*.72,pitch*.255,rng.choice(glass),
                       opacity=rng.uniform(.14,.8)*lightness)
                continue
            for k in range(end):
                if rng.random()<.43: continue
                p.rect(x+2+k*pitch,row,glass_w,pitch*.42,rng.choice(glass),
                       opacity=rng.uniform(.27,.99)*lightness)
        x += width+rng.uniform(-.14,.23)*w*direction


def radio(p,x,y,scale,metal='#3e1c38',edge='#ff7551'):
    with p.g(f'translate({x} {y}) scale({scale})'):
        p.poly([(-1.2,-344),(1.2,-344),(5,-228),(27,-66),(66,0),(44,0),(0,-103),
                (-44,0),(-66,0),(-27,-66),(-5,-228)],metal)
        p.path('M-4 -201 L-21 -82 L-64 0 M-2 -85 L-26 -32 M4 -205 L25 -88 L63 -3',
               stroke=edge,sw=2.3)
        for i in range(13):
            yy=-216+i*12
            a=abs(yy+216)*.123+4
            b=a+1.5
            p.line(-a,yy,b,yy+12,edge,1.5)
            p.line(a,yy,-b,yy+12,edge,1.5)
            p.line(-a,yy,a,yy,metal,2)
        for yy in range(-341,-247,13):
            p.rect(-2.7,yy,5.4,5,edge)
        for yy,a,b in [(-275,6,5),(-262,6,5),(-234,12,12),(-152,20,17),(-64,32,10)]:
            p.rect(-a,yy,2*a,b,metal)
            p.rect(-a-3,yy,2*a+6,2,metal)
            p.rect(-a,yy+b*.27,2*a-1,b*.36,edge)
            for i in range(6):
                p.line(-a+i*a/3,yy,-a+i*a/3,yy+b,metal,1)
        for yy,sz in [(-344,1.7),(-235,1.2),(-152,1.4),(-60,1.6)]:
            p.glow(0,yy,sz*18,'#ff563c',.64)
            p.circle(0,yy,sz,'#fff8bd')
        p.star(0,-343,5,'#ffdbb7',10)




def noise(rng, x, y, scale, octaves=6, falloff=.53):
    """Smooth, repeatable noise in an arbitrary two-dimensional coordinate space."""
    lattice = rng.standard_normal((1024, 1024), dtype=np.float32)
    out = np.zeros(np.broadcast_shapes(x.shape,y.shape), dtype=np.float32)
    for i in range(octaves):
        a = x * (2**i/scale) + i*17
        b = y * (2**i/scale) + i*61
        u = np.floor(a).astype('i')
        v = np.floor(b).astype('i')
        dx, dy = a-u.astype('f'), b-v.astype('f')
        fx, fy = dx*dx*(3-2*dx), dy*dy*(3-2*dy)
        u1, v1 = (u+1)%1024, (v+1)%1024
        u %= 1024
        v %= 1024
        hi = lattice[v,u] * (1-fx) + lattice[v,u1] * fx
        lo = lattice[v1,u] * (1-fx) + lattice[v1,u1] * fx
        out += (hi * (1-fy) + lo*fy) * falloff**i
    return out


def composite(base, p):
    """Composite hand drawn detail over a procedural sky."""
    if isinstance(base, np.ndarray):
        base = Image.fromarray(np.clip(base,0,255).astype('uint8'))
    raw=cairosvg.svg2png(bytestring=p.svg().encode(),output_width=base.width,output_height=base.height)
    layer=Image.open(io.BytesIO(raw)).convert('RGBA')
    return Image.alpha_composite(base.convert('RGBA'), layer).convert('RGB')


def colored_rgb(a, color):
    return np.expand_dims(a,-1)*np.asarray(color, dtype=np.float32)


def fade(a):
    return np.clip(a,0,1)


def plate_space(width=2304):
    xp = np.linspace(0,W,width,dtype=np.float32)
    yp = np.linspace(0,H,width//2,dtype=np.float32)
    return np.meshgrid(xp,yp,sparse=True)

