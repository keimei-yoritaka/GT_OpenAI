import * as T from 'three'
import {mobile,lite,asset,jpeg} from './assets.js'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'

const {blocks,trees,coverage}=lite?{blocks:[],trees:[],coverage:[]}:await asset('./plateau/streets/index.json','json')
const cells=new Set(coverage)
export const surveyed=(x,z)=>cells.has(Math.round(x/5)*1000+Math.round(z/5))
export const planted=trees
const chunks=blocks.map(([x,z])=>({x,z}))
const streetMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const linear=Array.from({length:256},(_,i)=>Math.round(255*T.ColorManagement.toWorkingColorSpace(new T.Color(i/255,0,0),T.SRGBColorSpace).r))
async function load(chunk,scene){
 const {x,z}=chunk
 const path='./plateau/streets/'+x+'_'+z+'.gz'
 const data=new Uint8Array(await asset(path))
 // Some servers already remove gzip encoding. Require the full header before decoding.
 let raw=data
 if(data[0]===31&&data[1]===139&&data[2]===8){
  try{raw=gunzipSync(data)}catch{throw Error(path+' / gzip展開エラー')}
 }
 if(!raw.length||raw.length%27)throw Error(path+' / 道路設備データが不完全です')
 const n=raw.length/9,src=new Int16Array(raw.buffer,raw.byteOffset,3*n)
 const colors=raw.subarray(6*n)
 const positions=mobile?src:new Float32Array(3*n)
 for(let i=0;i<src.length;i++){
  if(!mobile)positions[i]=src[i]/(i%3===1?1000:100)
  colors[i]=linear[colors[i]]
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 g.setAttribute('color',new T.BufferAttribute(colors,3,true))
 g.computeVertexNormals()
 if(mobile){
  const normals=g.getAttribute('normal').array
  const packed=new Int8Array(normals.length)
  for(let i=0;i<packed.length;i++)packed[i]=Math.round(normals[i]*127)
  g.setAttribute('normal',new T.BufferAttribute(packed,3,true))
 }
 const mesh=new T.Mesh(g,streetMaterial)
 if(mobile)mesh.scale.set(.01,.001,.01)
 mesh.position.set(x,0,z);mesh.castShadow=true;mesh.receiveShadow=true
 mesh.name='PLATEAU streets '+x+','+z
 chunk.mesh=mesh;scene.add(mesh)
}

export async function preloadSurvey(scene,progress){
 let next=0,done=0
 async function worker(){
  while(next<chunks.length){
   await load(chunks[next++],scene)
   progress(++done/chunks.length)
  }
 }
 await Promise.all(Array.from({length:mobile?1:3},worker))
}
export function updateSurvey(scene,pos){
 for(const item of chunks){
  const d=(item.x-pos.x)**2+(item.z-pos.z)**2
  item.mesh.visible=d<190*190
  item.mesh.castShadow=d<110*110
 }
}

// The footprint is small enough for a single atlas. Keep original Web Mercator tile boundaries.
export async function aerial(scene,texture){
 const list=await asset('./ortho/index.json','json')
 const size=mobile?128:256
 const canvas=document.createElement('canvas')
 canvas.width=13*size;canvas.height=15*size
 const ctx=canvas.getContext('2d')
 const vertices=[],uv=[],index=[]
 for(const [i,[name,x,z,x1,z1]] of list.entries()){
  const col=Math.floor(i/15),row=i%15,k=4*i
  for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]){
   vertices.push(a?x1:x,-.105,b?z1:z)
   uv.push((col+a)/13,1-(row+b)/15)
  }
  index.push(k,k+2,k+1,k+1,k+2,k+3)
 }
 let cursor=0
 async function fill(){
  while(cursor<list.length){
   const i=cursor++,bitmap=await jpeg(await asset('./ortho/'+list[i][0],'blob'))
   ctx.drawImage(bitmap,Math.floor(i/15)*256,i%15*256);bitmap.close?.()
  }
 }
 if(mobile){
  const image=await jpeg(await asset('./mobile/aerial.jpg','blob'))
  ctx.drawImage(image,0,0)
 }else await Promise.all(Array.from({length:6},fill))
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 // Add a fine paving pattern only at street scale; the underlying color is from the orthophoto.
 const detail=texture(512,512,c=>{
  c.fillStyle='#838380';c.fillRect(0,0,512,512)
  for(let j=0;j<20;j++)for(let i=0;i<20;i++){
   const q=174+Math.round(13*Math.sin(41*i+j*17))
   c.fillStyle='rgb('+q+','+q+','+(q-4)+')'
   c.fillRect(25.6*i,25.6*j,25,25)
  }
 })
 const material=new T.MeshLambertMaterial({map})
 material.onBeforeCompile=shader=>{
  shader.uniforms.paving={value:detail}
  shader.fragmentShader='uniform sampler2D paving;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec3 tile=texture2D(paving,vMapUv*vec2(401.,476.)).rgb;
   float nearby=1.-smoothstep(7.,45.,length(vViewPosition));
   diffuseColor.rgb=mix(diffuseColor.rgb,tile*(.50+diffuseColor.rgb),nearby*.77);
  `)
 }
 const mesh=new T.Mesh(g,material)
 mesh.name='GSI orthophoto';mesh.receiveShadow=true;scene.add(mesh)
 const [,x,z]=list[0], [,,,x1,z1]=list[list.length-1]
 return {canvas,x,z,w:x1-x,h:z1-z}
}
