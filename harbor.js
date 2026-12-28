import * as T from 'three'
import {streets,nearest} from './world.js'

export function harbor(scene,rod,box,texture){
 const metal=0x53636b
 for(const {x,z,u,v,d,r,name} of streets){
  if(name!=='国際橋'&&!(name==='万国橋通り'&&z<120&&z>-80))continue
  const pt=(a,l,y)=>new T.Vector3(x+a*u-l*v,y,z+a*v+l*u)
  for(const k of [-1,1]){
   const l=k*(r+.56)
   for(const y of [.36,.64,.94,1.1])rod(pt(0,l,y),pt(d,l,y),y>1?.064:.03,metal)
   for(let i=0;i<d;i+=1.9)rod(pt(i,l,0),pt(i,l,1.12),.061,metal)
   box(...pt(d/2,l,.08).toArray(),d+.12,.24,1.1,0xb3b2af).rotation.y=-Math.atan2(v,u)
  }
 }
 for(const [x,z,title,en] of [[372,-323,'みなとみらい','Minato Mirai'],[112,-630,'国際橋','Kokusai Bridge'],[304,42,'馬車道','Bashamichi'],[-122,-454,'さくら通り','Sakura-dori Ave.']]){
  const {road:{u,v,r},px,pz}=nearest(x,z,true)
  const a=new T.Vector3(px+v*(r+1),0,pz-u*(r+1))
  const top=a.clone().setY(7.15)
  rod(a,top,.115,metal)
  rod(top,top.clone().add(new T.Vector3(-v*(r+3),0,u*(r+3))),.094,metal)
  const map=texture(768,224,c=>{
   c.fillStyle='#104783';c.fillRect(0,0,768,224)
   c.lineWidth=6;c.strokeStyle='white';c.strokeRect(8,8,752,208)
   c.fillStyle='white';c.textAlign='center';c.font='bold 76px sans-serif';c.fillText(title,435,106)
   c.font='46px sans-serif';c.fillText(en,435,178)
   c.font='bold 128px sans-serif';c.fillText('↑',85,153)
  })
  const sign=new T.Mesh(new T.PlaneGeometry(5.5,1.6),new T.MeshBasicMaterial({map}))
  sign.position.set(px-.22*u,6.47,pz-.22*v)
  sign.rotation.y=Math.atan2(-u,-v)
  scene.add(sign)
  box(px,6.47,pz,5.52,1.62,.13,metal).rotation.y=sign.rotation.y
 }
}
