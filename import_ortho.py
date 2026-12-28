"""Cache GSI ortho tiles covering the driving area. Original JPEGs, no re-encoding."""
import math, pathlib, subprocess, json, concurrent.futures
folder=pathlib.Path('public/ortho')
folder.mkdir(exist_ok=True)
def local(x,y):
 return [(x/131072*360-180-139.635)*90800,(35.4515-math.degrees(math.atan(math.sinh(math.pi*(1-y/65536)))))*110950]
def fetch(pair):
 x,y=pair
 path=folder/f'{x}-{y}.jpg'
 if not path.exists():
  b=subprocess.check_output(['curl','--retry','2','--max-time','30','-fsSL',f'https://cyberjapandata.gsi.go.jp/xyz/ort/17/{x}/{y}.jpg'])
  assert b[:2]==b'\xff\xd8'
  path.write_bytes(b)
 return [path.name,*local(x,y),*local(x+1,y+1)]
with concurrent.futures.ThreadPoolExecutor(4) as pool:
 results=list(pool.map(fetch,[(x,y) for x in range(116369,116382) for y in range(51709,51724)]))
(folder/'index.json').write_text(json.dumps(results))
