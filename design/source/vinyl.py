"""Grooves, bands and anisotropic highlights on black vinyl."""
from press import WORK,OUT
from PIL import Image
import numpy as np

def vinyl(size):
    axis=np.linspace(-1,1,size,dtype=np.float32)
    y,x=np.meshgrid(axis,axis,indexing='ij')
    rng=np.random.default_rng(330)
    r=np.hypot(x,y)
    t=np.arctan2(y,x)
    def band(rad,spread):
        return np.exp(-.5*((r-rad)/spread)**2)
    def light(angle,width):
        delta=np.sin(t-np.deg2rad(angle).astype(np.float32))
        return np.exp(-np.abs(delta/width)**1.69)
    # A record has a beveled edge, a run-in band, changing groove density
    # and a flat runout with a widely spaced spiral before the paper label.
    p=(r*178+.31*np.sin(r*23)+.045*np.sin(t*7+r*47)+.029*np.sin(t*21-r*68))
    glitter=rng.standard_normal((size,size),dtype=np.float32)
    v=np.sin(p*6.28318)+.15*glitter
    deep=np.maximum(0,v)**3
    streak=(.76*light(-54,.25)+.33*light(-46,.10)+.44*light(34,.144)+.19*light(15,.148)+.12*light(11,.048))
    streak+=.31*light(-65,.066)+.19*light(-34,.055)+.14*light(33,.036)
    streak+=.10*light(-49,.036)+.13*light(-57,.022)+.16*light(73,.21)
    streak*=.87-.27*y-.09*x
    ring=rng.uniform(.36,1,size)[np.clip((r*size).astype(int),0,size-1)].astype('f')
    ring+=.15*np.sin(r*177)+.14*np.sin(r*44)+.04*np.sin(r*1359)
    diffuse=9+ring*8
    spec=streak*(42+36*ring)
    area=(r>.445)&(r<.972)
    # Five track gaps break up the thin spiral. Highlights reverse polarity
    # at each edge, making a single physical bevel rather than a drawn line.
    for split in [.484,.577,.635,.782,.876,.961]:
        area &= np.abs(r-split)>.008
    shade=np.where(area, (diffuse+spec)*(1-.64*deep)+v*8,8+46*streak)
    shade+=14*band(.448,.0029)-13*band(.442,.003)+10*band(.408,.001)
    shade+=16*band(.956,.0027)
    for split in [.484,.577,.635,.782,.876,.961]:
        shade-=band(split-.004,.0021)*(7+streak*32)
        shade+=band(split+.005,.0021)*(19+streak*42)
    # The thin runout spiral meets the lock groove.
    runout=np.cos(r*186+t)
    shade+=((r<.443)&(r>.374))*np.maximum(runout,0)**28*24
    for radius,value in [(.342,31),(.348,-13),(.357,27),(.372,-10),(.387,18)]:
        shade+=band(radius,.0025)*(value+32*streak)
    # Outer lip.
    shade=np.where(r>.98,6+9*streak+19*band(.982,.002)+45*band(.986,.001)
                   +17*band(.995,.002)+51*band(.998,.0014),shade)
    shade+=((r>.97)&(r<.984))*streak*53
    shade+=1.8*glitter
    rgb=shade[...,None]*np.array([.99,1,1.07],dtype='f')+np.array([0,.35,2],dtype='f')
    rgb+=light(-54,.19)[...,None]*[8,6,5]
    rgb+=light(33,.14)[...,None]*[2,2,6]
    alpha=(1-np.clip((r-.9984)*size*.5,0,1))*255
    rgb[r>1]=0
    return Image.fromarray(np.concatenate([np.clip(rgb,0,255),alpha[...,None]],axis=2).astype('uint8'))

def grain():
    rng=np.random.default_rng(342)
    c=np.clip(rng.normal(126,37,(200,200)),0,255).astype('uint8')
    Image.fromarray(c).save(OUT/'grain.webp',quality=72,method=6)

if __name__=='__main__':
    disc=vinyl(1836).resize((1360,1360),Image.Resampling.LANCZOS)
    disc.save(OUT/'vinyl.webp',quality=93,method=6)
    canvas=Image.new('RGB',disc.size,'#413442')
    canvas.paste(disc,mask=disc.getchannel(3))
    canvas.save(WORK/'vinyl.png')
    grain()
