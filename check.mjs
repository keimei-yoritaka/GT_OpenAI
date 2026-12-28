import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text())})
 p.on('console',m=>console.log(m.text().slice(0,150)))
 await p.route('**/main.js*',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:await response.text()+`
  window.curbTest=()=>{
    const saved=start
    let worst=0,gearAt12=0
    for(const button of document.querySelectorAll('[data-place]')){
      start=button.dataset.place.split(',').map(Number)
      reset()
      keys.ArrowUp=true
      for(let i=0;i<3000;i++){
        const before=angle
        drive(.01)
        if(start[0]===557&&i===1199)gearAt12=currentGear()
        worst=Math.max(worst,Math.abs(angle-before))
      }
    }
    start=saved;reset()
    return {worst,gearAt12}
  }
  window.turnTest=side=>{
    reset()
    angle=1.98
    x=-524.96-Math.sin(angle)*6.15
    z=425.06+Math.cos(angle)*6.15
    speed=6
    keys={ArrowRight:side===1,ArrowLeft:side===-1}
    for(let i=0;i<470;i++){
      if(i===160)keys={}
      speed=6
      drive(.01)
    }
    return window.state()
  }
  window.jump=(a,b,flip)=>{start=[a,b];reset();if(flip)turnAround()}
  window.features=()=>({
    detail:scene.children.some(o=>o.userData.lod3>0),
    equipment:scene.children.some(o=>o.name.startsWith('PLATEAU streets')&&o.visible),
    imagery:!!scene.getObjectByName('GSI orthophoto'),
    reflections:red.envMap.isCubeTexture&&scene.children.some(o=>o.isWater)
  })
  window.state=()=>[x,z,angle,trip,nearest(x,z).road.name]
  `})
 })
 await p.goto('http://localhost:5173')
 await p.waitForFunction(()=>window.state&&document.querySelector('#trip').textContent)
 await p.waitForFunction(()=>document.getElementById('source').textContent==='PLATEAU 横浜市 2024',{},{timeout:60000})
 await p.waitForSelector('#boot',{state:'hidden'})
 const lateRequests=[]
 p.on('request',r=>{if(/\/(plateau|ortho)\//.test(r.url()))lateRequests.push(r.url())})
 const state=()=>p.evaluate(()=>window.state())
 console.log(await state())
 await p.waitForFunction(()=>Object.values(window.features()).every(Boolean))
 console.log(await p.evaluate(()=>window.features()))
 await p.screenshot({path:'preview.png'})
 await p.keyboard.down('ArrowUp')
 await p.waitForFunction(()=>window.state()[3]>5)
 await p.keyboard.up('ArrowUp')
 await p.keyboard.press('m')
 await p.waitForSelector('#hint')
 await p.screenshot({path:'/private/tmp/yokomap.png'})
 const rect=await p.locator('#map').boundingBox()
 await p.mouse.click(rect.x+rect.width*.56,rect.y+rect.height*.59)
 console.log(await state())
 assert.ok((await state())[1]>200)
 const angle=(await state())[2]
 await p.keyboard.press('u')
 assert.ok(Math.abs((await state())[2]-angle)>3)
 await p.keyboard.press('r')
 assert.equal((await state())[3],0)
 if(process.env.VISTAS)for(const [i,pos] of [[178,-482,0],[73,-688,0],[55,194,0],[180,697,0],[152,288,0],[663,574,1]].entries()){
  await p.evaluate(args=>window.jump(...args),pos);await p.waitForTimeout(500)
  await p.waitForFunction(()=>document.getElementById("source").textContent.endsWith("2024"))
  await p.screenshot({path:"/private/tmp/vista"+i+".jpg"})
 }
 await p.keyboard.press("m")
 await p.getByRole("button",{name:"国際橋"}).click()
 assert.equal((await state())[4],"国際橋")
 const curb=await p.evaluate(()=>window.curbTest())
 console.log(curb)
 assert.ok(curb.worst>0&&curb.worst<=.012001)
 assert.ok(curb.gearAt12>1)
 const results=await p.evaluate(()=>[-1,0,1].map(window.turnTest))
 console.log(results)
 assert.deepEqual(lateRequests,[])
 assert.deepEqual(errors,[])
 assert.deepEqual(results.map(r=>r[4]),['野毛仲通り','野毛本通り','野毛の仲みち'])
}finally{await browser.close()}
