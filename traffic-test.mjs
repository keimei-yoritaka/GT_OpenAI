import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {traffic,network} from './traffic.js'

const sample=[[[[0,0],[0,-80],[0,-140]],4,'A',true],[[[42,0],[42,-80]],4,'B',false]]
const graph=network(sample)
const edges=[...new Set([...graph.values()].flat())]
assert.equal(edges.length,4)
assert.ok(edges.filter(e=>e.name==='A').every(e=>e.v<0))
assert.equal(edges.find(e=>e.x===0&&e.z===0).next.z,-80)
const scene=new Scene()
const demo=traffic(scene,sample,true)
demo.reset(0,0,0)
assert.ok(demo.cars.some(c=>c.x<0&&c.e.v<0))
assert.ok(demo.cars.some(c=>c.x>42&&c.e.v>0))
assert.ok(demo.cars.some(c=>c.x<42&&c.x>0&&c.e.v<0))
assert.equal(scene.children.length,2)

const {roads}=JSON.parse(readFileSync('public/yokohama.json'))
const fleet=traffic(new Scene(),roads,true)
const [x,z,a]=[556.94,530.96,-2.572]
fleet.reset(x,z,a)
const heading=c=>Math.sin(a)*c.e.u-Math.cos(a)*c.e.v
const inFront=c=>(c.x-x)*Math.sin(a)-(c.z-z)*Math.cos(a)>0&&c.e.name==='みなと大通り'
const same=fleet.cars.find(c=>inFront(c)&&heading(c)>.9)
const opposite=fleet.cars.find(c=>inFront(c)&&heading(c)<-.9)
assert.ok(same&&opposite)
const old=[same.z,opposite.z]
for(let i=0;i<30;i++)fleet.update(1/30,x,z,a,0)
assert.ok(same.z>old[0]&&opposite.z<old[1])
for(const [px,pz] of [[x,z],[73,-688],[178,-482],[152,288],[663,574]]){
 fleet.reset(px,pz,a)
 for(let i=0;i<1800;i++){
  fleet.update(1/30,px,pz,a,0)
  assert.ok(fleet.cars.length>0&&fleet.cars.length<=16)
  for(const c of fleet.cars){
   assert.ok(Number.isFinite(c.x+c.z+c.yaw+c.speed))
   assert.ok(c.s>=0&&c.s<c.e.d)
  }
 }
 assert.ok(fleet.cars.some(c=>c.id>=16&&c.speed>0))
}
console.log('Traffic routes, directions and 5 × 60 seconds of mobile simulation passed')
