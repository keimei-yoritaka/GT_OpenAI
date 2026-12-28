import {asset} from './assets.js'
import {surveyed} from './survey.js'
import {replaced} from './plateau.js'
import * as T from 'three'
export const data=await asset('./yokohama.json','json')
const grid=new Map()
const cell=(x,z)=>Math.floor(x/40)*1000+Math.floor(z/40)
export function eachPair(points,fn){
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z,d=Math.hypot(dx,dz)
  if(d>.01)fn(x,z,dx/d,dz/d,d)
 }
}
export const streets=[]
for(const [points,r,name,one] of data.roads){
 eachPair(points,(x,z,u,v,d)=>{
  const road={x,z,u,v,d,r,name,one}
  streets.push(road)
  for(let i=Math.floor((x+Math.min(0,u*d)-15)/40);i<=Math.floor((x+Math.max(0,u*d)+15)/40);i++)
   for(let j=Math.floor((z+Math.min(0,v*d)-15)/40);j<=Math.floor((z+Math.max(0,v*d)+15)/40);j++){
    let key=i*1000+j
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(road)
   }
 })
}
export function nearest(x,z,all=false){
 let best=null,cost=Infinity
 for(const road of all?streets:grid.get(cell(x,z))||[]){
  let a=Math.max(0,Math.min(road.d,(x-road.x)*road.u+(z-road.z)*road.v))
  let px=road.x+road.u*a,pz=road.z+road.v*a
  let dist=Math.hypot(x-px,z-pz),score=dist-(all?0:road.r)
  if(score<cost){cost=score;best={road,px,pz,dist,margin:road.r-dist}}
 }
 return best
}
// Build indexed, world-aligned road and terrain surfaces. Tile buildings for frustum culling.
export function build(scene,materials){
 const batches=new Map()
 let waterMesh
 function batch(m,key=''){
  key+=m.uuid
  if(!batches.has(key))batches.set(key,{m,pos:[],uv:[],idx:[]})
  return batches.get(key)
 }
 function polygon(b,rings,y){
  let paths=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
  let tris=T.ShapeUtils.triangulateShape(paths[0],paths.slice(1)),start=b.pos.length/3
  for(const path of paths)for(const {x,y:z} of path){b.pos.push(x,y,z);b.uv.push(x/12,z/12)}
  for(const [a,c,d] of tris)b.idx.push(start+a,start+d,start+c)
 }
 for(const [key,y] of [['water',-.07],['surface',0]])
  for(const rings of data[key])polygon(batch(materials[key]),rings,y)
 function stripe(x,z,u,v,d,w,y,m){
  const b=batch(m),i=b.pos.length/3
  for(const a of [0,d])for(const l of [-w/2,w/2]){
   b.pos.push(x+u*a-v*l,y,z+v*a+u*l);b.uv.push(a,l)
  }
  b.idx.push(i,i+1,i+2,i+2,i+1,i+3)
 }
 for(const edge of data.edges)eachPair(edge,(x,z,u,v,d)=>{
  if(surveyed(x+u*d/2,z+v*d/2))return
  stripe(x,z,u,v,d,.17,.015,materials.white)
  stripe(x,z,u,v,d,.58,-.02,materials.curb)
 })
 for(const {x,z,u,v,d,r,one} of streets){
  if(r<3.5||d<5||surveyed(x+u*d/2,z+v*d/2))continue
  if(d>40&&nearest(x+(d+2)*u,z+(d+2)*v)?.road.name!==nearest(x+d*.5*u,z+d*.5*v)?.road.name){
   for(let l=-r+.65;l<r-.25;l+=.86)stripe(x+(d-7)*u-l*v,z+(d-7)*v+l*u,u,v,3,.43,.023,materials.white)
   stripe(x+(d-9)*u+(r-.3)*v,z+(d-9)*v-(r-.3)*u,-v,u,2*r-.6,.38,.023,materials.white)
  }
  if(one||r<4.3){
   for(let a=1;a<d-2;a+=8)stripe(x+a*u,z+a*v,u,v,Math.min(3,d-a),.14,.018,materials.white)
  }else stripe(x,z,u,v,d,.16,.018,materials.yellow)
 }
 for(const [id,[h,brick,points]] of data.houses.entries()){
  if(replaced.has(id))continue
  const [x,z]=points[0],key=Math.floor(x/200)+','+Math.floor(z/200)+'/'
  const b=batch(brick?materials.brick:materials.glass[Math.abs(Math.floor(x+z))%3],key)
  polygon(batch(materials.roof,key),[points],h)
  eachPair([...points,points[0]],(x,z,u,v,d)=>{
   const i=b.pos.length/3
   for(const a of [0,d])for(const y of [-.15,h]){
    b.pos.push(x+a*u,y,z+a*v);b.uv.push(a/42,y/108)
   }
   b.idx.push(i,i+1,i+2,i+2,i+1,i+3)
  })
 }
 for(const {m,pos,uv,idx} of batches.values()){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  m.side=T.DoubleSide
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh)
  if(m===materials.water)waterMesh=mesh
 }
 return waterMesh
}
