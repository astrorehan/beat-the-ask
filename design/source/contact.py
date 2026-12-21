"""Render a comparison sheet including the store's thumbnail size."""
from press import OUT,ROOT,WORK
from PIL import Image

def sheet(suffix='',size=376):
    elements=[Image.open(OUT/f'sleeve-{i}{suffix}.webp') for i in range(8)]
    margin=round(size*.063)
    full=(size+margin)*4+margin
    thumb=round((full-9*margin)/8)
    frame=Image.new('RGB',(full,2*size+4*margin+thumb),'#101010')
    for i,im in enumerate(elements):
        px=margin+(i%4)*(size+margin)
        py=margin+(i//4)*(size+margin)
        frame.paste(im.resize((size,size),Image.Resampling.LANCZOS),(px,py))
        frame.paste(im.resize((thumb,thumb),Image.Resampling.LANCZOS),(margin+(thumb+margin)*i,2*size+3*margin))
    frame.save(WORK/f'contact{suffix}.png')
    if not suffix:frame.save(ROOT/'design/shots/sleeves.webp',quality=92,method=6)

if __name__=='__main__':
    sheet()
    sheet('-plain')
