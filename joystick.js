// A single pointer owns both axes. Values are independent so steering never cuts throttle.
export function installJoystick({enabled, blocked, velocity, resetInputs}){
 const zone=document.getElementById('stickZone')
 const stick=document.getElementById('stick')
 const thumb=document.getElementById('thumb')
 const switcher=document.getElementById('controls')
 const input={turn:0,pedal:0,stopOnly:false}
 let pointer=null,originX,originY,radius
 let useStick=true
 try{useStick=localStorage.getItem('yokoControls')!=='buttons'}catch{}
 function mode(){
  document.body.classList.toggle('touchDrive',enabled)
  document.body.classList.toggle('oneFinger',enabled&&useStick)
  switcher.textContent=useStick?'ボタン操作へ':'スティック操作へ'
 }
 mode()
 switcher.onclick=()=>{
  resetInputs()
  useStick=!useStick
  mode()
  try{localStorage.setItem('yokoControls',useStick?'stick':'buttons')}catch{}
 }
 function clear(){
  pointer=null
  input.turn=input.pedal=0
  input.stopOnly=false
  zone.classList.remove('active')
  stick.style.left=stick.style.top=''
  thumb.style.transform=''
 }
 function axis(value,dead){
  const strength=Math.min(1,Math.max(0,(Math.abs(value)-dead)/(1-dead)))
  return Math.sign(value)*strength
 }
 function move(e){
  if(pointer!==e.pointerId)return
  e.preventDefault()
  const dx=(e.clientX-originX)/radius,dy=(originY-e.clientY)/radius
  const length=Math.max(1,Math.hypot(dx,dy))
  thumb.style.transform='translate('+dx*radius/length+'px,'+(-dy*radius/length)+'px)'
  const horizontal=axis(dx,.15)
  input.turn=horizontal*(.35+.65*Math.abs(horizontal))
  const pedal=axis(dy,.12)
  // Holding the brake must not start reversing at a red light.
  if(pedal<0&&input.pedal>=0)input.stopOnly=velocity()>0
  if(pedal>=0)input.stopOnly=false
  input.pedal=pedal
  if(pedal||horizontal)zone.classList.add('learned')
 }
 zone.oncontextmenu=e=>e.preventDefault()
 zone.onpointerdown=e=>{
  if(pointer!==null||blocked()||e.button!==0)return
  e.preventDefault()
  pointer=e.pointerId
  originX=e.clientX;originY=e.clientY
  radius=stick.offsetWidth*.38
  stick.style.left=originX+'px';stick.style.top=originY+'px'
  zone.classList.add('active')
  zone.setPointerCapture(pointer)
 }
 zone.onpointermove=move
 function end(e){if(e.pointerId===pointer)clear()}
 zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=end
 window.addEventListener('resize',clear)
 return {input,clear}
}
