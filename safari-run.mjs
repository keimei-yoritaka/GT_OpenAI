// Run a local Safari test without changing WebDriver settings.
import {createServer} from 'vite'
import {execFile} from 'node:child_process'
import {randomUUID} from 'node:crypto'
const token=randomUUID()
const server=await createServer({server:{host:'127.0.0.1',port:52319,hmr:false},plugins:[{
 name:'local-endurance',
 configureServer(s){
  s.middlewares.use('/'+token,(req,res)=>{
   if(req.method!=='POST'){res.end();return}
   let log=''
   req.on('data',s=>{if(log.length<1000)log+=s})
   req.on('end',()=>{
    console.log(log.slice(0,1000))
    res.end()
    if(log.startsWith('done'))setTimeout(()=>process.exit(0),1500)
   })
  })
 },
 transform(code,id){
  if(!id.endsWith('/main.js'))return
  return code+`
  if(location.hash==='#test'){
   const report=msg=>fetch('/${token}',{method:'POST',body:msg})
   const samples=[]
   await report('Start '+navigator.userAgent+' '+innerWidth+'x'+innerHeight)
   let t=performance.now(),prev=t,round=0
   const accelerate=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp'}))
   accelerate()
   function test(now){
    if(paused||document.hidden){report('done interrupted');return}
    samples.push(now-prev);prev=now
    if(now-t>=12000){
     samples.sort((a,b)=>a-b)
     report(JSON.stringify({round,gear:currentGear(),speed:speed*3.6,frames:samples.length,p95:samples[Math.floor(.95*samples.length)],resolution}))
     reset()
     if(++round===5){
      report('done').then(()=>location.replace('http://localhost:5173/'));return
     }
     samples.length=0;t=now;accelerate()
    }
    requestAnimationFrame(test)
   }
   requestAnimationFrame(test)
  }`
 }
}]})
await server.listen()
execFile('open',['-a','Safari',server.resolvedUrls.local[0]+'#test'],e=>{if(e)console.error(e.message)})
setTimeout(()=>process.exit(1),110000)
