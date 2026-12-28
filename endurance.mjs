import {webkit,chromium} from 'playwright'
import assert from 'node:assert/strict'
const safari=process.env.ENGINE!=='chrome'
const browser=await (safari?webkit:chromium).launch(safari?{}:{channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:2,hasTouch:process.env.TOUCH==="1"})
 p.on('pageerror',console.error)
 p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,180))})
 await p.route('**/main.js*',async r=>{
  const response=await r.fetch()
  await r.fulfill({response,body:await response.text()+`
  let previous=performance.now(),intervals=[]
  function stats(now){
    intervals.push(now-previous); previous=now
    requestAnimationFrame(stats)
  }
  requestAnimationFrame(stats)
  window.snapshot=()=>{
   const samples=intervals.splice(0).sort((a,b)=>a-b)
   const margin=nearest(x,z)?.margin
   return [samples.length,Math.round(samples[Math.floor(samples.length*.95)]),Math.round(speed*3.6),Math.round(trip),margin.toFixed(2),renderer.info.memory.textures,renderer.info.memory.geometries,currentGear(),resolution]
  }
  window.ready=true
  `})
 })
 await p.goto('http://localhost:5173')
 await p.waitForFunction(()=>window.ready&&document.querySelector('#boot').hidden,null,{timeout:60000})
 console.log(await p.evaluate(()=>[navigator.userAgent,window.snapshot()]))
 const b=p.locator('[data-k="ArrowUp"]')
 if(await p.locator('body.oneFinger').count())await p.locator('#controls').click()
 if(!await b.isVisible())await p.addStyleTag({content:'#pad{display:flex;bottom:0;left:0}'})
 const rect=await b.boundingBox()
 assert.ok(rect)
 for(let i=0;i<Number(process.env.RUNS||2);i++){
  await p.keyboard.press('r')
  if(i%2)await p.mouse.down()
  else await p.keyboard.down('ArrowUp')
  for(let j=0;j<6;j++){
   await p.waitForTimeout(2000)
   const s=await p.evaluate(()=>window.snapshot())
   console.log(i,j,...s)
   if(j===1||j===5)assert.ok(s[7]>1,'gear stuck at 1')
  }
  await p.keyboard.up('ArrowUp');await p.mouse.up()
  await p.mouse.move(rect.x+8,rect.y+8)
 }
}finally{await browser.close()}
