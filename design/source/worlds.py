"""Panoramic settings for the eight records in Beat the Ask.

Run with the artwork dependencies from design/requirements.txt. No sprites,
external images or fonts go into these plates. The scene and the jacket
share a palette, but each scene gets its own composition on the wider grid.
"""

import argparse
from PIL import Image
from press import Paper, OUT, WORK, screenprint
from landscape import W, H
from harbor import sunset
from resonance import corona
from aurora import station
from rooftops import dream
from saltflat import circuit
from fairground import bloom
from lagoon import lagoon
from planet import orbit


def render(index, sketch, draft=False):
    p=Paper(W,H)
    custom = sketch(p)
    target=1200 if draft else 2048
    base=custom if isinstance(custom, Image.Image) else p.raster(1920 if draft else 3072)
    raster=base.resize((target,target//2),Image.Resampling.LANCZOS)
    plate=screenprint(raster,1701+index,grain=2.8,bloom=.18,ink=.19,fringe=.18,weather=.16)
    path = (WORK if draft else OUT)/f'scene-{index}.webp'
    plate.save(path,quality=85 if not draft else 83,method=5)
    print(f'{path.name} · {path.stat().st_size} bytes',flush=True)
    if not draft:
        low=OUT/f'scene-{index}-sm.webp'
        plate.resize((960,480),Image.Resampling.LANCZOS).save(low,quality=75,method=6)
        print(f'{low.name} · {low.stat().st_size} bytes',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('ids',type=int,nargs='*')
    parser.add_argument('--draft', action='store_true')
    args=parser.parse_args()
    scenes=[sunset, orbit, lagoon, bloom, circuit, dream, station, corona]
    for idx, fn in enumerate(scenes):
        if not args.ids or idx in args.ids:
            render(idx,fn,args.draft)

