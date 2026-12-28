// iPadOS can request the desktop site and identify itself as a Mac.
const params=new URLSearchParams(location.search)
export const lite=params.get('lite')==='1'
export const mobile=lite||params.get('mobile')==='1'||/iPad|iPhone|iPod/.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent))||matchMedia('(pointer:coarse)').matches

export async function asset(path,type='arrayBuffer',expectedSize){
 for(let attempt=0;attempt<3;attempt++){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),60000)
  try{
   const res=await fetch(path,{signal:controller.signal,cache:attempt?'reload':'default'})
   if(!res.ok)throw Error('HTTP '+res.status)
   const value=await res[type]()
   if(expectedSize&&value.byteLength!==expectedSize)throw Error('データが不完全です')
   return value
  }catch(e){
   if(attempt===2)throw Error(path+' / '+e.message)
   await new Promise(done=>setTimeout(done,350*(attempt+1)))
  }finally{clearTimeout(timer)}
 }
}
export async function jpeg(blob,options={}){
 if(!mobile&&typeof createImageBitmap==='function'){
  try{return await createImageBitmap(blob,options)}catch{/* use the browser image decoder */}
 }
 const url=URL.createObjectURL(blob)
 try{
  const image=new Image()
  await new Promise((resolve,reject)=>{
   image.onload=resolve
   image.onerror=()=>reject(Error('JPEG画像を展開できませんでした'))
   image.src=url
  })
  return image
 }finally{URL.revokeObjectURL(url)}
}
