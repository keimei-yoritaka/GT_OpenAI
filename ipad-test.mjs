import {webkit,devices} from 'playwright'
import assert from 'node:assert/strict'
const b=await webkit.launch()
try{
 const p=await b.newPage({...devices['iPad Pro 11 landscape']})
 const errors=[],requests=[]
 p.on('request',r=>requests.push(r.url()))
 if(process.env.FAIL)await p.route('**/mobile/buildings-0.bin',r=>r.fulfill({status:503,body:'unavailable'}))
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,300))})
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())})
 if(process.env.LEGACY)await p.addInitScript(()=>{window.DecompressionStream=undefined;window.createImageBitmap=undefined})
 const start=Date.now()
 await p.goto(process.env.URL||'https://keimei-yoritaka.github.io/GT_OpenAI/')
 console.log(await p.evaluate(()=>[navigator.userAgent,navigator.maxTouchPoints,typeof DecompressionStream,innerWidth,innerHeight]))
 await p.waitForFunction(()=>document.querySelector('#boot')?.hidden||document.querySelector('#boot button'),null,{timeout:120000})
 console.log('boot',Date.now()-start,await p.locator('#boot').innerText())
 if(process.env.FAIL){
  assert.match(await p.locator('#boot').innerText(),/HTTP 503/)
  assert.equal(requests.filter(r=>r.endsWith('buildings-0.bin')).length,3)
  await p.getByRole('button',{name:/軽量版/}).tap()
  await p.waitForSelector('#boot[hidden]',{state:'attached'})
 }else{
  assert.equal(requests.filter(r=>r.includes('/mobile/buildings-')).length,17)
  assert.equal(requests.some(r=>r.includes('drive.pack')),false)
 }
 assert.ok(await p.locator('#boot').isHidden())
 const pad=p.locator('[data-k=ArrowUp]')
 await pad.waitFor({state:'visible',timeout:5000})
 const r=await pad.boundingBox()
 await p.mouse.move(r.x+r.width/2,r.y+r.height/2)
 await p.mouse.down()
 await p.waitForFunction(()=>parseFloat(document.querySelector('#trip').textContent)>.01)
 await p.mouse.up()
 console.log(await p.locator('section').innerText())
 await p.locator('#full').tap()
 await p.getByRole('button',{name:'国際橋'}).tap()
 await p.waitForFunction(()=>document.querySelector('#street').textContent==='国際橋')
 console.log(await p.locator('section').innerText())
 assert.deepEqual(errors,[])
}finally{await b.close()}
