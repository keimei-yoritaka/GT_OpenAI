from zipfile import ZipFile
import json,struct,math
import sys,pathlib
z=ZipFile(sys.argv[1])
def walk(r):
 if r.get('children'):
  for c in r['children']:yield from walk(c)
 elif 'content' in r:yield r['content']
def scan():
 for n in z.namelist():
  if 'bldg' in n and ('14103' in n or '14104' in n) and n.endswith('tileset.json') and 'no_texture' not in n:
   for t in walk(json.loads(z.read(n))['root']):
    a,b,c,d=map(math.degrees,t['boundingVolume']['region'][:4])
    if c<139.618 or d<35.435 or a>139.652 or b>35.468:continue
    yield n.split('/')[0]+'/'+t['uri']
def parse(n):
 b=z.read(n)
 f,fb,j,jb=struct.unpack_from('<4I',b,12)
 meta=json.loads(b[28+f+fb:28+f+fb+j])
 b=b[28+f+fb+j+jb:]
 end=20+struct.unpack_from('<I',b,12)[0]
 g=json.loads(b[20:end])
 return meta,g,b[end+8:]
import numpy as np, DracoPy,io
from PIL import Image
def local(p,center):
 # glTF Y up to ECEF; project to the same local plane as import_map.py
 x,y,z=(p.astype(float)[:,[0,2,1]]*[1,-1,1]+center).T
 lon=np.arctan2(y,x);r=np.hypot(x,y);lat=np.arctan2(z,r*.99330562)
 for _ in range(3):
  N=6378137/np.sqrt(1-.00669438*np.sin(lat)**2)
  lat=np.arctan2(z+.00669438*N*np.sin(lat),r)
 return np.stack([(np.degrees(lon)-139.635)*90800,r/np.cos(lat)-N,(35.4515-np.degrees(lat))*110950],axis=1)
def decode(n,colors=False):
 m,g,b=parse(n)
 def view(id):
  a=g['bufferViews'][id];i=a.get('byteOffset',0)
  return b[i:i+a['byteLength']]
 for obj in g['meshes']:
  for p in obj['primitives']:
   ext=p['extensions']['KHR_draco_mesh_compression']
   mesh=DracoPy.decode(view(ext['bufferView']))
   attr={a['unique_id']:a['data'] for a in mesh.attributes}
   a={k:attr[v] for k,v in ext['attributes'].items()}
   img=None
   if 'TEXCOORD_0' in a:
    t=g['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
    idx=g['textures'][t]['extensions']['EXT_texture_webp']['source']
    img=view(g['images'][idx]['bufferView'])
   yield local(a['POSITION'],g['extensions']['CESIUM_RTC']['center']),a['_BATCHID'].ravel(),a.get('TEXCOORD_0'),mesh.faces,(a.get("COLOR_0") if colors else img)
from shapely.geometry import MultiPoint, Polygon
from shapely.strtree import STRtree
out=pathlib.Path('public/plateau')
out.mkdir(exist_ok=True)
tiles=[];footprints=[]
seen=set()
details=set()
# PLATEAU LOD3 sets also contain LOD2 fallback features. Keep LOD2-only edge tiles by GML ID.
for level in (3,2):
 for n in scan():
  if f'lod{level}' not in n:continue
  meta,_,_=parse(n)
  ids3={i for i,a in enumerate(meta['attributes']) if a.get('uro:DataQualityAttribute',[{}])[0].get('uro:geometrySrcDescLod3_code','999')!='999'}
  parts=list(decode(n))
  floors={}
  for p,ids,uv,f,img in parts:
   if img is None:continue
   for i in np.unique(ids):
    if meta['gml_id'][i] in seen:continue
    pts=p[ids==i]
    floors[i]=min(floors.get(i,1e6),pts[:,1].min())
    hull=MultiPoint(pts[:,[0,2]]).convex_hull
    if hull.area>2:footprints.append(hull)
  for p,ids,uv,f,img in parts:
   if img is None:continue
   keep=np.isin(ids,list(floors))
   if not keep.any():continue
   f=f[keep[f].all(axis=1)]
   if not len(f):continue
   f=(np.cumsum(keep)-1)[f]
   p=p[keep];ids=ids[keep];uv=uv[keep]
   p[:,1]-=np.array([floors[i] for i in ids])+.14
   lo=p.min(0);hi=p.max(0)
   # One interleaved stream per atlas. Local quantization retains centimetre precision.
   verts=np.column_stack(((p-lo)/np.maximum(hi-lo,.001),uv))
   packed=np.rint(np.clip(verts,0,1)*65535).astype('<u2')
   name=str(len(tiles))
   (out/(name+'.bin')).write_bytes(f.astype('<u4').tobytes()+packed.tobytes())
   (out/(name+'.webp')).write_bytes(img)
   tiles.append([lo.tolist(),hi.tolist(),int(f.size),*Image.open(io.BytesIO(img)).size,level,len(ids3.intersection(floors))])
  seen.update(meta['gml_id'][i] for i in floors)
  details.update(meta['gml_id'][i] for i in ids3.intersection(floors))
print("Buildings",len(seen),"LOD3",len(details))
houses=json.load(open('public/yokohama.json'))['houses']
hidden=[]
tree=STRtree(footprints)
for i,(_,_,pts) in enumerate(houses):
 poly=Polygon(pts).buffer(0)
 for j in tree.query(poly):
  if poly.intersection(footprints[j]).area>.18*min(poly.area,footprints[j].area):
   hidden.append(i);break
print(len(tiles),len(footprints),len(hidden))
(out/'manifest.json').write_text(json.dumps(dict(tiles=tiles,hidden=hidden,lod3=len(details)),separators=(',',':')))

# Street geometry is georeferenced in the same local frame as the buildings.
from collections import defaultdict,Counter
import gzip
blocks=defaultdict(list)
samples=[]
coverage=set()
trees=[]
counts=Counter()
def layer(key):
 for name in z.namelist():
  if key not in name or not name.endswith('/tileset.json'):continue
  for t in walk(json.loads(z.read(name))['root']):
   a,b,c,d=map(math.degrees,t['boundingVolume']['region'][:4])
   if c<139.620 or d<35.437 or a>139.650 or b>35.466:continue
   file=name.split('/')[0]+'/'+t['uri']
   meta,_,_=parse(file)
   for p,ids,uv,faces,colors in decode(file,True):
    for i in np.unique(ids):
     j=faces[ids[faces[:,0]]==i].ravel()
     if len(j):
      yield meta['attributes'][i],p[j],colors[j] if colors is not None else np.full((len(j),3),.52)
def add(p,col):
 x,z=p[:,[0,2]].mean(0)
 if abs(x)>1390 or abs(z)>1630:return
 key=(round(x/100)*100,round(z/100)*100)
 blocks[key].append(np.column_stack((p,col)))
for a,p,col in layer('_tran_3dtiles_lod3'):
 fn=a.get('tran:function','')
 if fn in ['車線','車道交差部','車道部']:
  samples.extend(p[::3].copy())
  for tri in p.reshape(-1,3,3):
   xz=tri[:,[0,2]]/5
   n=int(np.ptp(xz,axis=0).max())+1
   for i in range(n+1):
    for j in range(n-i+1):
     px,pz=(xz[0]*i+xz[1]*j+xz[2]*(n-i-j))/n
     coverage.add(round(px)*1000+round(pz))
  p[:,1]=-.032
  col[:]=[.325,.345,.37]
 elif fn=='植栽':
  p[:,1]=-.019;col[:]=[.29,.4,.18]
 else:
  p[:,1]=-.024;col[:]=[.57,.565,.54]
 add(p,col)
samples=np.array(samples)
# Keep signs and lamps on their masts when flattening roads for the vehicle.
for a,p,col in layer('_frn_3dtiles_lod3'):
 fn=a.get('frn:function','')
 x,y,z0=p.mean(0)
 if abs(x)>1380 or abs(z0)>1620:continue
 extent=np.ptp(p[:,1])
 if fn in ['規制標示','車線境界線','道路標示','車道外側線','横断歩道','停止線','区画線','指示標示','車道中央線']:
  p[:,1]=.031
  col[col.std(axis=1)<.08]=[.94,.93,.87]
 elif extent<.25 and fn in ['側溝','ハンドホール','マンホール','集水桝','点字ブロック']:
  p[:,1]=.012
  if fn!='点字ブロック':col[:]=[.225,.24,.26]
 else:
  j=((samples[:,0]-x)**2+(samples[:,2]-z0)**2).argmin()
  ref=samples[j]
  ground=ref[1] if np.hypot(x-ref[0],z0-ref[2])<23 else p[:,1].min()
  if fn in ['照明施設','柱','片持','柵・壁','路側','ベンチ','消火栓'] and extent>.4:
   ground=p[:,1].min()
  p[:,1]-=ground+.06
  if p[:,1].max()<0:p[:,1]-=p[:,1].min()
  if fn in ['柵・壁','柱','片持','照明施設']:col[col.mean(axis=1)>.85]=[.41,.44,.47]
 counts[fn]+=1
 add(p,col)
for a,p,col in layer('_veg_SolitaryVegetationObject_3dtiles_lod3'):
 x,y,z0=(p.min(0)+p.max(0))/2
 trees.append([round(x,2),round(z0,2),round(np.ptp(p[:,1]),2)])
for a,p,col in layer('_veg_PlantCover_3dtiles_lod3'):
 p[:,1]-=p[:,1].min()+.025
 col[:]=[.26,.4,.17]
 add(p,col)
directory=out/'streets'
directory.mkdir(exist_ok=True)
for (x,z0),arrays in blocks.items():
 values=np.vstack(arrays)
 xyz=(values[:,:3]-[x,0,z0])*[100,1000,100]
 assert np.abs(xyz).max()<32767,(x,z0,xyz.min(0),xyz.max(0))
 raw=xyz.round().astype('<i2').tobytes()+np.clip(values[:,3:]*255,0,255).astype('u1').tobytes()
 (directory/f'{x}_{z0}.gz').write_bytes(gzip.compress(raw,compresslevel=4,mtime=0))
(directory/'index.json').write_text(json.dumps(dict(blocks=list(blocks),trees=trees,counts=counts,coverage=sorted(coverage)),ensure_ascii=False))
print(len(blocks),sum(counts.values()),len(trees))
