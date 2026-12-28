import {surveyed,planted} from './survey.js'
import * as T from 'three'
import {nearest,streets} from './world.js'

export function streetscape(scene,texture,rnd){
 // Alpha cutouts crossed around each trunk keep the canopy light enough for a city.
 const canopy=texture(512,512,c=>{
  function branch(x,y,a,len,width,depth){
   const u=x+Math.sin(a)*len,v=y-Math.cos(a)*len
   c.strokeStyle='#514735';c.lineWidth=width
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
   if(depth){
    for(const j of [-1,0,1])branch(u,v,a*.75+j*(.5+rnd()*.48),len*(.59+rnd()*.25),width*.63,depth-1)
   }else{
    for(let j=0;j<92;j++){
     const r=rnd()**.6*33,t=rnd()*Math.PI*2
     c.fillStyle='hsl('+(74+rnd()*27)+' 40% '+(14+(.8-v/450)*24+rnd()*24)+'%)'
     c.beginPath();c.ellipse(u+Math.cos(t)*r,v+Math.sin(t)*r,2+rnd()*4,1+rnd()*3,t,0,Math.PI*2);c.fill()
    }
   }
  }
  branch(256,512,0,118,13,5)
 })
 const trees=planted.map(([x,z,h])=>{const s=Math.min(1.9,Math.max(.55,h/7.6));return [x,1.18*s,z,rnd()*Math.PI,s]}),poles=[],lights=[],signals=[]
 for(const {x,z,u,v,d,r,name} of streets){
  if(r<3.5||name==='国際橋'||name==='万国橋')continue
  for(let a=11;a<d-7;a+=19)for(const k of [-1,1]){
   let px=x+a*u-k*v*(r+1.7),pz=z+a*v+k*u*(r+1.7)
   if(surveyed(px,pz)||surveyed(x+u*a,z+v*a)||nearest(px,pz)?.margin>-.95)continue
   if(rnd()>.68){poles.push([px,3.35,pz]);lights.push([px,6.76,pz])}
   else trees.push([px,1.18,pz,rnd()*Math.PI,.85+.4*rnd()])
  }
  if(!surveyed(x+(d-8)*u,z+(d-8)*v)&&d>40&&name&&nearest(x+(d+2)*u,z+(d+2)*v)?.road.name!==name){
   const px=x+(d-8)*u+v*(r+.59),pz=z+(d-8)*v-u*(r+.59)
   if(nearest(px,pz)?.margin<0)signals.push([px,pz,u,v])
  }
 }
 function scatter(geometry,material,points){
  const groups=new Map()
  for(const p of points){
   const k=Math.floor(p[0]/250)*100+Math.floor(p[2]/250)
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(p)
  }
  for(const group of groups.values()){
   const obj=new T.InstancedMesh(geometry,material,group.length)
   group.forEach(([x,y,z,a=0,s=1],i)=>obj.setMatrixAt(i,new T.Matrix4().makeRotationY(a).scale(new T.Vector3(s,s,s)).setPosition(x,y,z)))
   obj.castShadow=true;obj.receiveShadow=true;obj.computeBoundingSphere();scene.add(obj)
  }
 }
 const metal=new T.MeshLambertMaterial({color:0x454951})
 scatter(new T.CylinderGeometry(.09,.16,3,7),new T.MeshLambertMaterial({color:0x574833}),trees)
 scatter(new T.PlaneGeometry(6.8,5.5),new T.MeshLambertMaterial({map:canopy,alphaTest:.42,side:T.DoubleSide}),trees.flatMap(([x,y,z,a,s])=>[0,1,2].map(k=>[x,4.9*s,z,a+k*Math.PI/3,s])))
 scatter(new T.CylinderGeometry(.07,.11,7,6),metal,poles)
 scatter(new T.SphereGeometry(.25,8,5),new T.MeshBasicMaterial({color:0xfff4cf}),lights)
 scatter(new T.CylinderGeometry(.095,.13,6.3,8),metal,signals.map(([x,z])=>[x,3,z]))
 const fixture=(geo,m,l,y)=>scatter(geo,m,signals.map(([x,z,u,v])=>[x-l*v,y,z+l*u,Math.atan2(-u,-v)]))
 fixture(new T.BoxGeometry(3.4,.09,.1),metal,1.65,5.8)
 fixture(new T.BoxGeometry(1.4,.52,.22),metal,2.7,5.54)
 for(let i=0;i<3;i++)fixture(new T.SphereGeometry(.165,10,8),new T.MeshBasicMaterial({color:i===0?0x00ffac:0x14191f}),2.28+i*.42,5.54)
}
