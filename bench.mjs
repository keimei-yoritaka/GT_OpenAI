import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:Number(process.env.DPR||1)})
 p.on('pageerror',console.error)
 p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,220))})
 let loads=0
 p.on('request',r=>{if(r.url().includes('/plateau/'))loads++})
 const start=Date.now()
 await p.route('**/main.js*',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:await response.text()+`
  const gl=renderer.getContext()
  renderer.info.autoReset=false
  const frames=[]
  let prev=performance.now()
  function sample(){
   const now=performance.now()
   frames.push([now-prev,renderer.info.render.calls,renderer.info.render.triangles,cityBusy()])
   prev=now
   renderer.info.reset()
   requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
  window.ready=()=>!cityBusy()
  window.stats=()=>[frames.splice(0),gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),trip]
  window.cruise=()=>{speed=18;keys.ArrowUp=true}
  `})
 })
 await p.goto(process.env.URL||'http://localhost:5173')
 await p.waitForFunction(()=>window.stats&&document.getElementById("source").textContent.endsWith("2024"),null,{timeout:90000})
 async function report(stage){
  const [samples,gpu,trip]=await p.evaluate(()=>window.stats())
  const times=samples.map(s=>s[0]).sort((a,b)=>a-b)
  console.log(stage,{elapsed:Date.now()-start,requests:loads,meters:Math.round(trip),drawCalls:Math.round(samples.reduce((sum,s)=>sum+s[1],0)/samples.length),frames:samples.length,medianMs:times[Math.floor(times.length/2)],p95Ms:times[Math.floor(times.length*.95)],gpu})
  if(stage==='drive'){assert.equal(loads,0);assert.ok(trip>10)}
  loads=0
 }
 await p.waitForFunction(()=>window.ready()&&document.getElementById('source').textContent.includes('2024')&&document.getElementById('trip').textContent.length>0,null,{timeout:90000})
 await p.waitForTimeout(1000);await report('load')
 await p.waitForTimeout(3500);await report('idle')
 await p.evaluate(()=>window.cruise())
 await p.waitForTimeout(5500);await report('drive')
} finally {await b.close()}
