import * as T from 'three'
import {Water} from 'three/addons/objects/Water.js'

export function reflections(scene,renderer,sky,sun,car,paint,waterMesh,texture){
 const normal=texture(256,256,c=>{
  const image=c.createImageData(256,256)
  for(let i=0;i<256;i++)for(let j=0;j<256;j++){
   const a=i*Math.PI/128,b=j*Math.PI/128
   const ripple=Math.sin(8*a+17*b+Math.sin(7*a+22*b)*2)+.7*Math.cos(29*a-33*b)
   image.data.set([128+11*ripple,128+13*Math.cos(21*b+4*a+2*ripple),254,255],(i*256+j)*4)
  }
  c.putImageData(image,0,0)
 })
 normal.colorSpace=T.NoColorSpace
 const geo=waterMesh.geometry
 geo.translate(0,.07,0);geo.rotateX(Math.PI/2)
 const water=new Water(geo,{waterNormals:normal,textureWidth:384,textureHeight:240,
  sunDirection:sun.position.clone().normalize(),waterColor:0x105567,distortionScale:2.6,fog:true,side:T.DoubleSide})
 water.material.uniforms.size.value=3.3
 water.material.fragmentShader=water.material.fragmentShader.replace('vec3 outgoingLight = albedo;', 'vec3 outgoingLight = albedo*vec3(.46,.83,.98)+vec3(.0,.038,.055);')
 water.rotation.x=-Math.PI/2;water.position.y=-.07
 waterMesh.removeFromParent();waterMesh.material.dispose();scene.add(water)
 // Render only the skyline and nearby architecture into the paint probe.
 const cube=new T.WebGLCubeRenderTarget(96)
 const probe=new T.CubeCamera(.3,650,cube)
 probe.layers.set(1);sky.layers.enable(1);sun.layers.enable(1)
 scene.children.filter(o=>o.isHemisphereLight).forEach(o=>o.layers.enable(1))
 paint.envMap=cube.texture;paint.reflectivity=.105;paint.needsUpdate=true
 const last=new T.Vector3(Infinity,0,0)
 let lastProbe=-Infinity,waterTime=-Infinity,lastYaw=0,face=0,remaining=0
 const renderMirror=water.onBeforeRender
 water.onBeforeRender=function(r,s,c,...rest){
  if(c!==camera||time-waterTime<95&&Math.abs(lastYaw-car.rotation.y)<.075)return
  waterTime=time;lastYaw=car.rotation.y
  renderMirror.call(this,r,s,c,...rest)
 }
 let camera,time
 return (now,cam)=>{
  time=now;camera=cam
  water.material.uniforms.time.value=now*.00055
  const delta=last.distanceToSquared(car.position)
  if(!remaining&&delta>16){
   probe.position.copy(car.position);probe.position.y=1.05
   last.copy(car.position)
   if(delta>2500){
    probe.update(renderer,scene)
    return
   }
   remaining=6
   probe.updateMatrixWorld()
  }
  // A cube camera normally renders the city six extra times in one frame.
  if(remaining&&now-lastProbe>24){
   renderer.setRenderTarget(cube,face)
   renderer.render(scene,probe.children[face])
   renderer.setRenderTarget(null)
   face=(face+1)%6;remaining--;lastProbe=now
  }
 }
}
