import * as T from 'three'

// Project PLATEAU, Yokohama 2024. import_plateau.py extracts the textured LOD3 and fallback primitives.
const {tiles,hidden}=await fetch('./plateau/manifest.json').then(r=>r.json())
export const replaced=new Set(hidden)
const entries=tiles.map(([min,max,count,w,h,level,detail],i)=>({
 level,detail,
 bounds:new T.Box3(new T.Vector3(...min),new T.Vector3(...max)),
 count,w,h,mesh:null
}))
function geometry(tile,bytes){
 const g=new T.BufferGeometry(),packed=new Uint16Array(bytes,tile.count*4)
 const p=new Float32Array(packed.length/5*3),uv=new Uint16Array(packed.length/5*2)
 const origin=tile.bounds.min.toArray(),size=tile.bounds.getSize(new T.Vector3()).toArray()
 for(let i=0;i<packed.length/5;i++){
  for(let k=0;k<3;k++)p[i*3+k]=origin[k]+size[k]*packed[i*5+k]/65535
  uv[i*2]=packed[i*5+3];uv[i*2+1]=packed[i*5+4]
 }
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.setAttribute('uv',new T.BufferAttribute(uv,2,true))
 g.setIndex(new T.BufferAttribute(new Uint32Array(bytes,0,tile.count),1))
 g.computeVertexNormals()
 return g
}

// Decode every building once. Distances affect only visibility, never fetches or texture allocation.
let busy=true
export const cityBusy=()=>busy
export async function preloadCity(scene,renderer,progress){
 const res=await fetch('./plateau/drive.pack')
 if(!res.ok)throw Error('drive.pack '+res.status)
 const bytes=await res.arrayBuffer(), view=new DataView(bytes)
 if(view.getUint32(0,true)!==1||view.getUint32(4,true)!==entries.length)throw Error('PLATEAU cache version mismatch')
 let offset=8,index=0,done=0
 const compact=matchMedia('(pointer:coarse)').matches||(/AppleWebKit/.test(navigator.userAgent)&&!/(Chrome|Chromium|Edg)\//.test(navigator.userAgent))
 async function decode(){
  while(index<entries.length){
   const tile=entries[index++]
   const gsize=view.getUint32(offset,true),size=view.getUint32(offset+4,true)
   offset+=8
   const g=geometry(tile,bytes.slice(offset,offset+gsize))
   offset+=gsize
   const blob=new Blob([new Uint8Array(bytes,offset,size)],{type:'image/jpeg'})
   offset=(offset+size+3)&~3
   const options=compact?{resizeWidth:Math.min(tile.w,tile.detail?640:448,Math.max(160,tile.w/6|0))}:{}
   const image=await createImageBitmap(blob,options)
   const map=new T.Texture(image)
   map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.needsUpdate=true;map.anisotropy=2
   renderer.initTexture(map)
   const mesh=new T.Mesh(g,new T.MeshLambertMaterial({map,side:T.DoubleSide}))
   mesh.castShadow=true;mesh.receiveShadow=true
   mesh.userData.lod3=tile.detail;mesh.layers.enable(1);scene.add(mesh)
   tile.mesh=mesh
   progress(++done/entries.length)
  }
 }
 await Promise.all([decode(),decode(),decode(),decode()])
 busy=false
}
const last=new T.Vector3(Infinity,0,0)
export function updateCity(scene,pos){
 if(last.distanceToSquared(pos)<25)return
 last.copy(pos)
 for(const tile of entries){
  const d=tile.bounds.distanceToPoint(pos)
  tile.mesh.visible=d<560
  tile.mesh.castShadow=d<185
 }
}
