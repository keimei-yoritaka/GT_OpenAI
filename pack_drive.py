"""Pack local PLATEAU tiles into a bounded, drive-ready cache after import_plateau.py."""
import json, struct, io
from pathlib import Path
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
root=Path('public/plateau')
tiles=json.loads((root/'manifest.json').read_text())['tiles']
def convert(i):
    _,_,_,w,h,_,detail=tiles[i]
    # Large atlases include many individual buildings. Reserve extra detail for LOD3.
    side=min(w,1024 if detail else 896,max(224,w//4))
    with Image.open(root/f'{i}.webp') as src:
        image=src.convert('RGB').resize((side,max(1,round(side*h/w))),Image.Resampling.LANCZOS)
        jpg=io.BytesIO()
        image.save(jpg,'JPEG',quality=90,subsampling=0)
    geom=(root/f'{i}.bin').read_bytes()
    return struct.pack('<II',len(geom),jpg.tell())+geom+jpg.getvalue()
with ThreadPoolExecutor(3) as workers, (root/'drive.pack').open('wb') as out:
    out.write(struct.pack('<II',1,len(tiles)))
    for block in workers.map(convert,range(len(tiles))):
        out.write(block)
        out.write(bytes(-out.tell()%4))
print('Cache size',out.tell() if not out.closed else (root/'drive.pack').stat().st_size)
