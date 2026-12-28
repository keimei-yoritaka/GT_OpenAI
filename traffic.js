import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The map uses +Z south. The left normal of a heading (u,v) is (v,-u).
export function network(roads){
 const nodes=new Map(),cells=new Map(),edges=[]
 function node(p){
  const key=p.join(',')
  if(!nodes.has(key))nodes.set(key,[])
  return nodes.get(key)
 }
 function add(a,b,r,name,one){
  const [x,z]=a,dx=b[0]-x,dz=b[1]-z,d=Math.hypot(dx,dz)
  if(d<.1)return
  const e={x,z,u:dx/d,v:dz/d,d,name,end:node(b),offset:one?Math.min(1.35,r*.34):Math.min(2.3,r*.48)}
  node(a).push(e)
  edges.push(e)
  for(let i=Math.floor(Math.min(x,b[0])/100);i<=Math.floor(Math.max(x,b[0])/100);i++)
   for(let j=Math.floor(Math.min(z,b[1])/100);j<=Math.floor(Math.max(z,b[1])/100);j++){
    const k=i*100+j
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push(e)
   }
 }
 for(const [points,r,name,one] of roads)for(let i=1;i<points.length;i++){
  add(points[i-1],points[i],r,name,one)
  if(!one)add(points[i],points[i-1],r,name,one)
 }
 // Prefer continuing on the same street. Never make a U-turn at a dead end.
 for(const e of edges){
  let best=-.42
  for(const n of e.end){
   const score=e.u*n.u+e.v*n.v+(e.name&&n.name===e.name ? .15 : 0)
   if(score>best){best=score;e.next=n}
  }
 }
 return cells
}

const paints=[0xf3f4ef,0x8a99a9,0x25364b,0xeeeae4,0x404651,0x397692,0x922d36,0xc5c8cc]
const clamp=T.MathUtils.clamp
export function traffic(scene,roads,mobile){
 const cells=network(roads),cars=[],limit=mobile?16:30
 const batches=[model(false,limit),model(true,limit)]
 scene.add(...batches)
 let serial=0,refill=0,think=0
 const pose=new T.Object3D()
 function populate(x,z,angle,initial){
  const u=Math.sin(angle),v=-Math.cos(angle),options=[]
  const i=Math.floor(x/100),j=Math.floor(z/100)
  const nearby=new Set()
  for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){
   const list=cells.get(a*100+b)
   if(list)for(const e of list)nearby.add(e)
  }
  for(const e of nearby){
   const align=e.u*u+e.v*v
   const target=align>0?30:54
   const along=clamp((x+u*target-e.x)*e.u+(z+v*target-e.z)*e.v,0,e.d)
   for(let s=along%60;s<=e.d;s+=60){
    if(!e.next&&e.d-s<25)continue
    const px=e.x+e.u*s+e.v*e.offset,pz=e.z+e.v*s-e.u*e.offset
    const dx=px-x,dz=pz-z,d=Math.hypot(dx,dz)
    const forward=dx*u+dz*v,side=Math.abs(dx*v-dz*u)
    if(d<16||d>165||(!initial&&d<(forward< -10?55:105)))continue
    const cost=side*1.8+Math.abs(forward-target)*.55+(1-Math.abs(align))*40+(align>0?0:4)
    options.push({e,s,x:px,z:pz,cost})
   }
  }
  options.sort((a,b)=>a.cost-b.cost)
  for(const c of options){
   if(cars.length>=limit)break
   if(cars.some(o=>(o.x-c.x)**2+(o.z-c.z)**2<(o.e.u*c.e.u+o.e.v*c.e.v>.75?35**2:8**2)))continue
   const id=serial++,cruise=8.5+(id*7%11)*.37
   cars.push({...c,id,cruise,speed:cruise,goal:cruise,yaw:Math.atan2(-c.e.u,-c.e.v),
    fade:initial?1:0,paint:new T.Color(paints[id%paints.length])})
  }
 }
 function follow(c,x,z,angle,speed){
  const {u,v}=c.e
  let goal=c.cruise
  function yieldTo(dx,dz,velocity){
   const gap=dx*u+dz*v
   if(gap>0&&gap<24&&Math.abs(dx*v-dz*u)<1.65)
    goal=Math.min(goal,Math.max(0,Math.min((gap-4.8)*1.45,velocity+(gap-10)*.85)))
  }
  yieldTo(x-c.x,z-c.z,speed*(Math.sin(angle)*u-Math.cos(angle)*v))
  for(const o of cars)if(c!==o){
   const dot=u*o.e.u+v*o.e.v
   const dx=o.x-c.x,dz=o.z-c.z
   if(dot>.6)yieldTo(dx,dz,o.speed*dot)
   // At a crossing, the newer car yields if both would arrive together.
   if(Math.abs(dot)<.6&&c.id>o.id&&dx*dx+dz*dz<1100){
    const cross=u*o.e.v-v*o.e.u
    const ahead=(dx*o.e.v-dz*o.e.u)/cross,other=(dx*v-dz*u)/cross
    if(ahead>0&&ahead<22&&other> -3&&other<Math.max(3,o.speed*2.2)
      &&other/Math.max(o.speed,1)<ahead/Math.max(c.speed,1)+.85)
     yieldTo(ahead*u,ahead*v,0)
   }
  }
  c.goal=goal
 }
 function update(dt,x,z,angle,speed){
  refill-=dt;think-=dt
  if(refill<=0){if(cars.length<limit)populate(x,z,angle,false);refill=.65}
  if(think<=0){
   for(const c of cars)follow(c,x,z,angle,speed)
   think=.12
  }
  for(const m of batches)m.count=0
  for(let i=cars.length-1;i>=0;i--){
   const c=cars[i]
   c.speed+=clamp(c.goal-c.speed,-9*dt,2.3*dt)
   c.s+=dt*c.speed
   while(c.s>=c.e.d&&c.e.next){c.s-=c.e.d;c.e=c.e.next}
   const e=c.e
   const dist2=(c.x-x)**2+(c.z-z)**2
   if(c.s>=e.d||dist2>200**2){cars.splice(i,1);continue}
   // Blend lane offsets and heading across changes in road width and bends.
   const a=1-Math.exp(-dt*7)
   c.x+=e.u*c.speed*dt
   c.z+=e.v*c.speed*dt
   c.x+=(e.x+e.u*c.s+e.v*e.offset-c.x)*a
   c.z+=(e.z+e.v*c.s-e.u*e.offset-c.z)*a
   const delta=Math.atan2(-e.u,-e.v)-c.yaw
   c.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*a
   c.fade=Math.min(1,c.fade+dt*2)
   // Fade only overlapping cars. Keep vehicles visible when passing side by side.
   const dx=c.x-x,dz=c.z-z
   const lateral=Math.abs(dx*e.v-dz*e.u),longitudinal=Math.abs(dx*e.u+dz*e.v)
   const clearance=Math.max((lateral-1.25)/.5,(longitudinal-3.2)/1.6)
   const opacity=Math.min(c.fade,(200-Math.sqrt(dist2))/26,e.next?1:(e.d-c.s)/10,clearance)
   if(opacity<=0)continue
   const m=batches[c.id%4===1?1:0],k=m.count++
   pose.position.set(c.x,0,c.z)
   pose.rotation.y=c.yaw
   pose.updateMatrix()
   m.setMatrixAt(k,pose.matrix)
   m.setColorAt(k,c.paint)
   m.geometry.attributes.state.setXY(k,opacity,c.goal<c.speed-.3||c.speed<.5?1:0)
  }
  for(const m of batches){
   m.instanceMatrix.needsUpdate=true
   m.instanceColor.needsUpdate=true
   m.geometry.attributes.state.needsUpdate=true
  }
 }
 function reset(x,z,angle){
  cars.length=serial=0
  populate(x,z,angle,true)
  refill=.65;think=0
  update(0,x,z,angle,0)
 }
 return {update,reset,cars}
}

// One instanced draw per silhouette. The two negative red values mark paint and tail lights.
function model(van,limit){
 const parts=[]
 function part(g,color){
  const rgb=color<0?[color,0,0]:new T.Color(color).toArray()
  const colors=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<colors.length;i+=3)colors.set(rgb,i)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  g.deleteAttribute('uv')
  parts.push(g.index?g.toNonIndexed():g)
 }
 function box(x,y,z,w,h,d,color){
  part(new T.BoxGeometry(w,h,d).translate(x,y,z),color)
 }
 function shell(bottom,top,color){
  function ring([y,w,f,b]){
   return [[-w+.14,y,f],[w-.14,y,f],[w,y,f+.16],[w,y,b-.16],[w-.14,y,b],[-w+.14,y,b],[-w,y,b-.16],[-w,y,f+.16]]
  }
  const a=ring(bottom),b=ring(top),p=[]
  for(let i=0;i<8;i++){
   const j=(i+1)%8
   p.push(...a[i],...b[i],...a[j],...a[j],...b[i],...b[j])
   if(i>0&&i<7)p.push(...b[0],...b[j],...b[i])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.computeVertexNormals()
  part(g,color)
 }
 const belt=van ? .85 : .75,roof=van?1.5:1.19,rear=van?1.64:1.32
 const waist=[belt,.735,-1.15,rear],top=[roof-.055,.62,-.51,van?1.48:.78]
 shell([.15,.7,-1.77,1.74],[.43,.77,-1.86,1.82],-1)
 shell([.43,.77,-1.86,1.82],[belt,.735,-1.78,1.76],-1)
 shell(waist,top,0x273e51)
 shell(top,[roof,.57,-.44,top[3]-.07],-1)
 box(0,.039,0,1.56,.006,3.53,0x292731)
 box(0,.38,-1.858,.84,.21,.026,0x151c24)
 box(0,.27,1.798,1.25,.11,.04,0x292d36)
 for(const side of [-1,1]){
  box(side*.527,.58,-1.83,.34,.116,.052,0xfff6d9)
  box(side*.535,.59,1.8,.35,.139,.06,-2)
  box(side*.79,belt+.056,-.92,.16,.075,.11,-1)
  box(side*.68,(roof+belt)/2,.14,.048,roof-belt,.08,0x161f2b)
  for(const z of [-1.13,1.13]){
   part(new T.CylinderGeometry(.265,.265,.19,12).rotateZ(Math.PI/2).translate(side*.691,.265,z),0x14161b)
   part(new T.CylinderGeometry(.174,.174,.02,10).rotateZ(Math.PI/2).translate(side*.787,.265,z),0x98a0aa)
  }
 }
 for(const z of [-1.88,1.837])box(0,.45,z,.32,.16,.02,0xfff9e6)
 const geometry=mergeGeometries(parts)
 geometry.setAttribute('state',new T.InstancedBufferAttribute(new Float32Array(limit*2),2))
 const material=new T.MeshPhongMaterial({vertexColors:true,shininess:42,specular:0x424952})
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 state; varying float coverage;\n'+shader.vertexShader.replace('#include <color_vertex>',`
   coverage=state.x;
   vColor=color.r == -1.0 ? instanceColor : (color.r == -2.0 ? vec3(.44+state.y,.005,.008) : color);
  `)
  shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   if(coverage < 1.0 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))) > coverage) discard;
  `)
 }
 const mesh=new T.InstancedMesh(geometry,material,limit)
 mesh.setColorAt(0,new T.Color())
 mesh.frustumCulled=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return mesh
}
