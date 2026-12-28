import * as T from 'three'

const {blocks,trees,coverage}=await fetch('./plateau/streets/index.json').then(r=>r.json())
const cells=new Set(coverage)
export const surveyed=(x,z)=>cells.has(Math.round(x/5)*1000+Math.round(z/5))
export const planted=trees
const chunks=blocks.map(([x,z])=>({x,z}))
const streetMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const linear=Array.from({length:256},(_,i)=>Math.round(255*T.ColorManagement.toWorkingColorSpace(new T.Color(i/255,0,0),T.SRGBColorSpace).r))
async function load(chunk,scene){
 const {x,z}=chunk
 const response=await fetch('./plateau/streets/'+x+'_'+z+'.gz')
 if(!response.ok)throw Error(response.status)
 const buffer=await response.arrayBuffer()
 const bytes=new Uint8Array(buffer)[0]===31
  ?await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  :buffer
 const n=bytes.byteLength/9,src=new Int16Array(bytes,0,3*n)
 const positions=new Float32Array(3*n),colors=new Uint8Array(bytes,6*n)
 for(let i=0;i<src.length;i++){
  positions[i]=src[i]/(i%3===1?1000:100)
  colors[i]=linear[colors[i]]
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 g.setAttribute('color',new T.BufferAttribute(colors,3,true))
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,streetMaterial)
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
 await Promise.all([worker(),worker(),worker()])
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
 const list=await fetch('./ortho/index.json').then(r=>r.json())
 const canvas=document.createElement('canvas')
 canvas.width=13*256;canvas.height=15*256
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
   const i=cursor++,bitmap=await createImageBitmap(await (await fetch('./ortho/'+list[i][0])).blob())
   ctx.drawImage(bitmap,Math.floor(i/15)*256,i%15*256);bitmap.close()
  }
 }
 await Promise.all(Array.from({length:6},fill))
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
 const [,x,z]=list[0], [,,,x1,z1]=list.at(-1)
 return {canvas,x,z,w:x1-x,h:z1-z}
}
