"""Artwork toolkit for the record sleeves. All drawings use an original 1000pt grid."""
from __future__ import annotations
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
import io, math, random, sys
from html import escape
from PIL import Image, ImageFilter
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
import cairosvg
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
WORK=ROOT/'.local/beat-the-ask/art'
OUT=ROOT/'web/art'
FONTS=ROOT/'web/fonts'
for directory in (OUT,WORK): directory.mkdir(parents=True,exist_ok=True)
NAMES=['Afterglow','Low Orbit','High Tide','Stereo Bloom','Hot Lap','Velour','Signal Path','Red Shift']

def n(v):
    if isinstance(v,(int,float)):
        return ('%.3f'%v).rstrip('0').rstrip('.') or '0'
    return str(v)

def attributes(**values):
    return ' '.join(f'{k.replace("_","-")}="{escape(n(v), quote=True)}"' for k,v in values.items() if v is not None)

def ref(name):
    return f'url(#{name})'

def coords(points):
    return ' '.join(f'{n(x)},{n(y)}' for x,y in points)

@lru_cache(None)
def face(font,weight):
    f=TTFont(FONTS/(font+'.woff2'))
    glyphs=f.getGlyphSet(location={'wght':weight})
    return f.getBestCmap(),glyphs,f['head'].unitsPerEm

@lru_cache(None)
def letter(char,font,weight):
    cmap,glyphs,em=face(font,weight)
    glyph=glyphs[cmap.get(ord(char),'space')]
    pen=SVGPathPen(glyphs)
    glyph.draw(pen)
    return pen.getCommands(),glyph.width/em

class Paper:
    def __init__(self,w=1000,h=1000):
        self.w,self.h=w,h
        self.draw=[]
        self.defs=[]

    def add(self,tag,**attrs):
        self.draw.append(f'<{tag} {attributes(**attrs)}/>')

    def path(self,d,fill='none',stroke=None,sw=None,**attrs):
        self.add('path',d=d,fill=fill,stroke=stroke,stroke_width=sw,**attrs)

    def line(self,x,y,X,Y,color,sw=1,**attrs):
        self.add('line',x1=x,y1=y,x2=X,y2=Y,stroke=color,stroke_width=sw,**attrs)

    def circle(self,x,y,r,fill,stroke=None,sw=1,**attrs):
        self.add('circle',cx=x,cy=y,r=r,fill=fill,stroke=stroke,stroke_width=sw,**attrs)

    def ellipse(self,x,y,rx,ry,fill,stroke=None,sw=1,angle=0,**attrs):
        if angle:
            attrs['transform']=f'rotate({angle} {x} {y})'
        self.add('ellipse',cx=x,cy=y,rx=rx,ry=ry,fill=fill,stroke=stroke,stroke_width=sw,**attrs)

    def rect(self,x,y,w,h,fill,r=None,**attrs):
        self.add('rect',x=x,y=y,width=w,height=h,rx=r,fill=fill,**attrs)

    def poly(self,points,fill,stroke=None,sw=1,**attrs):
        self.add('polygon',points=coords(points),fill=fill,stroke=stroke,stroke_width=sw,**attrs)

    def lines(self,points,color,sw=1,**attrs):
        self.add('polyline',points=coords(points),fill='none',stroke=color,stroke_width=sw,**attrs)

    @contextmanager
    def g(self,transform=None,opacity=None,**attrs):
        self.draw.append(f'<g {attributes(transform=transform,opacity=opacity,**attrs)}>')
        yield self
        self.draw.append('</g>')

    @contextmanager
    def clip(self,d):
        id=f'cut{len(self.defs)}'
        self.defs.append(f'<clipPath id="{id}"><path d="{d}"/></clipPath>')
        with self.g(clip_path=ref(id)):
            yield self

    def gradient(self,id,stops,axis=(0,0,0,1),radial=False,user=False):
        tag='radialGradient' if radial else 'linearGradient'
        keys=('cx','cy','r') if radial else ('x1','y1','x2','y2')
        coords=attributes(**dict(zip(keys,axis)),gradientUnits='userSpaceOnUse' if user else None)
        el=[f'<{tag} id="{id}" {coords}>']
        for i,color in enumerate(stops):
            offset,alpha=i/(len(stops)-1),1
            if isinstance(color,tuple):
                offset,color,*opacity=color
                if opacity:alpha=opacity[0]
            el.append(f'<stop offset="{n(offset)}" stop-color="{color}" stop-opacity="{n(alpha)}"/>')
        self.defs.append(''.join(el)+f'</{tag}>')
        return ref(id)

    def glow(self,x,y,rx,color,alpha=1,ry=None):
        name='blur'+str(len(self.defs))
        fill=self.gradient(name,[(0,color,alpha),(.3,color,alpha*.48),(.68,color,alpha*.12),(1,color,0)],(.5,.5,.5),True)
        self.ellipse(x,y,rx,ry or rx,fill)

    def star(self,x,y,r,fill,ry=None,inner=.16,angle=0,**attrs):
        if ry is None:ry=r
        with self.g(f'translate({x} {y}) rotate({angle})'):
            s,t=r*inner,ry*inner
            self.path(f'M0 {-ry} Q{s} {-t} {r} 0 Q{s} {t} 0 {ry} Q{-s} {t} {-r} 0 Q{-s} {-t} 0 {-ry}',fill,**attrs)

    def text(self,x,y,text,size,fill,font='unbounded',w=800,spacing=0,anchor='start',width=None,slant=0,**attrs):
        scale=size/face(font,w)[2]
        glyphs=[letter(c,font,w) for c in text]
        advance=sum(width*size+spacing for cmd,width in glyphs)-spacing
        stretch=width/advance if width else 1
        shift={'middle':-.5,'start':0,'end':-1}[anchor]*advance
        with self.g(f'translate({x} {y}) skewX({-slant}) scale({stretch} 1)',fill=fill,**attrs):
            for cmd,amount in glyphs:
                if cmd:self.add('path',d=cmd,transform=f'translate({n(shift)} 0) scale({scale} {-scale})')
                shift+=amount*size+spacing
        return advance*stretch

    def svg(self):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}"'
            + ' stroke-linejoin="round" stroke-linecap="round"><defs>'+''.join(self.defs)+'</defs>'+''.join(self.draw)+'</svg>')

    def raster(self,size,debug=None):
        body=self.svg().encode()
        if debug is not None:(WORK/(debug+'.svg')).write_bytes(body)
        data=cairosvg.svg2png(bytestring=body,output_width=size,output_height=round(size*self.h/self.w))
        return Image.open(io.BytesIO(data)).convert('RGB')

def screenprint(image,seed,grain=6,bloom=.0,ink=.0,halftone=0,fringe=0,weather=.0):
    """Apply restrained paper grain, soft ink and optical color misalignment."""
    if bloom:
        light=image.point(lambda p:max(0,p-150)*2)
        scatter=light.filter(ImageFilter.GaussianBlur(image.width*.009))
        img=np.asarray(image).astype(np.float32)
        img+=np.asarray(scatter)*(1-img/255)*bloom
    else:img=np.asarray(image).astype(np.float32)
    height,width=img.shape[:2]
    rng=np.random.default_rng(8212+seed)
    s=width/1200
    if fringe:
        for i,dx in [(0,1),(2,-1)]:
            c=img[:,:,i]
            c[:]=c*(1-fringe)+np.roll(c,round(dx*1.6*s),1)*fringe
    y,x=np.ogrid[0:height,0:width]
    if ink:
        edge=(np.square(x/width-.49)+np.square(y/height-.47)).astype(np.float32)
        img*=np.maximum(.62,1-ink*edge[:,:,None])
    if halftone:
        line_a=np.sin((x+0.46*y)*1.46/s)
        line_b=np.sin((y-0.46*x)*1.46/s)
        dots=np.maximum(line_a*line_b-.3,0).astype('f')
        img*=(1-dots[:,:,None]*halftone)
    def noise(size):
        noise=rng.standard_normal((max(2,height//size),max(2,width//size)),dtype=np.float32)
        return np.asarray(Image.fromarray(noise).resize((width,height),Image.Resampling.BICUBIC))
    fog=.19*noise(29)+.32*noise(5)+.48*noise(2)+.8*noise(1)
    img+=fog[:,:,None]*grain
    img+=rng.standard_normal(img.shape,dtype=np.float32)*grain*.28
    if weather:
        dust=np.maximum(0,noise(1)-2.67)
        img+=dust[:,:,None]*weather*88
    return Image.fromarray(np.clip(img,0,255).astype('uint8'))

def press(index,sketch,lettering=None,**effects):
    proof='--proof' in sys.argv
    size=1000 if proof else 1280
    image=Paper()
    sketch(image)
    def save(name,suffix=''):
        source=image.raster(1450 if proof else 2500,name)
        art=source.resize((size,size),Image.Resampling.LANCZOS)
        result=screenprint(art,index,**effects)
        result.save(WORK/(name+'.png'),compress_level=2)
        if not proof:
            dest=OUT/(name+'.webp')
            result.save(dest,quality=89,method=6)
            result.resize((420,420),Image.Resampling.LANCZOS).save(OUT/(name+'-sm.webp'),quality=87,method=6)
            print(dest.name,dest.stat().st_size,flush=True)
    if lettering:
        if not proof or '--both' in sys.argv:save(f'sleeve-{index}-plain','plain')
        lettering(image)
    save(f'sleeve-{index}')
