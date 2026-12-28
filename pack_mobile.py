"""Generate small independent mobile bundles from the existing drive cache (Pillow)."""
import io, json, struct
from pathlib import Path
from PIL import Image
root = Path('public')
out = root / 'mobile'
out.mkdir(exist_ok=True)
tiles = json.loads((root / 'plateau/manifest.json').read_text())['tiles']
with (root / 'plateau/drive.pack').open('rb') as f:
    assert struct.unpack('<II', f.read(8)) == (1,len(tiles))
    parts = []
    for i, tile in enumerate(tiles):
        gl, jl = struct.unpack('<II', f.read(8))
        geom = f.read(gl)
        image = Image.open(io.BytesIO(f.read(jl)))
        f.seek(-f.tell()%4,1)
        width = min(image.width, 384 if tile[-1] else 256, max(128,tile[3]//7))
        height = max(1,round(width*image.height/image.width))
        jpeg = io.BytesIO()
        image.resize((width,height),Image.Resampling.LANCZOS).save(jpeg,'JPEG',quality=86)
        if not parts or len(buf)+gl+jpeg.tell()>1800000:
            buf=bytearray(struct.pack('<II',1,0))
            parts.append(buf)
        buf.extend(struct.pack('<II',gl,jpeg.tell())+geom+jpeg.getvalue())
        buf.extend(bytes(-len(buf)%4))
        struct.pack_into('<I',buf,4,struct.unpack_from('<I',buf,4)[0]+1)
for i,buf in enumerate(parts):
    (out/f'buildings-{i}.bin').write_bytes(buf)
(out/'index.json').write_text(json.dumps([len(buf) for buf in parts]))
print('Buildings',len(parts),sum(map(len,parts)),max(map(len,parts)))
# Keep the same Web Mercator layout as survey.js without 195 separate requests.
aerial=Image.new('RGB',(13*128,15*128))
for i,(name,*_) in enumerate(json.loads((root/'ortho/index.json').read_text())):
    with Image.open(root/'ortho'/name) as tile:
        aerial.paste(tile.resize((128,128),Image.Resampling.LANCZOS),(i//15*128,i%15*128))
aerial.save(out/'aerial.jpg',quality=89)
