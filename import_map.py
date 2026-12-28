"""Convert six local OSM XML extracts into a game map. Requires Shapely 2."""
import sys, json, re, xml.etree.ElementTree as ET
from collections import Counter
from shapely.geometry import box, Polygon, LineString, Point
from shapely.ops import unary_union, polygonize, linemerge
nodes,ways={},{}
for file in sys.argv[1:]:
    root=ET.parse(file).getroot()
    for n in root.findall('node'):
        nodes[n.get('id')]=((float(n.get('lon'))-139.635)*90800,(35.4515-float(n.get('lat')))*110950)
    for w in root.findall('way'):
        ways[w.get('id')]=([n.get('ref') for n in w.findall('nd')],{t.get('k'):t.get('v') for t in w.findall('tag')})
bounds=box(-1360,-1606,1360,1606)
roads=[];coast=[];buildings=[];parks=[];water=[]
classes={'trunk':8,'primary':7,'secondary':6,'tertiary':5,'unclassified':3.9,'residential':3.6,'living_street':3.3}
def number(value,default):
    m=re.match(r'[0-9.]+',value or '')
    return float(m[0]) if m else default
for refs,t in ways.values():
    if len(refs)<2:continue
    line=LineString([nodes[r] for r in refs])
    name=t.get('name','')
    if t.get('natural')=='coastline':coast.append(line)
    kind=t.get('highway','').split('_')[0]
    if kind in classes and t.get('area')!='yes' and t.get('access') not in ('no','private') and t.get('motor_vehicle')!='no' and t.get('tunnel')!='yes':
        single=t.get('oneway') in ('yes','-1','1')
        width=number(t.get('width'),number(t.get('lanes'),0)*3.25+.7)
        radius=min(12,max(3,width/2 if width>3 else classes[kind]*(.78 if single else 1)))
        roads.append((line,radius,name,single))
    if not line.is_closed or len(refs)<4:continue
    poly=Polygon(line).buffer(0)
    if 'building' in t and t['building'] not in ('roof','no') and poly.area>30:
        h=number(t.get('height'),number(t.get('building:levels'),3+int(refs[0])%5)*3.4)
        buildings.append((poly,h,name))
    if t.get('leisure')=='park' or t.get('landuse')=='grass':parks.append(poly)
    if t.get('natural')=='water':water.append(poly)
def parts(shape):
    if shape.is_empty:return
    if hasattr(shape,'geoms'):
        for g in shape.geoms:yield from parts(g)
    else:yield shape
def coords(ln):return [[round(x,2),round(z,2)] for x,z in ln.coords]
def rings(shape):
    return [[coords(p.exterior)]+[coords(i) for i in p.interiors] for p in parts(shape) if p.geom_type=='Polygon' and p.area>2]
def lines(shape):
    return [coords(p) for p in parts(shape) if p.geom_type=='LineString' and p.length>.1]
segments=[]
for line,r,n,o in roads:
    for ln in parts(line.intersection(bounds)):
        if ln.length<.2:continue
        segments.append((ln.simplify(.14),round(r,2),n,o))
paving=unary_union([ln.buffer(r,quad_segs=5) for ln,r,_,_ in segments]).simplify(.08)
sea=min((p for p in polygonize(unary_union([bounds.boundary,*coast])) if p.area>1000000 and p.within(bounds)),key=lambda p:p.area)
houses=[]
from shapely.prepared import prep
blocked=prep(paving)
for p,h,n in buildings:
    if n=='コスモクロック21' or not bounds.contains(p.centroid):continue
    if blocked.intersects(p):p=p.difference(paving)
    for part in parts(p.simplify(.6)):
        if part.area>30 and part.geom_type=='Polygon':
            houses.append([round(h,1),int('赤レンガ倉庫' in n),coords(part.exterior)[:-1]])
data=dict(surface=rings(paving),roads=[[coords(l),r,n,o] for l,r,n,o in segments],edges=lines(paving.boundary),houses=houses,parks=rings(unary_union(parks)),water=rings(unary_union([sea]+water).intersection(bounds)))
print(len(segments),sum(l.length for l,*_ in segments)/1000,len(houses))
with open('public/yokohama.json','w') as f:json.dump(data,f,ensure_ascii=False,separators=(',',':'))
