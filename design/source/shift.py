"""Red Shift · reflected studio panels over a rippled torus and six beads."""
import math
import numpy as np
from PIL import Image
from press import Paper,screenprint,WORK,OUT
import sys
BLACK='#170a16'
INK='#260c1a'
ORANGE='#ff6c37'
RED='#fa2827'
MILK='#ffe2b0'

def page(p):
    p.rect(0,0,1000,1000,p.gradient('chroma',['#950f32',(0.27,'#f21224'),(.58,'#ff3428'),(.88,'#ff331c'),'#d01229'],(1,1,.48,0)))
    p.glow(531,428,613,'#ff9143',.47)
    p.circle(500,500,459,'none',BLACK,2.2)
    p.circle(500,500,460,'none',BLACK,22,opacity=.81,stroke_dasharray='1.6 9')
    p.circle(500,500,439,'none',BLACK,1.3)
    p.path('M68 366L482 24L918 562L265 952Z',BLACK,opacity=.13)
    for x in [57,166,835,943]:
        p.line(x,42,x,950,INK,.93,opacity=.55)
    for y in [57,943]:
        p.line(36,y,965,y,BLACK,2)
        for x in [57,943]:
            p.line(x,y-17,x,y+17,BLACK,3)
    p.path('M46 611L688 -11L322 244L50 503Z',ORANGE,opacity=.56)
    for y in [490,502,520]:p.line(24,y,977,y,MILK,1.5,opacity=.6)
    p.text(36,259,'RED',238,BLACK,w=900,spacing=-11,width=750)
    p.text(35,913,'SHIFT',224,BLACK,w=900,spacing=-9,width=913)
    p.text(873,144,'BTA',39,MILK,w=800,anchor='middle',width=104)
    p.text(873,197,'008',51,MILK,w=900,anchor='middle',width=105)
    p.star(932,95,17,MILK,27,.17)
    p.star(94,871,27,MILK,43,.17)
    for x in [68,930]:
        p.line(x-15,501,x+15,501,MILK,6)
        p.line(x,484,x,520,MILK,6)
        p.circle(x,501,42,'none',MILK,2)
    p.ellipse(511,509,395,182,'none',MILK,1.5,angle=-21)
    p.ellipse(508,506,394,182,'none',MILK,2,angle=-18)
    p.star(232,380,31,MILK,42)
    p.star(790,652,18,MILK,26)
    for i in range(8):
        p.path('M0 0L18 0L2 22H-15Z',BLACK,transform=f'translate({426+i*22} 956)')
    p.text(49,978,'SIDE   A',17,BLACK,w=600,spacing=4)
    p.text(950,978,'120   BPM',17,BLACK,w=600,spacing=4,anchor='end')

def scene(p):
    p.rect(0,0,1000,1000,p.gradient('chroma',['#950f32',(0.27,'#f21224'),(.58,'#ff3428'),(.88,'#ff331c'),'#d01229'],(1,1,.48,0)))
    p.glow(531,428,613,'#ff9143',.6)
    for r in [437,443,457,461,468]:
        p.circle(500,500,r,'none',INK,1.4)
    p.circle(500,500,426,'none',BLACK,14,stroke_dasharray='1.8 9')
    for a in [-60,-56,-52,-48,39,43,47,51]:
        p.ellipse(500,500,245,532,'none',MILK,1.3,angle=a)
    p.star(500,500,325,BLACK,360,.12)
    p.star(500,500,62,RED,175,.12,angle=36)

def norm(x,y,z):
    l=np.sqrt(x*x+y*y+z*z+1e-9)
    return x/l,y/l,z/l

def env(x,y,z,nz):
    u=np.arctan2(x,z)
    h=y+.31*np.sin(2*u+.2)+.145*np.sin(6*u+2.8)+.065*np.cos(13*u-.5)
    result=np.zeros((*u.shape,3),dtype='f')
    def blend(col,mask):
        nonlocal result
        alpha=np.clip(mask,0,1)[...,None]
        result=result*(1-alpha)+np.array(col,dtype='f')*alpha
    def band(mid,sz,fall=.024):
        return np.clip((sz-np.abs(h-mid))/fall+.5,0,1)
    blend([22,5,20],1+0*u)
    blend([255,17,24],(-h-.09)*2.5)
    blend([255,147,80],band(-.86,.2,.23))
    blend([19,4,20],band(-.65,.12))
    blend([254,197,171],band(-.55,.027))
    blend([247,66,66],band(-.27,.046))
    blend([255,236,206],band(-.13,.08))
    blend([153,95,131],np.minimum((h-.05)*2.7,(.56-h)*3))
    blend([248,227,243],np.minimum((h-.23)*4.7,(.51-h)*7))
    blend([248,248,255],band(.53,.072))
    blend([255,121,87],band(.69,.035))
    blend([255,234,217],band(.723,.009,.01))
    blend([88,33,66],(h-.7)*1.42)
    blend([250,67,34],np.abs(np.sin(u*4+.61))**34*.65)
    blend([255,252,228],np.maximum(0,y)**6*.85)
    blend([255,250,237],np.maximum(0,(x*-.477+y*.64+z*.612))**27*2)
    blend([255,231,169],np.maximum(0,(x*.700+y*.64-z*.308))**35)
    blend([15,3,14],(1-nz)**2*.9)
    blend([255,225,203],(1-nz)**12)
    return result

def sculpture(base,size):
    axis=np.linspace(-1.305,1.305,size,dtype='f')
    y,x=np.meshgrid(-axis,axis,indexing='ij')
    z=np.zeros_like(x)-2
    # The outer ring is displaced by two and five-fold angular harmonics.
    radius=np.hypot(x,y)
    angle=np.arctan2(y,x)
    core=.508+.126*np.sin(2*angle-.55)+.036*np.cos(5*angle+2.22)+.038*np.sin(3*angle)
    tube=.191+.045*np.cos(3*angle-1.85)+.023*np.sin(5*angle+.55)
    dt=(radius-core)/tube
    dist=(1-dt*dt)
    mask=dist>=0
    height=tube*np.sqrt(np.maximum(dist,0))+.28*np.sin(2*angle+1.1)
    z[mask]=height[mask]
    for cx,cy,sz,h in [(-.626,.386,.123,.7),(.591,-.412,.175,.61),(.765,.326,.072,.48),
                       (-.67,.196,.042,.6),(.213,.616,.044,.65),(-.636,-.477,.074,.8)]:
        d2=(x-cx)**2+(y-cy)**2
        use=d2<=sz**2
        z[use]=np.maximum(z[use],np.sqrt(sz*sz-d2[use])+h)
        mask|=use
    dy,dx=np.gradient(z,2.61/size)
    nx,ny,nz=norm(-dx[mask],dy[mask],np.ones(np.count_nonzero(mask),dtype='f'))
    light=env(nx*2*nz,ny*2*nz,2*nz*nz-1,nz)
    base[mask]=light
    return np.clip(base,0,255).astype(np.uint8)

def render(label,size):
    surface=Paper()
    if label:page(surface)
    else:scene(surface)
    art=surface.raster(size)
    data=sculpture(np.asarray(art).astype(np.float32),size)
    return Image.fromarray(data)

if __name__=='__main__':
    proof='--proof' in sys.argv
    for label in ([True] if proof else [True,False]):
        im=render(label,1050 if proof else 1960)
        if not proof:im=im.resize((1280,1280),Image.Resampling.LANCZOS)
        im=screenprint(im,8,grain=5,bloom=.18,ink=.18,fringe=.37,weather=.35)
        name='sleeve-7'+('' if label else '-plain')
        im.save(WORK/(name+'.png'),compress_level=2)
        if not proof:
            im.save(OUT/(name+'.webp'),quality=89,method=6)
            im.resize((420,420),Image.Resampling.LANCZOS).save(OUT/(name+'-sm.webp'),quality=87,method=6)
