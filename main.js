import {traffic} from './traffic.js'
import {installJoystick} from './joystick.js'
import {mobile,lite} from './assets.js'
import {preloadSurvey,updateSurvey,aerial} from './survey.js'
import {reflections} from './reflections.js'
import {harbor} from "./harbor.js"
import {preloadCity,updateCity,cityBusy} from './plateau.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const $=id=>document.getElementById(id), V=(...a)=>new T.Vector3(...a),pi=Math.PI
const webkit=/AppleWebKit/.test(navigator.userAgent)&&!/(Chrome|Chromium|Edg)\//.test(navigator.userAgent)
let resolution=1
const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.1,640),renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:!mobile})
function resize(){renderer.setPixelRatio(resolution*Math.min(devicePixelRatio,webkit?1:1.25,Math.sqrt((mobile?850000:webkit?1400000:2100000)/(innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
onresize=resize;resize()
scene.fog=new T.FogExp2(0xc0d5e7,.00175)
scene.add(new T.HemisphereLight(0xfffbff,0xb7c4d2,1.67))
let sun=new T.DirectionalLight(0xffefd7,2.58);sun.position.set(5,7,-4);scene.add(sun)
const sky=new T.Mesh(new T.SphereGeometry(600,48,32),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;void main(){vec3 d=normalize(v);float h=max(d.y,0.);float s=distance(d,normalize(vec3(.47,.16,-1.)));vec3 c=mix(vec3(.73,.86,1.),vec3(.14,.43,.84),smoothstep(.0,.39,h));c=mix(c,vec3(.035,.17,.47),smoothstep(.31,.85,h));c+=vec3(1.,.54,.21)*(.017/(.035+s)+1.-smoothstep(.031,.033,s));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}))
scene.add(sky)
let seed=42
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function texture(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}
const lit=(color,opts)=>new T.MeshStandardMaterial({color,...opts}),flat=(color,opts)=>new T.MeshBasicMaterial({color,...opts})
const mats=new Map(),city=new T.Group();scene.add(city)
function mesh(g,m,x=0,y=0,z=0,p=city){if(!m.isMaterial){if(!mats.has(m))mats.set(m,lit(m));m=mats.get(m)}let o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o}
const box=(x,y,z,w,h,d,m,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p)
function rod(a,b,r,m,p,n=8){let v=b.clone().sub(a),o=mesh(new T.CylinderGeometry(r,r,v.length(),n),m,...a.clone().lerp(b,.5).toArray(),p);o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return o}
let asphalt=texture(1024,1024,c=>{for(let x=0;x<1024;x++){for(let y=0;y<1024;y++){let v=66+rnd()*39+1.3*Math.sin(x*.044);c.fillStyle='rgb('+v+','+(v+2)+','+(v+9)+')';c.fillRect(x,y,1,1)}}})
const white=0xfaf6e8,steel=0x424d59,light=flat(0xfff5cc)
function facade(base,windowColor){return lit(0xffffff,{map:texture(512,1024,c=>{c.fillStyle=base;c.fillRect(0,0,512,1024);for(let i=0;i<16;i++)for(let j=0;j<32;j++){c.fillStyle=rnd()<.13?'#ffdc97':windowColor;c.globalAlpha=.55+rnd()*.45;c.fillRect(i*32+2,j*32+3,28,23)}})})}
let glass=[facade('#97a6af','#334e6a'),facade('#516379','#18324c'),facade('#dac6b7','#596270')],brick=facade('#a74f38','#431f1d')
import {build,data,nearest,streets} from './world.js'
const waterMesh=build(scene,{surface:lit(0xffffff,{map:asphalt}),water:lit(0x428293),parks:lit(0x738c52),roof:lit(0x96928e),white:lit(white),yellow:lit(0xffbd3b),curb:lit(0xbbb6a8),glass,brick})
box(0,-.64,0,5800,1,5800,0x838382)
const ortho=lite?null:await aerial(scene,texture)
if(lite)$('source').textContent='軽量版 · OSM'
let wheel=new T.Group();wheel.position.set(160,57,-429);wheel.scale.setScalar(1.48);wheel.rotation.y=-.58;city.add(wheel)
for(let k of [-1,1]){
for(let x of [-17,17])rod(V(x,-42,k*8),V(0,0,k*3),1,white,wheel)
for(let r of [13,32,34])mesh(new T.TorusGeometry(r,.29,6,96),0xe55b3c,0,0,k*2,wheel)
for(let j=0;j<56;j++){let a=j*pi/28,x=Math.cos(a)*34,y=Math.sin(a)*34
rod(V(0,0,k*2),V(x,y,k*2),.082,white,wheel)
if(k===1) {box(x,y,0,2.3,2.6,3,[0xd83734,0x176e98,0xf99627][j%3],wheel);box(x,y+.3,0,2.4,1.2,3.1,steel,wheel)}}}
mesh(new T.CircleGeometry(6,48),0x243146,0,0,3,wheel)
harbor(scene,rod,box,texture)
// Batch static geometry by material.
city.updateMatrixWorld()
let groups=new Map()
city.traverse(o=>{if(o.isMesh){let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;g.applyMatrix4(o.matrixWorld);if(!groups.has(o.material))groups.set(o.material,[]);groups.get(o.material).push(g)}})
city.clear()
for(let [m,gs] of groups)mesh(mergeGeometries(gs),m).receiveShadow=true
groups.clear()
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const carScale=.8,carHalfWidth=.91*carScale
const car=new T.Group();car.scale.setScalar(carScale);scene.add(car)
const red=new T.MeshPhongMaterial({color:0xd20212,specular:0xffb8a2,shininess:82,combine:T.MixOperation})
const black=0x101116,chrome=0xbac0cb,brake=flat(0xff2e1a)
function round(x,y,z,w,h,d,r,m){return mesh(new RoundedBoxGeometry(w,h,d,5,r),m,x,y,z,car)}
round(0,.485,0,1.78,.55,3.92,.24,red)
round(0,.707,-.06,1.79,.32,3.82,.16,red)
round(0,.84,1.25,1.69,.22,1.29,.105,red)
round(0,.93,1.78,1.48,.065,.22,.03,red)
round(0,.785,.06,1.53,.27,1.56,.12,black)
round(0,.31,1.79,1.62,.25,.33,.12,black)
round(0,.48,1.935,.65,.27,.06,.03,0x690614)
let plate=flat(0xffffff,{map:texture(512,220,c=>{c.fillStyle='#121622';c.fillRect(0,0,512,220);c.fillStyle='white';c.font='italic bold 78px Arial';c.fillText('Roadster',77,139)})})
mesh(new T.PlaneGeometry(.49,.195),plate,0,.483,1.969,car)
const ring=(x,y,z,r,t,m)=>mesh(new T.TorusGeometry(r,t,12,48),m,x,y,z,car)
ring(0,.756,1.922,.057,.008,chrome).scale.y=.78
for(let k of [-1,1]){
rod(V(0,.74,1.93),V(k*.05,.78,1.93),.008,chrome,car)
round(k*.62,.757,1.843,.49,.173,.13,.06,0x260e16).rotation.z=k*.1
round(k*.739,.77,1.908,.218,.04,.018,.009,brake).rotation.z=k*.16
ring(k*.542,.754,1.915,.095,.023,black)
ring(k*.542,.754,1.929,.073,.014,brake)
ring(k*.542,.754,1.927,.048,.01,0x9f1720)
round(k*.674,.4,1.908,.187,.029,.021,.01,brake)
round(k*.41,.992,.56,.405,.55,.204,.1,black).rotation.x=.16
round(k*.41,1.115,.73,.29,.335,.119,.059,steel)
round(k*.41,1.107,.768,.217,.265,.07,.035,black)
rod(V(k*.8,.856,-.75),V(k*.689,1.328,-.337),.035,black,car)
rod(V(k*.82,.847,-.47),V(k*1,.95,-.45),.035,black,car)
round(k*1,.97,-.45,.26,.117,.17,.058,red)
round(k*1,.97,-.378,.21,.083,.03,.015,steel)
for(let z of [-1.22,1.22]){
rod(V(k*.68,.335,z),V(k*.923,.335,z),.333,black,car,40)
rod(V(k*.92,.335,z),V(k*.93,.335,z),.228,steel,car,40)
for(let j=0;j<10;j++)rod(V(k*.935,.335,z),V(k*.935,.335+.22*Math.cos(j*pi/5),z+.22*Math.sin(j*pi/5)),.017,chrome,car)
}
}
for(let x of [.49,.605]){ring(x,.239,1.974,.05,.009,chrome);rod(V(x,.239,1.8),V(x,.239,1.975),.046,black,car,24)}
round(0,1.323,-.336,1.432,.069,.08,.033,black)
round(0,.967,1.22,.5,.024,.05,.01,brake)
mesh(new T.PlaneGeometry(1.45,.62),flat(0x739aaa,{transparent:true,opacity:.38,side:T.DoubleSide}),0,1.098,-.541,car).rotation.x=.73
mesh(new T.PlaneGeometry(3.55,6),flat(0x090512,{transparent:true,map:texture(256,256,c=>{c.filter='blur(12px)';c.fillRect(51,42,154,176)})}),-.12,.035/carScale,.13,car).rotation.x=-pi/2
import {streetscape} from './streetscape.js'
streetscape(scene,texture,rnd)
renderer.shadowMap.enabled=!lite
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.type=T.PCFShadowMap
sun.castShadow=true;scene.add(sun.target)
Object.assign(sun.shadow.camera,{left:-72,right:72,top:72,bottom:-72,near:1,far:520})
sun.shadow.mapSize.setScalar(mobile?512:1024)
sun.shadow.bias=-.00008;sun.shadow.normalBias=.04
car.traverse(o=>{if(o.isMesh && !o.material.transparent){o.receiveShadow=true}})
let x,z,speed=0,steer=0,angle=0,trip=0,paused=false,view=0,keys={},expanded=false
const clamp=T.MathUtils.clamp
const fingers=new Map()
const touchDrive=mobile||navigator.maxTouchPoints>0
const stick=installJoystick({
 enabled:touchDrive,
 blocked:()=>paused||expanded||!$('boot').hidden,
 velocity:()=>speed,
 resetInputs:clearInput
})
const fleet=new URLSearchParams(location.search).get('traffic')==='0'?null:traffic(scene,data.roads,mobile)
let start=[557,531]
function reset(){
 const {road,px,pz}=nearest(...start,true)
 x=px;z=pz;angle=Math.atan2(road.u,-road.v)
 speed=steer=trip=0
 fleet?.reset(x,z,angle)
 clearInput()
}
reset()
const bar=document.querySelector('#boot progress')
function progress(value,label){
 bar.value=Math.round(value)
 $('loading').textContent=(mobile&&!lite?'モバイル版 · ':'')+label+'　'+bar.value+'%'
}
progress(10,'道路設備を展開中')
await preloadSurvey(scene,n=>progress(10+15*n,'道路設備を展開中'))
progress(25,'建物を展開中')
await preloadCity(scene,renderer,n=>progress(25+70*n,'建物を展開中'))
progress(96,'描画を準備中')

function clearInput(){keys={};fingers.clear();stick.clear()}
function pressed(code){
 if(keys[code])return true
 for(const key of fingers.values())if(key===code)return true
 return false
}
function turnAround(){clearInput();angle+=pi;speed=steer=0}
function toggle(){clearInput();paused=!paused;$('pause').textContent=paused?'▶':'Ⅱ';$('msg').innerHTML=paused?'<span>PAUSED</span>':''}
$('cam').onclick=()=>view=(view+1)%3
$('pause').onclick=toggle
onkeydown=e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
 if(e.code.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 keys[e.code]=true
if(e.code==='KeyC')$('cam').click()
if(e.code==='KeyM'||(expanded&&e.code==='Escape')){openMap();return}
if(expanded)return
if(e.code==='KeyU')turnAround()
if(e.code==='KeyR'){if(paused)toggle();reset()}
if(['Escape','KeyP','Space'].includes(e.code)){e.preventDefault();toggle()}}
onkeyup=e=>keys[e.code]=false
function suspendDrive(){
 if(!paused&&!expanded&&speed)toggle()
 else clearInput()
}
window.addEventListener('blur',()=>{
 // A visible touch page can lose focus without losing the captured pointer.
 if(touchDrive&&!document.hidden){keys={};return}
 suspendDrive()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendDrive()})
window.addEventListener('pagehide',suspendDrive)
for(const button of document.querySelectorAll('[data-k]')){
 button.oncontextmenu=e=>e.preventDefault()
 button.onpointerdown=e=>{
  e.preventDefault()
  fingers.set(e.pointerId,button.dataset.k)
  if(button.setPointerCapture)button.setPointerCapture(e.pointerId)
 }
 button.onlostpointercapture=e=>fingers.delete(e.pointerId)
}
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>fingers.delete(e.pointerId))
let ctx,gain,osc
$('sound').onclick=()=>{if(!ctx){ctx=new AudioContext();gain=ctx.createGain();gain.gain.value=0;osc=ctx.createOscillator();osc.type='triangle';osc.connect(gain).connect(ctx.destination);osc.start()}let on=$('sound').textContent==='音 OFF';$('sound').textContent=on?'音 ON':'音 OFF';gain.gain.setTargetAtTime(on?.13:0,ctx.currentTime,.04)}
function drive(dt){
const {pedal,turn:analog,stopOnly}=stick.input
const gas=pressed('ArrowUp')||keys.KeyW?1:Math.max(0,pedal)
const down=pressed('ArrowDown')||keys.KeyS?1:Math.max(0,-pedal)
const turn=clamp(analog+Number(!!(pressed('ArrowRight')||keys.KeyD))-Number(!!(pressed('ArrowLeft')||keys.KeyA)),-1,1)
steer+=(turn-steer)*(1-Math.exp(-dt*7))
speed+=dt*((gas?gas*(speed<0?12:7.6):down?down*(speed>0?-13:-4):0)-.002*speed*Math.abs(speed))
if(stopOnly&&down&&speed<0)speed=0
if(!gas&&!down)speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-dt*1.35)
speed=clamp(speed,-9,58)
// Free heading, with speed-sensitive steering and a soft curb response.
angle+=steer*dt*speed/(4.2+.055*speed*speed)
let nx=x+Math.sin(angle)*speed*dt,nz=z-Math.cos(angle)*speed*dt
const hit=nearest(nx,nz)
if(hit&&hit.margin<carHalfWidth){
 const outwardX=(nx-hit.px)/hit.dist,outwardZ=(nz-hit.pz)/hit.dist
 const correction=carHalfWidth-hit.margin
 nx-=outwardX*correction;nz-=outwardZ*correction
 // Remove the velocity into the curb, retaining motion along the road.
 // A shallow scrape must not apply a full collision penalty every physics step.
 const sign=Math.sign(speed)
 const vx=Math.sin(angle)*sign,vz=-Math.cos(angle)*sign
 const impact=clamp(vx*outwardX+vz*outwardZ,0,1)
 if(impact>0){
  const tangent=Math.sqrt(1-impact*impact)
  if(tangent>.35){
   const tx=(vx-impact*outwardX)/tangent,tz=(vz-impact*outwardZ)/tangent
   // Rotate into the slide gradually, including across the -π/π boundary.
   // The chase camera follows this heading directly.
   const target=Math.atan2(sign*(tx-.025*outwardX),-sign*(tz-.025*outwardZ))
   const delta=Math.atan2(Math.sin(target-angle),Math.cos(target-angle))
   const step=Math.min(Math.abs(delta),dt*1.2)
   angle+=Math.sign(delta)*step
   // Charge only for the part of the impact resolved in this step.
   speed*=tangent/Math.cos(Math.max(0,Math.asin(impact)-step))
  }else speed*=Math.exp(-dt*9)
 }
}
if(hit){trip+=Math.hypot(x-nx,z-nz);x=nx;z=nz}
brake.color.set(down?0xffdf98:0xff2717)
}
const atlas=document.createElement('canvas')
const mapRatio=mobile?.375:webkit?.5:1
atlas.width=2800*mapRatio;atlas.height=3300*mapRatio
const pen=atlas.getContext('2d')
pen.scale(mapRatio,mapRatio);pen.translate(1400,1650)
pen.fillStyle='#172637';pen.fillRect(-1400,-1650,2800,3300)
function trace(points){points.forEach(([px,pz],i)=>i?pen.lineTo(px,pz):pen.moveTo(px,pz))}
for(const [layer,color] of [[data.water,'#165575'],[data.parks,'#36605b'],[data.surface,'#b3c3cf']]){
 pen.fillStyle=color
 for(const rings of layer){pen.beginPath();rings.forEach(trace);pen.fill('evenodd')}
}
pen.globalAlpha=.45
if(ortho)pen.drawImage(ortho.canvas,ortho.x,ortho.z,ortho.w,ortho.h)
pen.globalAlpha=1
pen.lineCap='round'
for(const [path,r,name] of data.roads){
 pen.strokeStyle=name?'#fff5db':'#b3c3cf';pen.lineWidth=Math.max(8,2*r)
 pen.beginPath();trace(path);pen.stroke()
}
const labels=[[-466,-1050,'みなとみらい'],[-325,-345,'ランドマークタワー'],[160,-429,'観覧車'],[727,-96,'赤レンガ倉庫'],[-467,49,'桜木町'],[181,285,'馬車道'],[121,799,'関内'],[529,842,'横浜公園'],[1060,264,'山下公園']]
const map=$('map')
function openMap(){
 expanded=!expanded;clearInput()
 $('full').textContent=expanded?'地図を閉じる M':'地図 M'
 document.body.classList.toggle('expanded',expanded)
 map.width=expanded?1120:500;map.height=expanded?1320:390
}
$('full').onclick=openMap
for(const button of document.querySelectorAll('[data-place]')){
 button.onclick=()=>{
  start=button.dataset.place.split(',').map(Number)
  openMap();reset();if(paused)toggle()
 }
}
$('flip').onclick=turnAround
map.onclick=e=>{
 if(!expanded)return openMap()
 const rect=map.getBoundingClientRect()
 start=[((e.clientX-rect.left)/rect.width-.5)*2800,((e.clientY-rect.top)/rect.height-.5)*3300]
 openMap();reset();if(paused)toggle()
}
function currentGear(){
 const km=Math.abs(speed)*3.6
 return km>195?6:km>161?5:km>121?4:km>83?3:km>48?2:1
}
function hud(){
 const road=nearest(x,z)?.road
 const street=road?.name||'市街地',distance=(trip/1000).toFixed(2)+' km'
 if($('street').textContent!==street)$('street').textContent=street
 if($('trip').textContent!==distance)$('trip').textContent=distance
 let c=map.getContext('2d'),scale=expanded?.4:.88
 c.fillStyle='#172637';c.fillRect(0,0,map.width,map.height)
 c.save()
 c.translate(map.width/2,map.height/2)
 if(!expanded)c.rotate(-angle)
 c.scale(scale,scale)
 if(!expanded)c.translate(-x,-z)
 if(expanded)c.drawImage(atlas,-1400,-1650,2800,3300)
 else c.drawImage(atlas,(x+1030)*mapRatio,(z+1280)*mapRatio,740*mapRatio,740*mapRatio,x-370,z-370,740,740)
 for(let [px,pz,name] of labels){
  c.save();c.translate(px,pz);if(!expanded)c.rotate(angle)
  c.font='bold '+(expanded?48:26)+'px sans-serif';c.fillStyle='white';c.textAlign='center'
  c.lineWidth=expanded?13:7;c.strokeStyle='#152434';c.strokeText(name,0,0);c.fillText(name,0,0);c.restore()
 }
 c.translate(x,z);c.rotate(angle);c.scale(1/scale,1/scale)
 c.beginPath();c.moveTo(0,-23);c.lineTo(-15,16);c.lineTo(0,10);c.lineTo(15,16);c.closePath();c.fillStyle='#ff3929';c.fill();c.lineWidth=3;c.strokeStyle='white';c.stroke();c.restore()
c=$('dash').getContext('2d');c.clearRect(0,0,600,490);c.save();c.translate(308,273)
let km=Math.abs(speed)*3.6,gear=currentGear(),rpm=km/[0,54,90,130,172,210,245][gear]*7+.9
if(osc){
 const freq=(paused||expanded)?0:rpm*32
 if(Math.abs(osc.frequency.value-freq)>.3){
  osc.frequency.cancelScheduledValues(ctx.currentTime)
  osc.frequency.setTargetAtTime(freq,ctx.currentTime,.07)
 }
}
let arc=(a,b,col,w,r=225)=>{c.beginPath();c.arc(0,0,r,pi*(.8+a*.175),pi*(.8+b*.175));c.strokeStyle=col;c.lineWidth=w;c.stroke()}
arc(0,8,'#121c2aa8',43,211);arc(0,8,'#ffffff88',7);arc(6.8,8,'#ff4535',10);arc(0,rpm,'white',11)
function label(t,x,y,size,col='white'){c.fillStyle=col;c.textAlign='center';c.font='italic bold '+size+'px Arial';c.fillText(t,x,y)}
for(let i=0;i<=40;i++){let a=pi*(.8+i*.035);arc(i/5,i/5+.012,'white',i%5?9:22,205);if(i%5===0)label(i/5,166*Math.cos(a),166*Math.sin(a)+9,25)}
label(speed<0?'R':gear,0,-53,60,'#ff4839');label(Math.round(km),-6,61,132);label('km/h',0,104,32);label('×1000 RPM',0,157,21);c.restore()
}
// A tiny offscreen pass uploads static vertex buffers across the entire area before driving.
if(!mobile){
const warmTarget=new T.WebGLRenderTarget(4,4)
const culled=[]
scene.traverse(o=>{if(o.isMesh&&o.frustumCulled){culled.push(o);o.frustumCulled=false}})
renderer.setRenderTarget(warmTarget)
renderer.render(scene,camera)
renderer.setRenderTarget(null)
warmTarget.dispose()
for(const o of culled)o.frustumCulled=true
}
const reflect=reflections(scene,renderer,sky,sun,car,red,waterMesh,texture)
let last=performance.now(),lastHud=-Infinity,first=true
// Ease GPU load if the browser consistently misses frames. Avoid oscillating on individual stalls.
let samples=0,elapsed=0,lastDraw=0,previousView=-1
function frame(now){
 const ms=Math.max(0,now-last)
 let dt=Math.min(.25,ms/1000);last=now
 if(!first&&!paused&&!expanded&&speed&&ms>0&&ms<500){
  samples++;elapsed+=ms
  if(elapsed>=2500){
   if(elapsed/samples>26&&resolution>.65){resolution=Math.max(.65,resolution-.15);resize()}
   samples=elapsed=0
  }
 }
if(!paused&&!expanded){
 const elapsedSeconds=dt
 while(dt>0){drive(Math.min(dt,.01));dt-=.01}
 fleet?.update(elapsedSeconds,x,z,angle,speed)
}
const stationary=car.position.x===x&&car.position.z===z&&car.rotation.y===-angle&&view===previousView
 if(now-lastHud>=30||first){hud();lastHud=now}
 if(!first&&stationary&&now-lastDraw<(paused||expanded?500:fleet?30:95)){
  requestAnimationFrame(frame);return
 }
 lastDraw=now;previousView=view
 car.position.set(x,0,z);car.rotation.y=-angle;car.visible=view!==2
let d=[5.94,8.6,-.95][view],y=[2.43,3.75,1.15][view]
camera.position.set(x-d*Math.sin(angle),y,z+d*Math.cos(angle))
camera.lookAt(x+17*Math.sin(angle),view===2?.38:-.24,z-17*Math.cos(angle));sky.position.copy(camera.position)

updateCity(scene,car.position)
updateSurvey(scene,car.position)
reflect(now,camera)
if(sun.target.position.distanceToSquared(car.position)>144||first){
 sun.target.position.copy(car.position)
 sun.position.copy(sun.target.position).add(V(160,290,-125))
 renderer.shadowMap.needsUpdate=true
}
renderer.render(scene,camera)
if(first){first=false;if(!$('boot').querySelector('button'))$('boot').hidden=true;last=performance.now()}
requestAnimationFrame(frame)}
requestAnimationFrame(frame)
