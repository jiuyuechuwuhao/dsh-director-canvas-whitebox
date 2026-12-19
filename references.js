const $=id=>document.getElementById(id)
const trim=/hair|beard|brow|lash|cloth|shirt|pant|dress|skirt|jacket|hood|shoe|hat|boot|accessor|glass|outfit|costume|头发|衣服|外套|裙|裤|鞋|帽/i
async function decode(T,Loader,file){
 if(!file||file.size<28||file.size>64000000)throw Error('请选择 64 MB 内的有效 GLB')
 const buf=await file.arrayBuffer(),v=new DataView(buf),n=v.getUint32(12,true)
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buf.byteLength||v.getUint32(16,true)!==0x4e4f534a||n>8000000||n+28>buf.byteLength)throw Error('无效 GLB 2.0')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,n)))
 if([...doc.buffers||[],...doc.images||[]].some(x=>'uri' in x))throw Error('拒绝外部 URI，仅接受内嵌二进制')
 if(doc.buffers?.length!==1||doc.nodes?.length>3000||doc.accessors?.some(a=>a.count>3000000)||!doc.skins?.length)throw Error('需要包含骨骼的独立 GLB')
 let groups=0,meshes=0
 for(const node of doc.nodes){
  const mesh=doc.meshes?.[node.mesh];if(!mesh)continue
  if(trim.test([node.name,mesh.name].join(' ')))meshes++
  for(const part of mesh.primitives){if(trim.test(doc.materials?.[part.material]?.name||''))groups++}
  delete node.mesh;delete node.weights
 }
 for(const skin of doc.skins)for(const index of skin.joints)doc.nodes[index].name='refJoint'+index
 for(const a of doc.animations||[])a.channels=a.channels.filter(c=>['translation','rotation','scale'].includes(c.target.path))
 const keep=['asset','scene','scenes','nodes','skins','animations','accessors','buffers','bufferViews']
 for(const key of Object.keys(doc))if(!keep.includes(key))delete doc[key]
 const json=JSON.stringify(doc,(key,value)=>['extensions','extras','uri','camera'].includes(key)?undefined:value)
 const bytes=new TextEncoder().encode(json),length=Math.ceil(bytes.length/4)*4,copy=new Uint8Array(buf.byteLength-n+length),out=new DataView(copy.buffer)
 copy.set(new Uint8Array(buf,0,20));out.setUint32(8,copy.length,true);out.setUint32(12,length,true);copy.fill(32,20,20+length);copy.set(bytes,20);copy.set(new Uint8Array(buf,20+n),20+length)
 const manager=new T.LoadingManager();manager.setURLModifier(()=>{throw Error('拒绝外部 URI')})
 const gltf=await new Loader(manager).parseAsync(copy.buffer,'')
 const bones=doc.skins.flatMap(s=>s.joints).map(i=>gltf.scene.getObjectByName('refJoint'+i)).filter(Boolean)
 return {gltf,bones:[...new Set(bones)],meshes,groups}
}
export function references({T,GLTFLoader,scene,white,red,render,view,pause,download,canvas,rig,chooseRig,invalidate}){
 const map=new Map(),slot=$('slot'),geometry=new T.SphereGeometry(1,16,12),axis=new T.Vector3(0,1,0)
 let generation=0,missing=[],count=0
 const current=()=>map.get(+slot.value)
 function create({gltf,bones,meshes,groups}){
  const root=new T.Group(),mixer=new T.AnimationMixer(gltf.scene),clips=gltf.animations.filter(a=>a.duration>0&&a.tracks.length),links=[]
  const entry={root,mixer,clips,links,phase:null,turn:0,color:0,take:0}
  const bounds=new T.Box3();gltf.scene.updateMatrixWorld(true)
  for(const b of bones)bounds.expandByPoint(b.getWorldPosition(new T.Vector3()))
  const height=bounds.max.y-bounds.min.y
  if(!Number.isFinite(height)||height<.001||bones.length<7)throw Error('骨架缺少可用关节，保留原演员')
  const origin=bounds.getCenter(new T.Vector3()),scale=1.55/height
  for(const b of bones){
   const child=b.getWorldPosition(new T.Vector3());let parent=b.parent
   while(parent&&!bones.includes(parent))parent=parent.parent
   if(!parent)continue
   const start=parent.getWorldPosition(new T.Vector3()),len=start.distanceTo(child)*scale
   if(len<.068||len>1.05)continue
   const body=Math.abs(child.x-origin.x)*scale<.115&&child.y>origin.y&&start.y>origin.y-height*.15
   const mesh=new T.Mesh(geometry,white);mesh.castShadow=true;root.add(mesh);links.push({mesh,b,parent,r:body?.143:Math.min(.084,.041+len*.09)})
  }
  if(links.length<5)throw Error('骨架不可用，保留原演员')
  const head=new T.Mesh(geometry,white);root.add(head);head.scale.set(.115,.156,.13);head.castShadow=true
  const top=bones.reduce((a,b)=>a.getWorldPosition(new T.Vector3()).y>b.getWorldPosition(new T.Vector3()).y?a:b)
  entry.select=i=>{mixer.stopAllAction();entry.take=i;if(clips[i])mixer.clipAction(clips[i]).play()};entry.select(0)
  entry.update=(t,g,mat)=>{
   mixer.setTime(entry.phase===null?t:entry.phase*(clips[entry.take]?.duration||0));gltf.scene.updateMatrixWorld(true)
   const pos=b=>b.getWorldPosition(new T.Vector3()).sub(origin).multiplyScalar(scale)
   const hip=pos(links[0].parent);let low=Infinity
   for(const {mesh,b,parent,r} of links){const a=pos(parent),z=pos(b),delta=z.clone().sub(a);mesh.position.copy(a).lerp(z,.5);mesh.scale.set(r,delta.length()*.5+r*.7,r);mesh.quaternion.setFromUnitVectors(axis,delta.normalize());low=Math.min(low,Math.min(a.y,z.y)-r*.75)}
   head.position.copy(pos(top));head.position.y+=.08
   for(const mesh of root.children){mesh.material=[mat,white,red][entry.color];mesh.position.x-=hip.x;mesh.position.z-=hip.z;mesh.position.y-=low}
   root.position.copy(g.position);root.rotation.y=g.rotation.y+entry.turn*Math.PI/180
  }
  entry.message=`骨架 ${bones.length} 关节 · ${clips.length} 段动画。${meshes+groups?`隔离 ${meshes} 个发服网格、${groups} 个材质组`:'未识别独立发服，合并表面不拆删'}；仅显示骨架中性代理。`
  return entry
 }
 function sync(){
  const a=current();$('feedback').textContent=a?.message||(missing.includes(+slot.value)?'请重选此演员的 GLB':'当前使用站内演员')
  $('take').replaceChildren(...(a?.clips.length?a.clips.map((_,i)=>new Option('动作 '+(i+1),i)):[new Option('静态绑定姿态','0')]))
  $('take').selectedIndex=a?.take||0;$('turn').value=a?.turn||0;$('frame').value=(a?.phase||0)*1000;$('paint').selectedIndex=a?.color||0
  for(const id of ['forget','take','frame','turn','paint','sync','plate'])$(id).disabled=!a||(!a.clips.length&&['take','frame','sync'].includes(id))
 }
 const refresh=()=>{invalidate();render(true)}
 function remove(i){const a=map.get(i);if(a){a.mixer.stopAllAction();scene.remove(a.root);map.delete(i)}}
 slot.onchange=()=>{generation++;$('avatar').value='';sync()}
 $('avatar').onchange=()=>{generation++;sync()}
 $('whiten').onclick=async()=>{
  const id=++generation,i=+slot.value;pause();$('feedback').textContent='本机解析中…'
  try{const decoded=await decode(T,GLTFLoader,$('avatar').files[0]);if(id!==generation)return
   const a=create(decoded);remove(i);map.set(i,a);scene.add(a.root);missing=missing.filter(n=>n!==i);if(rig.value==='立方体')chooseRig('高级白模');sync();view(false);refresh()
  }catch(e){if(id===generation)$('feedback').textContent=/^(拒绝|请选择|无效|需要|骨架)/.test(e.message)?e.message:'无法解析，原演员保持不变'}
 }
 $('forget').onclick=()=>{generation++;remove(+slot.value);$('avatar').value='';sync();refresh()}
 $('take').onchange=()=>{current().select(+$('take').value);refresh()}
 $('turn').oninput=()=>{current().turn=+$('turn').value;refresh()}
 $('frame').oninput=()=>{pause();current().phase=+$('frame').value/1001;refresh()}
 $('paint').onchange=()=>{current().color=$('paint').selectedIndex;refresh()}
 $('sync').onclick=()=>{current().phase=null;refresh()}
 $('plate').onclick=()=>{pause();if(rig.value==='立方体')chooseRig('高级白模');view(false);canvas.toBlob(b=>{if(b)download(b,'png')})}
 if(new URLSearchParams(location.search).has('inspectRig'))window.referencePose=()=>current()?.links.map(l=>l.mesh.position.toArray())
 return {shown:()=>[...map.values()].filter(a=>a.root.visible).length,slots:()=>[...new Set([...missing,...map.keys()])],clearAll(ids){generation++;for(const i of map.keys())remove(i);missing=Array.isArray(ids)?ids.filter(Number.isInteger):[];$('avatar').value='';sync()},draw(t,actors,n,style,pill){
  if(count!==n){generation++;count=n;slot.replaceChildren(...Array.from({length:n},(_,i)=>new Option('演员 '+'ABCDEF'[i],i)));$('avatar').value='';sync()}
  for(const [i,a] of map){a.root.visible=i<n&&style!=='立方体'&&!pill;if(!a.root.visible)continue;const g=actors[i].g;g.visible=false;let mat=white;g.traverse(m=>{if(m.isMesh)mat=m.material});a.update(t,g,mat)}
 }}
}
