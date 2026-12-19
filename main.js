import {zipSync,unzipSync,strToU8,strFromU8} from './zip.js'
import {references} from './references.js?v=13'
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js'
import {clone} from './vendor/utils/SkeletonUtils.js'
import {cameraShotPresetLibrary,buildShotPresetKeyframes,sampleSparseKeyframes} from './desk.js?v=13'
import {computeSafeArea,computeRuleOfThirds} from './safe-area-overlay.js'
import {analyse} from './scan.js?v=9'
import {createObjectTransformGizmo} from './object-transform-gizmo.js'
import {solveSafeTrajectory,lineSegmentIntersectsAABB} from './timeline-navigation.js'
import * as T from './three.module.min.js'
const $ = id => document.getElementById(id)
const presets = [
  ['双人转折推拉','会客厅',2,'5|WS|push|all|前行\n4|MS|push|A|转身\n3|MCU|pull|B|后退'],
  ['内外反向环绕对峙','圆庭',2,'6|WS|orbit|all|绕行\n4|MS|orbit|B|转身\n3|MCU|push|A|静立'],
  ['门框穿透发现','连廊',1,'5|WS|dolly|A|后退\n3|MS|push|A|转身\n2|CU|static|A|静立'],
  ['正侧面横移群戏','站台',4,'6|WS|truck|all|横走\n4|MS|truck|B|前行\n4|WS|pull|all|转身']
]
const sizes = {WS:['全景',4.4,1],MS:['中景',2.25,1.24],MCU:['近景',1.35,1.46],CU:['特写',.84,1.58]}
const moves = {push:'推近',pull:'拉远',orbit:'环绕',truck:'横移',static:'固定',dolly:'穿越'}
const canvas = $('stage'), scene = new T.Scene(), camera = new T.PerspectiveCamera(40,1,.025,60), plan = new T.OrthographicCamera(-9,9,6,-6,.1,40)
const renderer = new T.WebGLRenderer({canvas,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
scene.background = new T.Color(0x9bafbb)
scene.fog = new T.Fog(0xb3c3c9,8,24)
const sun = new T.DirectionalLight(0xfff1da,2.2)
sun.position.set(-6,8,4)
sun.castShadow = true
sun.shadow.mapSize.set(1536,1536)
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8})
sun.shadow.normalBias = .012
scene.add(sun,new T.HemisphereLight(0xe3f3ff,0x95979d,1.6))
function group(parent,x=0,y=0,z=0){
  const g = new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
const gizmo=createObjectTransformGizmo({THREE:T})
gizmo.attach({scene,camera:plan,domElement:canvas})
const sources=new Map(),jobs=[], registry=[]
let selectedSource=null, frameToken=0, marksQC=[],qcKey='',sourceFrame=null
const cube = new T.BoxGeometry(), sphere = new T.SphereGeometry(.5,24,18), materials = new Map()
function part(parent,x,y,z,w,h,d,color=0xf6f6f2,geo=cube){
  if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color}))
  const m = new T.Mesh(geo,materials.get(color))
  m.scale.set(w,h,d)
  m.position.set(x,y,z)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}
part(scene,0,-.06,0,32,.1,32,0x89949a)
scene.add(new T.GridHelper(32,64,0x55656d,0x76838c))
const sets = presets.map((_,i)=>{
  const g = group(scene)
  part(g,0,2,-5,18,4,.2,0x526174)
  for(let x=-8;x<=8;x+=2){
    part(g,x,2,-4.8,1.83,3.6,.06,i===3?0x8398a1:0x697988)
    part(g,x,2.35,-4.73,1.55,1.85,.06,0xc5dce3).material.emissive.setHex(0x455966)
    part(g,x,2.35,-4.62,.05,1.95,.12,0x526174)
    part(g,x,1.39,-4.62,1.72,.09,.22,0xa5b3bd)
  }
  for(const k of [-1,1]){
    for(let z=-4;z<5;z+=2) part(g,k*(i===2?2.6:5),2,z,.28,4,.48,0xb7c4ce)
    if(i===0){
      part(g,1.2*k,.45,-2,.55,.09,.52,0xb9c8d1)
      part(g,1.2*k,.77,-2.22,.55,.6,.08,0xb9c8d1)
      for(const j of [-1,1]) part(g,1.2*k+j*.2,.23,-2,.055,.45,.45,0x77828a)
    }
    if(i===2) part(g,k*2.45,1.55,3,3,3.1,.26,0x687887)
    if(i===3){
      part(g,k*2,.51,-2,3.3,.12,.7,0xdadede)
      for(const j of [-1,1]) part(g,k*2+j,.25,-2,.18,.5,.6,0x626d75)
    }
  }
  if(!i){
    part(g,0,.79,-1.66,1.65,.09,.85,0xd1d6d6)
    for(const k of [-1,1]) part(g,k*.6,.38,-1.66,.09,.76,.74,0x495461)
    part(g,.45,1,-1.6,.23,.34,.23,0x667787,sphere)
  }
  // 圆庭柱廊只留后弧：相机环绕走在半径 4.4 米，前排柱子会扫挡镜头
  if(i===1) for(let j=4;j<9;j++) part(g,4*Math.sin(j*.524),1.7,4*Math.cos(j*.524),.32,3.4,.32,0xb7c4ce)
  if(i===2) part(g,0,2.94,3,2,.6,.26,0x687887)
  if(i===3) for(let j=-10;j<=10;j++) part(g,j,.01,1.3,.85,.015,.12,0xf6cc76)
  return g
})
const loader=new GLTFLoader(), props=[], names=Array.from($('item').options,o=>o.value)
function bootFail(name){
 const text=`舞台资产 ${name}.glb 加载失败：请刷新重试；仍失败请检查网络后稍后再试。`
 $('info').textContent=text;$('notice').textContent=text
 document.querySelectorAll('header,main,.flow').forEach(el=>el.inert=true)
 // 模块停在这一步：提示已就近可见，不再向外抛未处理异常
 return new Promise(()=>{})
}
const [adult,model,...furniture]=await Promise.all([loader.loadAsync('./stage-motion.glb').catch(()=>null),...['actor',...names].map(name=>loader.loadAsync('./'+name+'.glb').catch(()=>bootFail(name)))])
const white=new T.MeshStandardMaterial({color:0xf1eee7,roughness:.78})
function asset(source,height){
  const root=clone(source), outer=group(scene)
  outer.add(root)
  root.traverse(o=>{if(o.isMesh){if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals();o.material=white;o.castShadow=o.receiveShadow=true;o.frustumCulled=false}})
  root.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(root,true), mid=box.getCenter(new T.Vector3())
  root.position.sub(new T.Vector3(mid.x,box.min.y,mid.z))
  outer.scale.setScalar(height/Math.max(.001,box.max.y-box.min.y))
  return outer
}
function makeActor(model,advanced,i){
  const g=asset(model.scene,1.8);g.visible=false
  const mixer=new T.AnimationMixer(g.children[0])
  const actions=(advanced?['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Punch_Jab','Sitting_Idle_Loop']:['Idle','Walk']).map(n=>mixer.clipAction(T.AnimationClip.findByName(model.animations,n)).play())
  actions.slice(1).forEach(a=>a.setEffectiveWeight(0))
  mixer.setTime(0)
  g.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(g,true)
  const scale=1.8/(box.max.y-box.min.y)
  const mid=box.getCenter(new T.Vector3())
  g.children[0].position.sub(new T.Vector3(mid.x,box.min.y,mid.z).divideScalar(g.scale.x))
  g.scale.multiplyScalar(scale)
  const feet=[]
  if(advanced){
    g.scale.multiplyScalar(i%2?.945:1.02)
    g.traverse(mesh=>{
      if(!mesh.isSkinnedMesh)return
      mesh.geometry=mesh.geometry.clone()
      const pos=mesh.geometry.attributes.position
      for(let k=0;k<pos.count;k++){
        const y=pos.getY(k),x=pos.getX(k),z=pos.getZ(k)
        if(y<.26)feet.push([mesh,k])
        const shoulder=T.MathUtils.smoothstep(y,.87,1.43)*(1-T.MathUtils.smoothstep(y,1.52,1.66))
        const pelvis=Math.exp(-((y-.94)**2)/.018)
        pos.setXYZ(k,x*(i%2?1-.125*shoulder+.08*pelvis:1+.07*shoulder),y,z*(i%2?.94:1))
      }
      pos.needsUpdate=true
    })
  }
  return {g,mixer,actions,feet}
}
const original=Array.from({length:6},(_,i)=>makeActor(model,false,i))
const premium=adult?Array.from({length:6},(_,i)=>makeActor(adult,true,i)):original
const standIns=[...new Set([...original,...premium])],PILL='胶囊替身',pillPairs=[['橙白','#e8622a','#f4f1ea'],['蓝白','#2f7fd6','#f4f1ea'],['绿白','#2f9e5b','#f4f1ea'],['黄白','#d9a900','#f4f1ea'],['紫白','#8a5bd6','#f4f1ea'],['红白','#d82a32','#f4f1ea']]
let actors=premium
const rig=$('styleRig'),point=new T.Vector3()
rig.disabled=false
if(!adult){rig.options[0].disabled=true;rig.selectedIndex=1;$('notice').textContent='高级白模加载失败，已启用原素体'}
function chooseRig(name){
 rig.value=name==='立方体'?name:name==='原素体'||!adult?'原素体':'高级白模'
 actors=rig.value==='原素体'?original:premium
}
rig.onchange=()=>{chooseRig(rig.value);invalidate();render(true)}
function ground({g,feet}){
 if(!feet.length)return
 g.updateMatrixWorld(true)
 let min=Infinity
 for(const [m,k] of feet)min=Math.min(min,m.getVertexPosition(k,point).applyMatrix4(m.matrixWorld).y)
 g.position.y-=min
}
const motionLib=cameraShotPresetLibrary({mmToFov:mm=>360/Math.PI*Math.atan(10/mm)}),familyOf=m=>['handheld','roll_dutch','pulse_zoom','crash_zoom'].includes(m.motion)?'ACT':m.motion==='none'?'ANG':'CAM'
$('motion').add(new Option('使用镜头原轨迹',''))
for(const [code,label] of [['CAM','CAM · 运镜（相机在动）'],['ANG','ANG · 机位研究（锁定 · 不宜单独送生成）'],['ACT','ACT · 动作型运镜']]){const group=document.createElement('optgroup');group.label=label;for(const m of motionLib.all.filter(m=>familyOf(m)===code))group.append(new Option(m.label,m.id));$('motion').append(group)}
let extras=[], anchors=[], pending=null, recording=false
let preset, shots, total, t=0, playing=false, overhead=false, last, current=-1, drawn=false, meterTail='', gridOn=false
const params = {}
for(const [id,label,min,max,step,value,unit] of [['count','演员人数',1,6,1,2,'人'],['lens','镜头焦距',22,75,1,35,'mm'],['spacing','演员间距',.9,2,.1,1.6,'m'],['offset','机位横偏',-2,2,.1,0,'m'],['stride','走位幅度',0,1.4,.1,1,'×'],['speed','播放速度',.25,2,.25,1,'×']]){
  const el=document.createElement('label'), input=document.createElement('input'), out=document.createElement('output')
  Object.assign(input,{type:'range',id,min,max,step,defaultValue:String(value),value})
  el.append(label,input,out)
  $('controls').append(el)
  input.oninput=()=>{
    params[id]=+input.value
    if(shots && id==='count') objects()
    if(shots && id==='lens') extras[current].lens=params.lens
    out.textContent=input.value+unit
    if(shots) render(true)
  }
  input.oninput()
}
function compile(text){
  let start=0
  const rows=text.trim().split(/\n/).filter(line=>line.trim()).map((line,index)=>{
    const fields=line.split('|').map(v=>v.trim())
    const [seconds,size,move,subject='all',action='前行']=fields, duration=Number(seconds)
    if(fields.length<3 || fields.length>5 || !(duration>=.1 && duration<=600) || !Object.hasOwn(sizes,size) || !Object.hasOwn(moves,move) || !/^(all|[A-F](\+[A-F])*)$/.test(subject) || !['前行','后退','转身','静立','横走','绕行'].includes(action)) throw Error(`第 ${index+1} 行格式或参数错误`)
    const shot={start,duration,size,move,subject,action}
    start+=duration
    return shot
  })
  if(!rows.length || rows.length>200) throw Error('请填写 1–200 行')
  return rows
}
const clip=$('clip'), mark=$('mark'), script=$('script')
let entry=null, sourceURL, markedPreset, markedText
function stage(id){
  pause()
  clip.pause()
  for(const [key,name] of Object.entries({sourceTab:'videoPane',words:'wordPane',editTab:'buildPane',imageTab:'picPane'})) $(name).hidden=key!==id
  for(const button of document.querySelectorAll('.flow .tab')) button.setAttribute('aria-pressed',button.id===id)
  if(id==='preview'){
    t=0
    view(false)
    $('play').click()
  }
  const target=id==='preview'?canvas:$('tools')
  target.scrollIntoView({block:'nearest'})
}
for(const button of document.querySelectorAll('.flow .tab')) button.onclick=()=>stage(button.id)
$('file').onchange=e=>{
  const file=e.target.files[0]
  if(!file)return
  if(sourceURL)URL.revokeObjectURL(sourceURL)
  entry=null
  markedPreset=null
  sourceURL=URL.createObjectURL(file)
  clip.src=sourceURL
  mark.textContent='正在读取本地视频…'
}
clip.onerror=()=>{mark.textContent='无法解码，请换用浏览器支持的 MP4 或 WebM。'}
clip.onloadedmetadata=()=>{mark.textContent=`片长 ${clip.duration.toFixed(2)} 秒。定位后标入点，首镜替换当前镜头表，后续追加。`}
$('start').onclick=()=>{
  if(!clip.readyState)return mark.textContent='请先选择可播放的视频。'
  clip.pause()
  entry=clip.currentTime
  mark.textContent=`入点 ${entry.toFixed(2)} 秒，向后定位再写入。`
}
$('end').onclick=()=>{
  clip.pause()
  if(entry===null)return mark.textContent='请先标入点。'
  const duration=+(clip.currentTime-entry).toFixed(2)
  if(!(duration>=.1 && duration<=600))return mark.textContent='出点须在入点后 0.1–600 秒。'
  const append=markedPreset===preset && script.value.trim() && (markedText===script.value || script.value!==presets[preset][3])
  const text=(append?script.value.trim()+'\n':'')+`${duration}|WS|push|all|前行`
  try{compile(text)}catch(err){mark.textContent=err.message;return}
  if(!append)extras=[]
  script.value=markedText=text
  markedPreset=preset
  apply(compile(text).map((_,i)=>i===compile(text).length-1?{source:[entry,clip.currentTime],ref:remember($('file').files[0]),width:clip.videoWidth,height:clip.videoHeight,note:'手动标记 · 待复核'}:extras[i]||{}))
  mark.textContent=`${entry.toFixed(2)} → ${clip.currentTime.toFixed(2)} 秒已写入。可继续选出点，或在工程里修改默认推近与前行。`
  entry=clip.currentTime
}
function basic(s,u){
  const frame=pose(s,u)
  const origin=pose(s,0)
  for(const [i,actor] of frame.cast.entries()){
    for(const key of ['x','z']) actor[key]=T.MathUtils.lerp(origin.cast[i][key],actor[key],params.stride)
    actor.step*=params.stride
  }
  if(s.move!=='static'){
    for(const axis of [0,2]){
      const shift=(frame.target[axis]-origin.target[axis])*(params.stride-1)
      frame.target[axis]+=shift
      frame.eye[axis]+=shift
    }
  }
  frame.eye[0]+=params.offset
  const data=extras[s.index]||{}, time=Math.max(0,Math.min(1,u))
  const read=(keys,fields)=>sampleSparseKeyframes(keys,Math.max(keys[0].frame,Math.min(keys.at(-1).frame,time)),fields)
  if(data.analysis){
    const m=read(data.analysis,['x','z','cam','depth'])
    frame.eye=[m.cam+params.offset,1.35,m.depth]
    frame.target=[m.cam,1,0]
    Object.assign(frame.cast[0],{x:m.x*params.stride,z:m.z*params.stride,yaw:0})
  }
  if(data.motion){
    const m=read(data.motion,['x','y','z','tx','ty','tz','roll','fov'])
    frame.eye=[m.x+params.offset,m.y,m.z];frame.target=[m.tx,m.ty,m.tz];frame.roll=m.roll;frame.fov=m.fov
  }
  frame.cast.forEach((a,i)=>{
    if(anchors[i]){a.x+=anchors[i].x-(i-(params.count-1)/2)*params.spacing;a.z+=anchors[i].z}
    if(data.keys?.[i])Object.assign(a,read(data.keys[i],['x','z']))
  })
  if(data.keys?.cam){const k=read(data.keys.cam,['x','z']);frame.eye[0]=k.x+params.offset;frame.eye[2]=k.z}
  if(data.performance==='转身')for(const a of frame.cast)a.yaw+=Math.PI*time
  frame.lens=data.lens||params.lens
  if(data.station==='低机位')frame.eye[1]=.45
  if(data.station==='高机位')frame.eye[1]=3.4
  if(data.position)frame.cast.forEach((a,i)=>{if(s.subject==='all'||s.subject.includes('ABCDEF'[i]))a.x+=data.position})
  const angle=data.angle||'主机位'
  const radius=Math.hypot(frame.eye[0]-frame.target[0],frame.eye[2]-frame.target[2])
  if(angle==='高位')frame.eye[1]+=2.5
  if(angle==='左侧'||angle==='右侧'){frame.eye[0]=frame.target[0]+radius*(angle==='左侧'?-1:1);frame.eye[2]=frame.target[2]+.01}
  return frame
}
function pose(s,u){
  const n=params.count, gap=params.spacing, v=u*u*(3-2*u)
  const ids=Array.from({length:n},(_,i)=>i)
  const selected=ids.filter(i=>s.subject==='all'||s.subject.includes('ABCDEF'[i]))
  if(!selected.length) selected.push(0)
  const cast=ids.map(i=>{
    const active=selected.includes(i), a=active?s.action:'静立'
    let x=(i-(n-1)/2)*gap,z=preset===3?(i%2)*.35:0,yaw=preset===0||preset===1?-Math.sign(x)*1.02:0
    if(a==='前行'||a==='后退') z+=(a==='前行'?1:-1)*v*.9
    if(a==='转身') yaw+=v*2.5
    if(a==='横走'){x+=.6*v;yaw=1.4}
    if(a==='绕行'){z=x*Math.sin(v*1.2);x*=Math.cos(v*1.2);yaw-=v*1.2}
    return {x,z,yaw,step:['静立','转身'].includes(a)?0:.31*Math.sin(6*Math.PI*v)}
  })
  const xs=selected.map(i=>cast[i].x), cx=(Math.max(...xs)+Math.min(...xs))/2
  const [,base,y]=sizes[s.size], distance=Math.max(base,(Math.max(...xs)-Math.min(...xs)+.7)*1.06)
  let x=cx,z=distance,tx=cx
  if(s.move==='push') z*=1.12-.36*v
  if(s.move==='pull') z*=.83+.54*v
  if(s.move==='dolly') z*=1.3-.91*v
  if(s.move==='truck'){x+=distance*(v-.5)*1.12;tx+=(x-cx)*.82}
  if(s.move==='orbit'){
    const angle=(v-.5)*1.85
    x+=distance*Math.sin(angle)
    z=distance*Math.cos(angle)
  }
  const focus=s.move==='static'?0:cast[selected[0]].z
  if(s.move==='static') x=tx=(selected[0]+selected.at(-1)-n+1)*gap/2
  else if(selected.length===1) z+=focus
  return {cast,eye:[x,y+.28*distance/4,z],target:[tx,y,focus]}
}
const paths=group(scene), marker=part(paths,0,4,0,.35,.1,.35,0xff5511)
const lineMat=new T.LineBasicMaterial({color:0xff5e11,fog:false}), actorMat=new T.LineBasicMaterial({color:0x006699,fog:false})
function line(points,mat){
  const obj=new T.Line(new T.BufferGeometry().setFromPoints(points),mat)
  paths.add(obj)
  return obj
}
const cone=line(Array.from({length:4},()=>new T.Vector3()),lineMat)
cone.frustumCulled=false
function trajectory(s){
  return Array.from({length:41},(_,j)=>({time:s.start+s.duration*j/40,...sample(s,j/40)}))
}
function trace(s){
  for(const obj of paths.children.slice(2)){paths.remove(obj);obj.geometry.dispose()}
  const data=trajectory(s)
  line(data.map(({eye})=>new T.Vector3(eye[0],4.1,eye[2])),lineMat)
  for(let i=0;i<params.count;i++) line(data.map(({cast})=>new T.Vector3(cast[i].x,4.1,cast[i].z)),actorMat)
}
const fmt=sec=>[Math.floor(sec/60),Math.floor(sec%60)].map(n=>String(n).padStart(2,'0')).join(':')
// 剖切：挡在相机与在台演员之间的布景件当帧隐藏。运镜按空旷舞台设计，相机走到墙外、柱后时画面不会被布景糊住
// COVER_TRIS：本地布景的面数上限。逐帧投射实测约 0.5 微秒/面（12 条射线），4000 面约占 2 毫秒/帧；超出的布景不剖切
const COVER_HEIGHTS=[1.62,1.2],COVER_TRIS=4000,coverRay=new T.Raycaster(),coverPoint=new T.Vector3(),coverVec=new T.Vector3(),coverHidden=new Set()
function cutaway(){
 for(const m of coverHidden)m.visible=true
 coverHidden.clear()
 const set=stageProp||sets[preset]
 // 俯视看全貌不剖切；本地布景面数过大时逐帧投射代价太高，不剖切
 if(overhead||!set.visible||set.userData.tris>COVER_TRIS)return
 camera.updateMatrixWorld()
 for(const {g} of actors.slice(0,params.count))for(const y of COVER_HEIGHTS){
  coverPoint.set(g.position.x,y,g.position.z)
  coverVec.copy(coverPoint).project(camera)
  if(Math.abs(coverVec.x)>1||Math.abs(coverVec.y)>1)continue
  coverVec.copy(coverPoint).sub(camera.position)
  const far=coverVec.length()
  coverRay.set(camera.position,coverVec.normalize())
  for(const hit of coverRay.intersectObject(set,true)){
   if(hit.distance>=far-.05)break
   if(hit.object.visible){hit.object.visible=false;coverHidden.add(hit.object)}
  }
 }
}
function render(force=false){
  let i=shots.findLastIndex(s=>s.start<=t), s=shots[i]
  const {cast,eye,target,fov,roll,lens}=sample(s,(t-s.start)/s.duration)
  actors.forEach(({g,mixer,actions},idx)=>{
    if(idx>=cast.length)return
    const {x,z,yaw,step}=cast[idx]
    g.position.set(x,0,z)
    g.rotation.y=yaw
    const moving=!!((["前行","横走","后退","绕行"].includes(s.action)&&(s.subject==="all"||s.subject.includes("ABCDEF"[idx])))||extras[i].keys?.[idx]?.length>1||extras[i].moving)
    const role=extras[i].performance,action=['自动','走','跑','打','坐'].indexOf(role)
    const choice=action>0&&action<actions.length?action:role==='转身'?0:Number(moving)
    actions.forEach((a,k)=>a.setEffectiveWeight(k===choice?1:0))
    mixer.setTime(t)
    ground(actors[idx])
  })
  camera.setFocalLength(lens)
  if(fov){camera.fov=T.MathUtils.clamp(fov*35/lens,8,110);camera.updateProjectionMatrix()}
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.rotateZ(roll||0)
  paths.visible=overhead
  if(overhead){
    if(force||i!==current) trace(s)
    marker.position.set(eye[0],4.15,eye[2])
    const theta=Math.atan2(target[0]-eye[0],target[2]-eye[2]), half=Math.atan(17.5/params.lens)
    const pos=cone.geometry.attributes.position
    ;[0,-1,1,0].forEach((k,j)=>pos.setXYZ(j,eye[0]+2*Math.abs(k)*Math.sin(theta+k*half),4.2,eye[2]+2*Math.abs(k)*Math.cos(theta+k*half)))
    pos.needsUpdate=true
  }
  if(force||i!==current){
    document.querySelectorAll('tbody tr').forEach((row,j)=>row.classList.toggle('active',i===j))
    $('info').textContent=`${String(i+1).padStart(2,'0')} / ${shots.length}　${overhead?'橙：机位轨迹　蓝：走位':sizes[s.size][0]+' · '+moves[s.move]+'　'+lens+' mm'}`
    current=i
    $('angle').value=extras[i].angle||'主机位';$('performance').value=extras[i].performance||'自动';updateLock()
    $('linkShot').disabled=!i;$('linkShot').textContent=extras[i].linked?'解除续接':'续接前镜'
    $('motion').value=extras[i].template||''
    $('lens').value=lens;$('lens').nextElementSibling.textContent=lens+'mm'
    $('dur').value=s.duration
    $('audit').textContent=extras[i].note||'原创调度 · 选择机位或演员，在时间线上写入落点。'
    meterTail=`   /   ${lens} mm   /   ${extras[i].motion?.length||extras[i].analysis?.length||0} KEYS`
    Array.from($('tracks').children).forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
  }
  $('seek').value=t
  $('timeText').textContent=fmt(t)+' / '+fmt(total)
  $('camPos').textContent=eye.map(v=>v.toFixed(2)).join(', ')
  $('camAim').textContent=target.map(v=>v.toFixed(2)).join(', ')
  const id=$('object').value
  if(overhead)gizmo.updateTarget(id==='cam'?marker:id.startsWith('p')?props[+id.slice(1)]?.g:actors[+id]?.g)
  else gizmo.hide()
  skin();refreshWall()
  if(stageProp){stageProp.visible=$('mode').value!=='红白绿幕'||overhead;sets.forEach(o=>o.visible=false)}
  refs.draw(t,actors,params.count,rig.value,overhead,$('mode').value===PILL)
  // 读数取本帧推导完的实际可见数：可见性由 skin 与 refs.draw 统一收口，读数必须排在它们之后
  const meter=`${rig.value==='立方体'?'CUBE':$('mode').value===PILL?'PILL':'GLB'} • ${onStage()} RIG${meterTail}`
  if($('meter').textContent!==meter)$('meter').textContent=meter
  cutaway()
  renderer.render(scene,overhead?plan:camera);drawn=overhead
  $('smpte').textContent=fmt(t)+':'+String(Math.floor(t%1*24)).padStart(2,'0')+' / 24 fps'
  if(force){drawTracks();cutList()}
  for(const e of document.querySelectorAll('.dd-playhead'))e.style.left=`${100*t/total}%`
  if(!recording)reviewFrame(s,force)
}
function pause(){playing=false;$('play').textContent='播放'}
function jump(time){pause();t=time;render()}
function apply(data){
  resetSelection()
  let rows
  try{rows=compile(script.value)}catch(err){$('status').textContent=err.message;return}
  extras=Array.isArray(data)?structuredClone(data):rows.map((r,i)=>extras[i]||{})
  invalidate()
  shots=rows.map((r,index)=>({...r,index}))
  $('tracks').replaceChildren()
  for(const r of shots){const el=document.createElement('button');el.textContent=`${r.index+1} · ${r.duration}s`;el.style.flexGrow=r.duration;el.onclick=()=>jump(r.start);$('tracks').append(el)}
  objects()
  pause()
  t=0
  total=shots.at(-1).start+shots.at(-1).duration
  $('seek').max=total
  const body=document.querySelector('tbody')
  body.replaceChildren()
  for(const s of shots){
    const row=body.insertRow(), btn=document.createElement('button')
    btn.textContent=fmt(s.start)
    btn.onclick=()=>jump(s.start)
    row.insertCell().append(btn)
    for(const val of [s.duration+'s',sizes[s.size][0],moves[s.move],(s.subject==='all'?'全员':s.subject)+' '+s.action]) row.insertCell().textContent=val
  }
  $('status').textContent=`${shots.length} 镜 · ${+total.toFixed(2)} 秒`
  render(true)
}
function load(i){
 locks.clear();clearSet();
  preset=i
  $('mode').selectedIndex=0;swapped=false
  selectedSource=null;qcKey='';sourceFrame=null
  extras=[];anchors=[];clearProps()
  const [,name,count,text]=presets[i]
  sets.forEach((g,j)=>g.visible=j===i)
  document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  $('title').textContent=`场景 0${i+1}　${name}`
  shots=null
  for(const el of document.querySelectorAll('#controls input')){el.value=el.id==='count'?count:el.defaultValue;el.oninput()}
  $('script').value=text
  apply()
}
const cases=[]
presets.forEach(([name],i)=>{
  const btn=document.createElement('button'), num=document.createElement('b')
  num.textContent=`0${i+1}`
  btn.append(num,name);register(btn,'范式','原创 · '+['推拉','环绕','穿越','横移'][i]+' / 待审')
  btn.onclick=()=>load(i)
  cases.push({el:btn,run:()=>{load(i);jump(shots[0].start)}})
  document.querySelector('nav').append(btn)
})
function view(top){
  overhead=top
  $('cam').setAttribute('aria-pressed',!top)
  $('plan').setAttribute('aria-pressed',top)
  if(shots) render(true)
}
$('cam').onclick=()=>view(false)
$('plan').onclick=()=>view(true)
$('apply').onclick=()=>{try{const rows=compile(script.value);apply(rows.map((r,i)=>shots[i]&&['move','size','subject','action'].every(k=>shots[i][k]===r[k])?extras[i]:{}))}catch(e){$('status').textContent=e.message}}
$('seek').oninput=e=>jump(+e.target.value)
function tick(now){
  if(!playing)return
  t=Math.min(total,t+Math.max(0,now-last)*.001*params.speed)
  last=now
  render()
  if(t>=total) pause()
  else requestAnimationFrame(tick)
}
$('play').onclick=()=>{
  if(playing)return pause()
  if(t>=total)t=0
  playing=true
  $('play').textContent='暂停'
  last=performance.now()
  requestAnimationFrame(tick)
}
function download(blob,ext){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=`DSH-0${preset+1}.${ext}`
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('png').onclick=()=>{render();canvas.toBlob(blob=>download(blob,'png'))}
$('json').onclick=()=>savePack(pack())
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  const extent=Math.max(6.5,10/camera.aspect)
  Object.assign(plan,{left:-extent*camera.aspect,right:extent*camera.aspect,top:extent,bottom:-extent})
  plan.position.set(0,16,1)
  plan.up.set(0,0,-1)
  plan.lookAt(0,0,1)
  plan.updateProjectionMatrix()
  guide()
  if(shots)render(true)
}


function guide(){
  const c=$('guide'),ctx=c.getContext('2d');c.width=canvas.clientWidth;c.height=canvas.clientHeight
  if(gridOn){
    ctx.save();ctx.strokeStyle='#ffffff55';ctx.lineWidth=1
    for(const f of [1/3,2/3]){ctx.beginPath();ctx.moveTo(c.width*f,0);ctx.lineTo(c.width*f,c.height);ctx.stroke();ctx.beginPath();ctx.moveTo(0,c.height*f);ctx.lineTo(c.width,c.height*f);ctx.stroke()}
    const cx=c.width/2,cy=c.height/2,r=12
    ctx.beginPath();ctx.moveTo(cx-r,cy);ctx.lineTo(cx+r,cy);ctx.moveTo(cx,cy-r);ctx.lineTo(cx,cy+r);ctx.stroke()
    ctx.restore()
  }
  if(!$('guideMode').selectedIndex)return
  const {x,y,w,h}=computeSafeArea(c.width,c.height,$('guideMode').value)
  ctx.strokeStyle='#ffffffaa';ctx.strokeRect(x,y,w,h)
  for(const l of computeRuleOfThirds(x,y,w,h).lines){ctx.beginPath();ctx.moveTo(l.x1,l.y1);ctx.lineTo(l.x2,l.y2);ctx.stroke()}
  drawBoxSelect()
}
$('guideMode').onchange=guide
$('gridToggle').onclick=()=>{gridOn=!gridOn;$('gridToggle').setAttribute('aria-pressed',String(gridOn));guide()}
let boxSelectOn=false,boxSelectRect=null,boxSelectDragStart=null
$('boxSelectToggle').onclick=()=>{boxSelectOn=!boxSelectOn;$('boxSelectToggle').setAttribute('aria-pressed',String(boxSelectOn));if(!boxSelectOn){boxSelectRect=null;$('boxSelectResult').textContent='';guide()}}
function drawBoxSelect(){
  if(!boxSelectRect)return
  const c=$('guide'),ctx=c.getContext('2d'),{x0,y0,x1,y1}=boxSelectRect
  ctx.save();ctx.strokeStyle='#ffd166';ctx.lineWidth=2;ctx.setLineDash([6,4])
  ctx.strokeRect(x0*c.width,y0*c.height,(x1-x0)*c.width,(y1-y0)*c.height)
  ctx.restore()
}
function boxSelectPrompt(rect){
  const s=shots[current],d=extras[current],{x0,y0,x1,y1}=rect
  const cx=((x0+x1)/2*100).toFixed(0),cy=((y0+y1)/2*100).toFixed(0),w=(Math.abs(x1-x0)*100).toFixed(0),h=(Math.abs(y1-y0)*100).toFixed(0)
  return `局部框选·镜 ${current+1}｜区域中心(${cx}%,${cy}%)·宽${w}%高${h}%｜${sizes[s.size][0]}·${moves[s.move]}｜${d.motion||moves[s.move]}；本区域仅作局部重绘提示词，需配合AIGC视频模型生成，本站不直接输出像素`
}
$('guide').addEventListener('pointerdown',e=>{
  if(!boxSelectOn)return
  const r=$('guide').getBoundingClientRect()
  boxSelectDragStart={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
})
$('guide').addEventListener('pointermove',e=>{
  if(!boxSelectOn||!boxSelectDragStart)return
  const r=$('guide').getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
  boxSelectRect={x0:Math.min(boxSelectDragStart.x,x),y0:Math.min(boxSelectDragStart.y,y),x1:Math.max(boxSelectDragStart.x,x),y1:Math.max(boxSelectDragStart.y,y)}
  guide()
})
$('guide').addEventListener('pointerup',()=>{
  if(!boxSelectOn||!boxSelectDragStart)return
  boxSelectDragStart=null
  if(boxSelectRect&&shots){$('boxSelectResult').textContent=boxSelectPrompt(boxSelectRect)}
})
function objects(){
  const o=$('object');o.replaceChildren()
  const plates=typeof castNames==='function'?castNames():[]
  for(let i=0;i<params.count;i++)o.add(new Option((plates[i]?plates[i]+'（'+'ABCDEF'[i]+'）':'演员 '+'ABCDEF'[i]),i))
  o.add(new Option('摄影机','cam'))
  props.forEach((p,i)=>o.add(new Option(`${i+1} · ${$('item').options[names.indexOf(p.name)].text}`,'p'+i)))
}
function clearProps(){for(const {g} of props)scene.remove(g);props.length=0}
function addProp(name,x=0,z=1){
  const i=names.indexOf(name),g=asset(furniture[i].scene,[1,.8,1,.4][i]);g.position.set(x,0,z);props.push({name,g});objects();$('object').value='p'+(props.length-1)
}
$('add').onclick=()=>{addProp($('item').value);view(true)}
$('remove').onclick=()=>{if(!$('object').value.startsWith('p'))return nudge($('item'),props.length?'先在「对象」下拉里选中一件道具，再点移除':'舞台上还没有道具：选好道具点「添加」');scene.remove(props.splice(+$('object').value.slice(1),1)[0].g);objects();render(true)}
$('key').onclick=()=>{pause();view(true);canvas.scrollIntoView({block:'center'})}
$('clear').onclick=()=>{const data=extras[current],id=$('object').value,who=k=>k==='cam'?'摄影机':'演员 '+'ABCDEF'[k];if(!data.keys?.[id])return nudge($('clear'),data.keys&&Object.keys(data.keys).length?'本镜可清除的落点在：'+Object.keys(data.keys).map(who).join('、'):'本镜还没有落点：切到俯视图点地面即写入');delete data.keys[id];render(true);$('notice').textContent='已清除 '+who(id)+' 在本镜的落点'}
canvas.onclick=e=>{
 if(!overhead)return
 pause();const v=new T.Vector3(e.offsetX/canvas.clientWidth*2-1,1-e.offsetY/canvas.clientHeight*2,0).unproject(plan),id=$('object').value
 if(id.startsWith('p'))props[+id.slice(1)].g.position.set(v.x,0,v.z)
 else{
  const s=shots[current],data=extras[current],frame=+(Math.min(1,Math.max(0,(t-s.start)/s.duration))).toFixed(5)
  const keys=data.keys??={};const list=keys[id]??=[]
  const k={frame,x:v.x-(id==='cam'?params.offset:0),z:v.z}
  keys[id]=[...list.filter(old=>old.frame!==frame),k].sort((a,b)=>a.frame-b.frame)
  $('notice').textContent=`已写入 ${t.toFixed(2)}s · ${keys[id].length} 个落点`
 }
 render(true)
}
$('motion').onchange=()=>{
 const data=extras[current],id=$('motion').value;delete data.motion;delete data.keys?.cam;data.template=id
 if(id)data.motion=buildShotPresetKeyframes({preset:motionLib.get(id),targetPosition:{x:0,z:0},stageSize:48}).map(({timeSec:frame,data:{pos,look,fov,roll}})=>({frame,x:pos.x/4,y:pos.y/4,z:pos.z/4,tx:look.x/4,ty:look.y/4,tz:look.z/4,fov,roll}))
 render(true)
}
function arrange(rows,data,i=0){script.value=rows.map(s=>[s.duration,s.size,s.move,s.subject,s.action].join('|')).join('\n');apply(data);jump(shots[i].start)}
$('retime').onclick=()=>{const duration=+$('dur').value;if(!(duration>=.1&&duration<=600))return nudge($('dur'),'时长须在 0.1–600 秒之间');arrange(shots.map((s,i)=>i===current?{...s,duration}:s),extras,current);$('notice').textContent=`第 ${current+1} 镜已改为 ${duration} 秒`}
$('drop').onclick=()=>{if(shots.length<2)return nudge($('drop'),'只剩 1 镜，不能再删：可直接改写镜头表');const gone=current+1;arrange(shots.filter((_,i)=>i!==current),extras.filter((_,i)=>i!==current));$('notice').textContent=`已删第 ${gone} 镜，余 ${shots.length} 镜`}
$('split').onclick=()=>{
 const i=current,s=shots[i],a=+(t-s.start).toFixed(3),b=+(s.duration-a).toFixed(3)
 if(Math.min(a,b)<.1||shots.length>=200)return $('notice').textContent='请定位到镜头内部，保留至少 0.1 秒。'
 const r=a/s.duration,rows=shots.slice(),data=extras.slice()
 function portion(lo,hi){
   const d=structuredClone(extras[i]);if(d.source){const [a,b]=d.source;d.source=[a+lo*(b-a),a+hi*(b-a)];delete d.qc}function cut(list){const at=f=>({...sampleSparseKeyframes(list,Math.max(list[0].frame,Math.min(list.at(-1).frame,f)),Object.keys(list[0])),frame:f});return [at(lo),...list.filter(k=>k.frame>lo&&k.frame<hi),at(hi)].map(k=>({...k,frame:(k.frame-lo)/(hi-lo)}))}
   for(const name of ['analysis','motion'])if(d[name])d[name]=cut(d[name]);for(const k in d.keys)d.keys[k]=cut(d.keys[k]);return d
 }
 rows.splice(i,1,{...s,duration:a},{...s,duration:b});data.splice(i,1,portion(0,r),portion(r,1));arrange(rows,data,i+1)
}
$('manual').onclick=()=>{$('reference').hidden=!$('reference').hidden}
function count(n){$('count').value=n;$('count').oninput()}
$('direct').onclick=()=>{
 if(!$('text').value.trim())return nudge($('text'),'先写一行调度，例如：全景推近，全员前行 3秒')
 const rows=[]
 for(const line of $('text').value.trim().split(/\n/)){
  const move=Object.keys(moves).find(k=>line.includes(moves[k])),size=Object.keys(sizes).find(k=>line.includes(sizes[k][0])),action=['静立','前行','后退','转身','横走','绕行'].find(k=>line.includes(k))
  if(!move&&!size&&!action)return $('notice').textContent='未识别这行调度：'+line
  rows.push([line.match(/([\d.]+)\s*秒/)?.[1]||4,size||'WS',move||'static',line.match(/[A-F]/)?.[0]||'all',action||'静立'].join('|'))
 }
 try{compile(rows.join('\n'))}catch(e){return $('notice').textContent=e.message}
 script.value=rows.join('\n');apply(rows.map(()=>({})));$('notice').textContent=`已编排 ${rows.length} 镜`
}
const marks=$('marks'),ctx=marks.getContext('2d');let picture,points=[]
function draw(){if(!picture)return;ctx.drawImage(picture,0,0,marks.width,marks.height);ctx.fillStyle='#caff59';ctx.font='bold 16px sans-serif';points.forEach(({u,v},i)=>{ctx.fillRect(u*marks.width-3,v*marks.height-3,7,7);ctx.fillText('ABCDEF'[i],u*marks.width+4,v*marks.height)})}
$('pic').onchange=async e=>{const file=e.target.files[0];if(!file)return
 try{picture=await createImageBitmap(file);points=[];marks.height=Math.min(800,310*picture.height/picture.width);draw();nudge($('place'),`已载入 ${picture.width}×${picture.height} 图片：依次点击人物脚底，再点「生成站位」`)}
 catch{picture=undefined;points=[];marks.height=1;draw();nudge($('pic'),'无法解码这张图，请换用 JPG、PNG 或 WebP')}finally{e.target.value=''}}
function tintAt(u,v){
 const c=document.createElement('canvas');c.width=c.height=6;const x=c.getContext('2d')
 x.drawImage(picture,(u-.005)*picture.width,(v-.09)*picture.height,picture.width*.01,picture.height*.01,0,0,6,6)
 try{const d=x.getImageData(0,0,6,6).data,rgb=[0,1,2].map(k=>Math.round(d.filter((_,i)=>i%4===k).reduce((a,b)=>a+b,0)/36));return '#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('')}catch{return 0}
}
marks.onclick=e=>{if(!picture||points.length>=6)return;points.push({u:e.offsetX/marks.clientWidth,v:e.offsetY/marks.clientHeight});draw()}
$('resetMarks').onclick=()=>{points=[];draw()}
$('place').onclick=()=>{if(!picture)return nudge($('pic'),'先选一张站位参考图');if(!points.length)return nudge($('marks'),'请在图片上依次点击人物脚底');selectedSource={image:picture};sourceFrame=null;anchors=points.map(({u,v})=>({x:(u-.5)*5,z:(v-.7)*4,color:tintAt(u,v)}));count(points.length);for(const d of extras){delete d.keys;delete d.analysis;delete d.ref;delete d.qc}view(true);$('notice').textContent=`已定位 ${points.length} 名演员`+(anchors.some(a=>a.color)?' · 已按脚点上方小样取色，素体下显示为色块':'')}
const attempts=[]
function drawAttempts(){
 $('attempts').replaceChildren(...attempts.map((task,i)=>{
 const row=node('div',''),b=button(task.label+' · '+task.state,()=>{const index=jobs.indexOf(task.job);if(index>=0)$('jobs').children[index].querySelector('button').click();else selectAttempt(task)})
 row.append(b);if(task.state==='失败'){b.dataset.error='true';row.append(button('重试本项',()=>runBatch(i)))}return row
 }))
}
$('videos').onchange=()=>{attempts.length=0;for(const f of $('videos').files)attempts.push({label:f.name,state:'未跑'});drawAttempts()}
$('batch').onclick=()=>runBatch()
async function runBatch(only){
 if($('batch').disabled)return
 const files=Array.from($('videos').files),all=[],log=[]
 if(!files.length)return nudge($('videos'),'请先选择视频文件，可多选；选好后点「分析并编译」','queue')
 $('batch').disabled=true;$('videos').disabled=true
 try{
 for(const [index,f] of files.entries()){if(only!==undefined&&index!==only)continue;const task=attempts[index];task.job=null;task.state="运行中";drawAttempts();try{
 const ref=remember(f);const rows=await analyse(f,n=>$('queue').textContent=[...log,`${f.name} · 第 ${n} 帧`].join('\n'));for(const row of rows){row.data.ref=ref;const r=compile(row.line)[0];jobs.push({master:{style:rig.value,mode:$('mode').value,swapped},label:f.name+' · '+row.data.source[0]+'s',row:r,data:row.data,thumbnail:row.thumbnail,preset,params:{...params,count:1},anchors:[],props:props.map(({name,g})=>({name,x:g.position.x,z:g.position.z}))})}
 task.job=jobs[jobs.length-rows.length];task.state="完成 · "+rows.length+" 镜";drawAttempts();paintJobs();all.push(...rows);log.push(`${f.name} · ${rows.length} 镜`)
 }catch(e){task.state='失败';drawAttempts();log.push(f.name+' · '+e.message)}}
 if(all.length&&all.length<=200){anchors=[];count(1);script.value=all.map(r=>r.line).join('\n');apply(all.map(r=>r.data))}
 else if(all.length>200)log.push('超过 200 镜，请分批处理。')
 $('queue').textContent=log.join('\n')
 }catch(e){$('queue').textContent=[...log,'批量编译中断：'+e.message].join('\n')}finally{$('batch').disabled=false;$('videos').disabled=false}
}
$('open').onclick=()=>$('project').click()
$('project').onchange=async e=>{
 try{
 const f=e.target.files[0];if(!f||f.size>80000000)throw Error()
 let text
 if(f.name.toLowerCase().endsWith('.zip')){
 const content=unzipSync(new Uint8Array(await f.arrayBuffer()),{filter:e=>e.name==='project.json'&&e.originalSize<30000000})
 if(!content['project.json'])throw Error();text=strFromU8(content['project.json'])
 }else text=await f.text()
 restore(JSON.parse(text))
 }catch{toast('无法读取：请确认是本站导出的 JSON 或 ZIP 工程包，且小于 80 MB')}finally{e.target.value=''}
}
function restore(j){
 const idx=presets.findIndex(p=>p[0]===j.preset),valid=p=>Number.isFinite(p.x)&&Number.isFinite(p.z)
 if(idx<0||![1,3].includes(j.version)||!Array.isArray(j.shots)||!Object.keys(params).every(k=>Number.isFinite(j.params[k])&&j.params[k]>=+$(k).min&&j.params[k]<=+$(k).max))throw Error()
 const rows=compile(j.shots.map(s=>[s.duration,s.size,s.move,s.subject,s.action].join('|')).join('\n'))
 const data=j.version===3?j.extras:rows.map(()=>({}))
 if(data.length!==rows.length||!(j.props||[]).every(p=>names.includes(p.name)&&valid(p))||!(j.anchors||[]).every(valid))throw Error()
 for(const d of data){if(!d||typeof d!=='object')throw Error();for(const track of [d.motion,d.analysis,...Object.values(d.keys||{})])if(track!==undefined&&(!Array.isArray(track)||!track.length||!track.every(k=>valid(k)&&Number.isFinite(k.frame))))throw Error()}
 load(idx);locks=new Set(j.desk?.locks||[]);$('ratio').value=j.desk?.ratio||'自动画幅';aspect();if(j.desk?.localSet)$('msg').textContent='本地布景需重选';chooseRig(j.master?.style||(j.master?.mode==='立方体'?'立方体':'原素体'));$('mode').value=j.master?.mode==='立方体'?'红白素体':j.master?.mode||'素体';swapped=!!j.master?.swapped;$('cast').value=j.master?.cast||'';for(const k of Object.keys(params)){$(k).value=j.params[k];$(k).oninput()}
 anchors=j.anchors||[];for(const prop of j.props||[])addProp(prop.name,prop.x,prop.z)
 arrange(rows,data);jump(Math.min(total,Math.max(0,+j.t||0)));refs.clearAll(j.referenceSlots);render(true);$('notice').textContent='工程已载入'+(j.referenceSlots?.length?' · 本地演员须重选 GLB':'')
}
$('record').onclick=()=>capture(false)
$('draft').onclick=()=>capture(true)
async function capture(draft){
 if(recording||!window.MediaRecorder||!canvas.captureStream)return toast('浏览器不支持录制')
 const top=overhead,before=t,k=draft?480/Math.min(canvas.clientWidth,canvas.clientHeight):0,size=k?[2*Math.round(canvas.clientWidth*k/2),2*Math.round(canvas.clientHeight*k/2)]:null,trigger=draft?$('draft'):$('record'),label=trigger.textContent
 pause();view(false);t=0
 if(size){renderer.setSize(size[0],size[1],false);camera.aspect=size[0]/size[1];camera.updateProjectionMatrix()}
 render();recording=true
 const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'
 const stream=canvas.captureStream(30),chunks=[]
 try{
 const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000})
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 const done=new Promise((resolve,reject)=>{rec.onstop=resolve;rec.onerror=reject})
 document.querySelectorAll('header,main,.flow').forEach(el=>el.inert=true);rec.start();trigger.textContent='渲染中…';const start=performance.now(),frames=Math.round(total*24)
 let f=0
 while(draft?f<frames:t<total){await new Promise(requestAnimationFrame)
  if(draft){f=Math.min(frames,Math.floor((performance.now()-start)*24/1000));t=f/24}
  else t=Math.min(total,(performance.now()-start)*params.speed/1000)
  render()}
 rec.stop();await done;if(!chunks.length)throw Error();download(new Blob(chunks,{type:'video/webm'}),draft?'draft-480p.webm':'webm')
 }catch{toast('录制失败，请使用支持 WebM 的浏览器')}finally{document.querySelectorAll('header,main,.flow').forEach(el=>el.inert=false);stream.getTracks().forEach(tr=>tr.stop());recording=false;trigger.textContent=label;if(size)resize();jump(Math.min(before,total));view(top)}
}

export const SCENE_SCHEMA = 'dsh.director.scene/v2';
export function emptyScene(meta = {}) {
  return {
    version: 2,
    schema: SCENE_SCHEMA,
    meta: { ...meta, createdAt: meta.createdAt || new Date().toISOString() },
    studio: { stageSize: 'standard_10x10', groundTheme: 'grid_gray', sculptStamps: [] },
    layers: [{ id: 'layer-base', name: 'Base', visible: true, locked: false }],
    figures: [],
    props: [],
    cameras: [],
    lights: [],
    pathSources: [],
    actionSources: [],
    rigs: [],
    markers: [],
    recycleBin: [],
    timeline: { fps: 24, durationFrames: 120, tracks: [] },
  };
}
function softClampDistance(rawDist, minSafeDist) {
  if (rawDist >= minSafeDist) return rawDist;
  const deficit = minSafeDist - rawDist;
  const cushion = 0.08 * (1.0 - Math.exp(-deficit / 0.15));
  return minSafeDist - cushion;
}

function node(tag,text,cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;return el
}
function button(label,fn){const b=node('button',label);b.onclick=fn;return b}
function register(b,category,note){b.className='dd-template-card';b.dataset.category=category;b.append(node('small',note));registry.push(b)}
function filter(){const q=$('query').value.trim().toLowerCase(),cat=document.querySelector('.dd-chip.active').textContent;for(const b of registry)b.hidden=(cat!=='全部'&&cat!==b.dataset.category)||!b.textContent.toLowerCase().includes(q)}
$('query').oninput=filter
for(const b of document.querySelectorAll('.dd-chip'))b.onclick=()=>{document.querySelector('.dd-chip.active').classList.remove('active');b.classList.add('active');filter()}
function remember(file){const id=crypto.randomUUID();sources.set(id,file);return id}
function pack(one=false){
 const rows=one?[shots[current]]:shots,meta=one?[extras[current]]:extras,duration=one?rows[0].duration:total
 const director=emptyScene({source:'web',validation:'draft'})
 director.timeline.durationFrames=Math.ceil(duration*24)
 director.figures=Array.from({length:params.count},(_,i)=>({id:'actor-'+i,asset:rig.value==='高级白模'?'stage-motion.glb':rig.value==='原素体'?'actor.glb':'cube',variant:i%2?'slim':'broad'}));director.cameras=[{id:'cam',lens:params.lens}]
 director.props=props.map(({name,g},i)=>({id:'prop-'+i,name,x:g.position.x,z:g.position.z}))
 const output=rows.map((r,i)=>{const start=one?0:r.start;const samples=trajectory(r).map(k=>({...k,time:k.time-r.start+start}));director.timeline.tracks.push({id:'shot-'+i,startFrame:Math.round(start*24),endFrame:Math.round((start+r.duration)*24),kind:r.move});return {...r,index:i,start,trajectory:samples}})
 return structuredClone({version:3,desk:{locks:[...locks],ratio:$('ratio').value,localSet:!!stageProp},referenceSlots:refs.slots(),master:{mode:$('mode').value,swapped,style:rig.value,cast:$('cast').value},director,anchors,props:director.props,extras:meta,preset:presets[preset][0],params,total:duration,t:one?0:t,shots:output})
}
function savePack(j){download(new Blob([JSON.stringify(j)],{type:'application/json'}),'json')}
$('single').onclick=()=>savePack(pack(true))
function saveTemplate(j,label){const b=button(label,()=>restore(structuredClone(j)));register(b,'本机','本机工程 · 仅草稿');document.querySelector('nav').append(b)}
const storageKey='director-drafts-v3'
$('saveLocal').onclick=()=>{try{const list=JSON.parse(localStorage.getItem(storageKey)||'[]'),j=pack();const name=`草稿 ${list.length+1} · ${j.shots.length} 镜`;list.push({name,j});localStorage.setItem(storageKey,JSON.stringify(list));saveTemplate(j,name);extras[current].saved=true;phases(extras[current]);$('notice').textContent='草稿已保存 · 源视频未存储'}catch{$('notice').textContent='本机空间不足，请导出 JSON'}}
function paintJobs(){
 $('jobs').replaceChildren()
 jobs.forEach((job,i)=>{
  const card=node('article',`${i+1} · ${job.label}`)
  if(job.thumbnail){const im=new Image();im.src=job.thumbnail;im.width=80;im.style.display='block';card.append(im)}
  const open=()=>{restore(structuredClone({version:3,master:job.master,preset:presets[job.preset][0],params:job.params,props:job.props,anchors:job.anchors,shots:[job.row],extras:[job.data]}));activeJob=job;job.compiled=true;paintJobs();render(true)}
  card.classList.toggle('active',job===activeJob);card.append(node('small',`${job.row.duration}s · ${moves[job.row.move]} · ${job.compiled?'已编译':'待单镜编译'} · ${job.data.analysis?'估计':'人工'} / 未审`),button('编译预览',open),button('导出',()=>{open();savePack(pack(true))}),button('移除',()=>{jobs.splice(i,1);if(activeJob===job)resetSelection();render(true);paintJobs()}));$('jobs').append(card)
 })
}
$('enqueue').onclick=()=>{const j=pack(true);jobs.push({master:j.master,preset,label:$('title').textContent,params:j.params,anchors:j.anchors,props:j.props,row:j.shots[0],data:j.extras[0]});paintJobs();$('notice').textContent=`已入队 · 队列共 ${jobs.length} 镜`}
$('assemble').onclick=()=>{
 if(!jobs.length)return nudge($('enqueue'),'队列是空的：调好一镜后点「当前镜入队」，再回来合编','queue')
 if(jobs.length>200)return $('queue').textContent='队列超过 200 镜，请分批合编'
 const first=jobs[0];if(jobs.some(j=>j.preset!==first.preset||JSON.stringify([j.props,j.anchors,j.params])!==JSON.stringify([first.props,first.anchors,first.params])))return $('queue').textContent='布景或全局参数不同，请分组导出。'
 restore(structuredClone({version:3,master:first.master,preset:presets[first.preset][0],params:first.params,props:first.props,anchors:first.anchors,shots:jobs.map(j=>j.row),extras:jobs.map(j=>j.data)}))
}
$('more').onclick=()=>count(params.count+1);$('less').onclick=()=>count(params.count-1);$('object').onchange=()=>{updateLock();render(true)}
$('cast').oninput=()=>{objects();if(shots)cutList()}
$('solve').onclick=()=>{
 const s=shots[current],d=extras[current],keys=d.keys??={},obs=props.map(({g})=>{const b=new T.Box3().setFromObject(g);return {minX:b.min.x-.22,maxX:b.max.x+.22,minZ:b.min.z-.22,maxZ:b.max.z+.22}})
 let blocked=0,turns=0
 const start=sample(s,0).cast,end=sample(s,1).cast
 for(let i=0;i<params.count;i++){
  if(locks.has(String(i)))continue
  const a=start[i],b=end[i];for(let j=0;j<i;j++){const dx=b.x-end[j].x,dz=b.z-end[j].z,r=Math.hypot(dx,dz);if(r<.65)b.x=end[j].x+Math.sign(dx||1)*softClampDistance(r,.65)}
  const via=solveSafeTrajectory(a,b,obs);if(via.some((pt,k)=>k&&obs.some(o=>lineSegmentIntersectsAABB(via[k-1],pt,o)))){blocked++;continue}
  const list=keys[i]||[{frame:0,x:a.x,z:a.z},{frame:1,x:b.x,z:b.z}]
  if(list.length>2){blocked++;continue}
  keys[i]=via.map(({x,z},k)=>({frame:k/(via.length-1),x,z}));turns+=via.length-2
 }
 $('notice').textContent=`${params.count} 人 · 新增 ${turns} 拐点 · ${blocked} 路待手调（复杂轨迹保留）`;render(true)
}
function drawTracks(){
 $('lanes').replaceChildren()
 for(const [type,label] of [['camera','摄影机'],['figure','演员'],['action','动作']]){
  const row=node('div','','dd-track-row'),lane=node('div','','dd-track-lane');row.append(node('span',label,'dd-track-label type-'+type),lane);$('lanes').append(row)
  for(const s of shots){const d=extras[s.index],clip=node('div',type==='camera'?(motionLib.get(d.template)?.label||moves[s.move]):type==='figure'?s.subject:s.action,'dd-clip type-'+type);clip.style.left=s.start/total*100+'%';clip.style.width=s.duration/total*100+'%';clip.onclick=()=>jump(s.start);lane.append(clip)
   const keys=type==='camera'?d.keys?.cam||d.motion||d.analysis:type==='figure'?Object.entries(d.keys||{}).filter(([k])=>k!=='cam').flatMap(([,v])=>v):[]
   for(const k of (keys||[]).slice(0,40)){const time=s.start+k.frame*s.duration,b=button('',()=>jump(time));b.title=`F${Math.round(time*24)}`;b.className='dd-keyframe type-'+type;b.style.left=time/total*100+'%';lane.append(b)}
  }lane.append(node('i','','dd-playhead'))
 }
}
const phaseNames=['切镜与预处理','内参估计','二维证据采集','相机与人体求解','白模布局','屏幕空间对照','五维 QC','模板入库']
let activeJob=null, attempt=null, revision=0
function phases(d){
 const labels=attempt?[attempt.state,...Array(7).fill('未跑')]:[d.source?(d.analysis?'完成 · 已切镜':'人工分段'):'未跑 · 人工镜表','未测 · 使用设定焦距',d.analysis?`完成 · ${d.analysis.length} 帧`:sourceFrame?'人工参考':'未跑',d.analysis?(d.moving?'估计 · 单前景':'估计 · 主体待核'):'人工调度','完成 · 已渲染',sourceFrame?'完成 · 已取帧':'未跑 · 无对照帧',d.qc?'部分实测 · 待审':'未测 · 缺标注',d.saved?'已存草稿 · 未审':'未入库']
 $('taskName').textContent=attempt?.label||activeJob?.label||`${$('title').textContent} · 镜 ${current+1}`
 $('phases').replaceChildren(...labels.map((v,i)=>{const a=node('span','Stage '+i+' · '+phaseNames[i]);a.dataset.state=v.split(' · ')[0];a.append(node('em',v));return a}))
}
function invalidate(){
 revision++;frameToken++;marksQC=[];sourceFrame=null;qcKey='';$('qc').replaceChildren();$('truth').getContext('2d').clearRect(0,0,360,500);$('white').getContext('2d').clearRect(0,0,360,500)
 for(const d of extras){delete d.qc;delete d.saved}
}
function selectAttempt(task){pause();attempt=task;activeJob=null;invalidate();phases({});$('qc').textContent='未测 · 此任务没有可用帧';$('info').textContent=task.state+' · 舞台保留上一工程';paintJobs()}
function resetSelection(){attempt=null;activeJob=null;invalidate();paintJobs()}
function reviewFrame(s,force){
 if(attempt){phases({});return}
 const d=extras[s.index],key=[revision,s.index,d.ref,t,canvas.width,canvas.height].join(':');if(qcKey!==key){if(extras[current])delete extras[current].qc;qcKey=key;marksQC=[];sourceFrame=null;frameToken++;delete d.qc;$('qc').textContent='未测 · 等待本帧参考';$('truth').getContext('2d').clearRect(0,0,360,500)}
 if(force||!playing||$('taskName').dataset.index!==String(s.index)){phases(d);$('taskName').dataset.index=s.index}
 if(!$('review').open||playing)return
 if(overhead){$('white').getContext('2d').clearRect(0,0,360,500);$('qc').textContent='请切回摄影机对帧';return}
 const a=$('truth'),b=$('white');b.width=a.width=360;b.height=a.height=Math.round(360/camera.aspect);b.getContext('2d').drawImage(canvas,0,0,b.width,b.height)
 if(!sources.has(d.ref)){if(selectedSource?.image){sourceFrame=selectedSource.image;showQC()}else showQC();return}
 if(sourceFrame){showQC();return}
 const token=++frameToken,video=document.createElement('video'),url=URL.createObjectURL(sources.get(d.ref));video.muted=true;video.playsInline=true
 video.onloadedmetadata=()=>{video.currentTime=Math.min(video.duration-.01,d.source[0]+(t-s.start)/s.duration*(d.source[1]-d.source[0]))}
 video.onseeked=()=>{URL.revokeObjectURL(url);if(token!==frameToken)return;sourceFrame=video;showQC();phases(d)}
 video.onerror=()=>{URL.revokeObjectURL(url);if(token===frameToken)showQC()};video.src=url
}
function showQC(){
 if(attempt||playing||overhead)return
 const c=$('truth'),ctx=c.getContext('2d'),d=extras[current],a=actors[0].g.position,project=y=>new T.Vector3(a.x,y,a.z).project(camera),foot=project(0),head=project(1.8)
 const w=sourceFrame?.videoWidth||sourceFrame?.width,h=sourceFrame?.videoHeight||sourceFrame?.height
 ctx.clearRect(0,0,c.width,c.height);if(sourceFrame)ctx.drawImage(sourceFrame,0,0,c.width,c.height)
 for(const pt of marksQC){ctx.fillStyle='#ffad52';ctx.fillRect(pt.x*c.width-3,pt.y*c.height-3,6,6)}
 let size='未测 · 需头脚双点',composition='未测 · 需脚点标注',movement='未测 · 无独立轨迹'
 if(marksQC.length===2&&sourceFrame){const [top,bottom]=marksQC;const px=Math.hypot(((foot.x+1)/2-bottom.x)*w,((1-foot.y)/2-bottom.y)*h);size='实测 · 手标投影高度差 '+Math.abs((head.y-foot.y)/2-(bottom.y-top.y)).toFixed(3)+' H';composition='实测 · 手标脚点差 '+px.toFixed(1)+' px';d.qc={time:t,points:marksQC,px,size,width:w,height:h,lens:camera.getFocalLength()};phases(d)}
 if(d.analysis){const end=sample(shots[current],1),begin=sample(shots[current],0);movement=`估算 · 横移差 ${Math.abs(end.eye[0]-begin.eye[0]-d.analysis.at(-1).cam).toFixed(2)}m（同源估计，不判通过）`}
 const dims=['景别 · '+size,'角度 · 未测 · 缺少标定与角度真值','构图 · '+composition,'运镜 · '+movement,'运镜纪律 · '+disciplineText(shots[current])]
 const techRow='技术规格 · '+(w?`实测尺寸 ${w}×${h} → ${canvas.width}×${canvas.height}，帧率未测 · 无逐帧时间戳`:'未测 · 缺少本地参考')
 const qcState=text=>text.includes('未测')?'unknown':text.includes('不足')||text.includes('不判通过')?'warn':'ok'
 const lights=node('div','','dd-qc-lights')
 dims.forEach(text=>{const dot=node('span','','dd-qc-dot');dot.dataset.state=qcState(text);dot.title=text;lights.append(dot)})
 $('qc').replaceChildren(lights,...dims.map(x=>node('div',x)),node('div',techRow))
}
$('review').ontoggle=()=>{if($('review').open){pause();view(false)}}
$('truth').onclick=e=>{if(!sourceFrame||overhead)return;if(marksQC.length===2)marksQC=[];marksQC.push({x:e.offsetX/e.target.clientWidth,y:e.offsetY/e.target.clientHeight});showQC()}
$('resetQC').onclick=()=>{marksQC=[];delete extras[current].qc;render(true)}
$('correct').onclick=()=>{if(overhead)return nudge($('correct'),'请先点「摄影机」回到机位视图再校正','qc');if(!sourceFrame)return nudge($('correct'),'没有可对照的参考帧：本镜需绑定原片或参考图','qc');if(marksQC.length!==2)return nudge($('truth'),'请先在左图点标演员 A 的头顶和脚底两点','qc');const pt=marksQC[1],ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(pt.x*2-1,1-pt.y*2),camera);const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());if(!hit||hit.length()>12)return $('notice').textContent='标注超出舞台';const d=extras[current],s=shots[current],f=(t-s.start)/s.duration;d.keys??={};const list=d.keys[0]||[0,1].map(frame=>({frame,...sample(s,frame).cast[0]}));d.keys[0]=[...list.filter(k=>k.frame!==f),{frame:f,x:hit.x,z:hit.z}].sort((a,b)=>a.frame-b.frame);render(true)}
const boardFor=[['#reference','mark'],['#localRig','feedback'],['#mocap','license'],['dialog','invalid'],['.dd-template-rail','queue'],['#review','qc'],['#monitor','msg'],['.dd-inspector','notice']]
let toastTimer=0
function toast(text){const el=$('toast');el.textContent=text;el.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('on'),7000)}
function nudge(control,text,board){
 const hit=board?null:boardFor.find(([sel])=>control.closest(sel)),el=board?$(board):hit?$(hit[1]):null
 control.scrollIntoView({block:'center'})
 // 就近状态行在视野内才写它；不在视野内（栏内滚动、手机单列）改用浮动提示，保证提示一定看得见
 const box=el?.getBoundingClientRect()
 if(el&&box.width&&box.bottom>0&&box.top<innerHeight)el.textContent=text;else toast(text)
 control.classList.remove('dd-nudge');void control.offsetWidth;control.classList.add('dd-nudge')
}
const canaries=[['3.2 背景现身',2,1,[[1.5,-1]],[[0,0]]],['5.7 反向跟拍',0,2,[[-.8,-1],[.8,-1]],[[-.65,1],[.65,.7]]],['6.2 前景让位',3,3,[[-.5,1],[.5,1],[0,-1]],[[-2,1],[2,1],[0,0]]]]
for(const [label,room,n,a,b] of canaries){
 const run=()=>{load(room);count(n);script.value=`5|WS|${n===2?'pull':'push'}|all|前行`;apply([{note:label+' · 原创调度，遮挡和相位待审',keys:Object.fromEntries(a.map(([x,z],i)=>[i,[{frame:0,x,z},{frame:1,x:b[i][0],z:b[i][1]}]]))}]);$('motion').value=['','dolly_push_slow','hero_follow','truck_left'][n];$('motion').onchange()}
 const el=button(label,run)
 cases.push({el,run:()=>{run();jump(shots[0].start)}})
 register(el,'第一卷','第一卷 · 金丝雀候选 / 未验收');document.querySelector('nav').append(el)
}
try{for(const {name,j} of JSON.parse(localStorage.getItem(storageKey)||'[]'))saveTemplate(j,name)}catch{}
for(const id of ['more','less','add','remove','solve','clear','stage','retime','drop','split','place','motion','count','lens','offset','stride','spacing','speed']){
 const control=$(id);control.addEventListener(control.type==='range'?'input':id==='motion'?'change':'click',()=>{attempt=null;invalidate()},true)
}
$('review').addEventListener('toggle',()=>{if(!$('review').open){invalidate();phases(extras[current])}})


let swapped=false
const red=new T.MeshStandardMaterial({color:0xd82a32}),green=new T.Color(0x00df39),normal=scene.background,defaultFog=scene.fog,pillRoot=group(scene),pills=buildPills()
const blocks=actors.map(()=>part(scene,0,.9,0,.62,1.8,.47)),skins=blocks.map(()=>new T.MeshStandardMaterial({color:0xf1eee7,roughness:.78}))
blocks.forEach(b=>b.visible=false)
const greyMat=new T.MeshStandardMaterial({color:0x8d9298,roughness:.85}),greySky=new T.Color(0x8f959b)
const backdrop=scene.children.filter(o=>!o.isLight&&o!==pillRoot&&![...original,...premium].some(a=>a.g===o)&&!blocks.includes(o)&&o!==paths&&o!==gizmo.getGroup()),backdropMeshes=backdrop.flatMap(o=>{const m=[];o.traverse(x=>{if(x.isMesh)m.push(x)});return m})
for(const m of backdropMeshes)m.userData.paint=m.material
let greyOn=false
function buildPills(){
 const body=new T.CapsuleGeometry(.17,1.41,6,20)
 return pillPairs.map(([,a,b])=>{
  const c=document.createElement('canvas');c.width=8;c.height=256;const ctx=c.getContext('2d')
  for(let k=0;k<8;k++){ctx.fillStyle=k%2?b:a;ctx.fillRect(0,k*32,8,32)}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  const g=group(pillRoot),shell=new T.Mesh(body,new T.MeshStandardMaterial({map:tex,roughness:.6})),dot=new T.Mesh(new T.SphereGeometry(.05,16,12),new T.MeshStandardMaterial({color:0xffffff}))
  shell.position.y=.875;shell.castShadow=true;dot.position.set(0,1.6,.15);g.add(shell,dot);g.visible=false
  return g
 })
}
function onStage(){return [...standIns,...blocks,...pills].filter(o=>o.g?o.g.visible:o.visible).length+refs.shown()}
function skin(){
 const mode=$('mode').value,box=rig.value==='立方体',pill=mode===PILL,key=mode==='红白绿幕'&&!overhead,n=params.count
 scene.background=key?green:pill?greySky:normal;scene.fog=key?null:defaultFog
 if(pill!==greyOn){greyOn=pill;for(const m of backdropMeshes)m.material=pill?greyMat:m.userData.paint}
 for(const o of backdrop)o.visible=!key&&(!sets.includes(o)||o===sets[preset]);for(const p of props)p.g.visible=!key
 actors.forEach(({g},i)=>{
  const b=blocks[i],p=pills[i],on=i<n
  skins[i].color.set(!key&&anchors[i]?.color||(mode!=='素体'&&i%2===Number(swapped)?0xd82a32:0xf1eee7))
  b.visible=box&&on;b.position.copy(g.position);b.position.y=.9;b.rotation.copy(g.rotation);b.material=skins[i]
  p.visible=pill&&on;p.position.copy(g.position);p.rotation.copy(g.rotation)
  g.visible=!box&&!pill&&on;g.traverse(o=>{if(o.isMesh)o.material=skins[i]})
 })
 for(const a of standIns)if(!actors.includes(a))a.g.visible=false
}
const castNames=()=>$('cast').value.split(/[\s,，、;；]+/).filter(Boolean)
const lookOf=i=>$('mode').value===PILL?pillPairs[i][0]+'条纹胶囊':$('mode').value!=='红白绿幕'&&anchors[i]?.color?'参考图取色':i%2===Number(swapped)?'红':'白'
function roles(){return actors.slice(0,params.count).map((_,i)=>'ABCDEF'[i]+(castNames()[i]?'（'+castNames()[i]+'）':'')+'：'+lookOf(i)).join('、')}
$('mode').onchange=()=>{if($('mode').value==='立方体'){chooseRig('立方体');$('mode').value='红白素体'}else if(rig.value==='立方体')chooseRig('高级白模');invalidate();render(true)};$('swap').onclick=()=>{swapped=!swapped;if(!$('mode').selectedIndex)$('mode').selectedIndex=1;$('mode').onchange()}
function sample(s,u){
 const now=basic(s,u),prev=shots[s.index-1]
 if(!prev||!extras[s.index]?.linked)return now
 const last=basic(prev,1),mix=T.MathUtils.smoothstep(u,0,1)
 if(u<=0)return last
 if(u>=1)return now
 for(const field of ['eye','target'])now[field]=now[field].map((v,i)=>T.MathUtils.lerp(last[field][i],v,mix))
 now.cast.forEach((a,i)=>{for(const k of ['x','z','yaw','step'])a[k]=T.MathUtils.lerp(last.cast[i][k],a[k],mix)})
 for(const k of ['lens','roll'])now[k]=T.MathUtils.lerp(last[k]||0,now[k]||0,mix)
 if(last.fov||now.fov){const angle=f=>f.fov||360/Math.PI*Math.atan(camera.getFilmHeight()/(2*f.lens))*f.lens/35;now.fov=T.MathUtils.lerp(angle(last),angle(now),mix)}
 return now
}
$('linkShot').onclick=()=>{if(!current)return;extras[current].linked=!extras[current].linked;invalidate();jump(shots[current].start);render(true)}
const disciplineCache=new Map()
function discipline(s){
 const key=revision+':'+s.index+':'+s.duration
 if(disciplineCache.has(key))return disciplineCache.get(key)
 const path=trajectory(s),first=path[0];let metres=0,lens=0,roll=0
 for(const k of path){metres=Math.max(metres,Math.hypot(k.eye[0]-first.eye[0],k.eye[1]-first.eye[1],k.eye[2]-first.eye[2]));lens=Math.max(lens,Math.abs(k.lens-first.lens));roll=Math.max(roll,Math.abs((k.roll||0)-(first.roll||0)))}
 const moving=metres>.05||lens>.5||roll>.01,held=s.duration>=2
 const verdict={cameraTravel:+metres.toFixed(2),cameraMoving:moving,holdsTwoSeconds:held,discipline:moving?held?'达标':'不足 2 秒':'相机未动'}
 if(disciplineCache.size>600)disciplineCache.clear()
 disciplineCache.set(key,verdict);return verdict
}
const disciplineText=s=>{const d=discipline(s);return `镜 ${s.index+1} · 位移 ${d.cameraTravel} m · ${d.cameraMoving?'相机在动':'相机未动（仅机位研究，不宜单独送生成）'} · ${d.holdsTwoSeconds?'不少于 2 秒':'不足 2 秒'}`}
function cuts(){return shots.map((r,i)=>{const d=extras[i],source=d.source||null,raw=source?+(source[1]-source[0]).toFixed(6):r.duration;return {shot:i+1,source,originalSeconds:raw,rhythm:r.duration<2?'快':r.duration<5?'中':'缓',projectIn:r.start,projectSeconds:r.duration,ceilSeconds:Math.ceil(raw),transition:d.linked?'连续':source?(source[0]===0?'素材起始':d.analysis?'硬切候选':'人工切点'):i?'人工切点':'工程起始',linked:!!d.linked,...discipline(r)}})}
function cutList(){
 $('linkShot').disabled=current===0;$('linkShot').textContent=extras[current].linked?'解除续接':'续接前镜';$('identity').textContent='母版身份 · '+roles()
 $('cuts').replaceChildren(...cuts().map((r,i)=>{const b=button(`${r.shot} / ${r.transition} · ${r.rhythm}`,()=>jump(r.projectIn));b.append(node('small',`${r.source?r.source.join('–')+'s':'工程 '+r.projectIn.toFixed(2)+'s'} · 建议 ${r.ceilSeconds}s`));return b}))
}
const jsonOut=value=>download(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),'json')
$('sheet').onclick=()=>jsonOut(cuts())
function prompt(reverse){
 const labels=cuts().map((c,i)=>{const s=shots[i],d=extras[i],p=sample(s,0),q=sample(s,1),xyz=v=>v.map(a=>a.toFixed(2)).join(',');return `镜 ${i+1}｜${c.transition}｜${c.source?'原片 '+c.source.join('–')+'s':'工程 '+s.start.toFixed(2)+'s'}，时长 ${s.duration}s，生成建议 ${c.ceilSeconds}s；${sizes[s.size][0]}，${d.station||'原机位'}，${motionLib.get(d.template)?.label||moves[s.move]}，${p.lens}mm；机位 ${xyz(p.eye)} → ${xyz(q.eye)}；${s.subject} ${s.action}；${p.cast.map((a,k)=>'ABCDEF'[k]+' '+xyz([a.x,a.z])+' → '+xyz([q.cast[k].x,q.cast[k].z])).join('；')}`})
 const pill=$('mode').value===PILL,issues=cuts().filter(c=>c.discipline!=='达标')
 const head=pill?(reverse?'胶囊预演反推｜参考片只提供两样东西：机位怎么走、人怎么走。按下方命名把胶囊换成角色，保持机位、走位、朝向与节拍；成片里不得出现任何胶囊、条纹人形或替身。':'胶囊参考片生成｜随提示词附上灰模参考视频。片中每个条纹胶囊代表一位角色，见下方命名；灰色几何体只交代站位与空间关系，布景按文字重建。成片里不得出现任何胶囊、条纹人形、替身或灰色几何体。'):(reverse?'预演反推渲染｜将立方体替换为角色资产，保持地面落点、视轴与首尾帧。':'阶段一 · 白模生成｜去除肖像和服装细节，保持红白身份、肢体朝向、遮挡先后和运动节拍。单色绿幕，静音生成。')
 const rule='运镜纪律：'+(issues.length?issues.map(c=>`镜 ${c.shot} ${c.discipline}`).join('；'):`全部 ${shots.length} 镜相机均在动，且每镜不少于 2 秒`),tail=(pill?'\n布景重建：'+presets[preset][1]+'。按剧本文字重建陈设、材质与光线，不沿用参考片里的灰色方块。':reverse?'':'\n阶段二 · 二创转绘｜以白模动画为运动参考，按角色映射替换为已授权角色图，移除绿幕，保持镜位和切点。按原时码裁去补时，再合回获授权原音轨。')+'\n'+rule
 const text=head+'\n'+(pill?'替身命名':'角色映射')+'：'+roles()+'\n'+labels.join('\n')+tail
 download(new Blob([text],{type:'text/plain;charset=utf-8'}),'txt')
}
$('prompts').onclick=()=>prompt(false);$('reverse').onclick=()=>prompt(true)
$('story').onclick=()=>{
 pause();$('invalid').textContent='';$('fields').replaceChildren()
 shots.forEach((s,i)=>{const row=node('section',''),d=extras[i];function field(label,v,options){const el=document.createElement(options?'select':'input');if(options)for(const [k,n] of Object.entries(options))el.add(new Option(n,k));else{el.type='number';el.step='any'}el.value=v;const l=node('label',label);l.append(el);row.append(l);return el}
 const opts=v=>Object.fromEntries(v.map(a=>[a,a]));field('镜 '+(i+1),s.subject,opts(['all',...new Set([...Array.from('ABCDEF'.slice(0,params.count)),s.subject])])).title='镜头主体';field('秒数',s.duration);field('景别',s.size,Object.fromEntries(Object.entries(sizes).map(([k,v])=>[k,v[0]])));field('机位',d.station||'原机位',opts(['原机位','高机位','低机位']));field('运镜',s.move,moves);field('位置',d.position||0);field('运动',s.action,opts(['前行','后退','转身','横走','绕行','静立']));field('切点',s.start).disabled=!i;$('fields').append(row)})
 $('editor').showModal()
}
$('cancel').onclick=()=>$('editor').close()
$('compileRows').onclick=()=>{
 const rows=[],data=[]
 for(const [i,row] of Array.from($('fields').children).entries()){
 const [subject,duration,size,station,move,position,action,cut]=Array.from(row.querySelectorAll('select,input'),e=>e.value),old=shots[i],d=structuredClone(extras[i]);if(!duration||!position||!cut||Math.abs(+position)>10)return $('invalid').textContent='请填写数值，位置在 ±10 米内'
 if(i&&+cut!==old.start)rows[i-1].duration=+(+cut-rows.slice(0,-1).reduce((a,r)=>a+r.duration,0)).toFixed(6)
 if(move!==old.move||size!==old.size||action!==old.action||subject!==old.subject){delete d.motion;delete d.analysis;delete d.template;delete d.moving;delete d.keys}
 rows.push({subject,duration:+duration,size,move,action});data.push({...d,station,position:+position})
 }
 if(rows.some(r=>!(r.duration>=.1&&r.duration<=600)))return $('invalid').textContent='切点须递增，每镜 0.1–600 秒'
 arrange(rows,data);$('editor').close()
}
$('contact').onclick=async()=>{
 pause();const before=t,top=overhead,c=document.createElement('canvas'),ctx=c.getContext('2d'),rows=cuts();c.width=640;c.height=rows.length*204;ctx.fillStyle='#101722';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='white';ctx.font='14px sans-serif';$('contact').disabled=true
 try{view(false);for(const [i,r] of rows.entries()){
 const d=extras[i],y=204*i;ctx.fillText(`镜 ${i+1} · ${r.transition}　${r.originalSeconds}s → ${r.ceilSeconds}s　参考 / 白模`,10,y+19);jump(shots[i].start+shots[i].duration/2);ctx.drawImage(canvas,322,y+25,316,176)
 if(sources.has(d.ref)&&d.source){const v=document.createElement('video'),url=URL.createObjectURL(sources.get(d.ref));v.muted=true;v.playsInline=true;try{await new Promise((ok,no)=>{v.onloadedmetadata=()=>v.currentTime=(d.source[0]+d.source[1])/2;v.onseeked=ok;v.onerror=no;v.src=url;setTimeout(no,5000)});ctx.drawImage(v,2,y+25,316,176)}catch{ctx.fillText('参考解码失败',12,y+100)}finally{URL.revokeObjectURL(url)}}else if(selectedSource?.image)ctx.drawImage(selectedSource.image,2,y+25,316,176);else ctx.fillText('未绑定原片',12,y+100)
 }c.toBlob(blob=>{if(blob)download(blob,'png');else $('notice').textContent='接触表过大，请分批导出'})}finally{jump(before);view(top);$('contact').disabled=false}
}
let mocap=null
$('motionFile').onchange=async e=>{
 const file=e.target.files[0];mocap=null;$('handoff').disabled=true;if(!file)return
 const head=await file.slice(0,2048).text(),format=/^\s*HIERARCHY\s+ROOT\b/i.test(head)?'BVH':/^(Kaydara FBX Binary|; FBX)/.test(head)?'FBX':''
 if(!format||!file.name.toUpperCase().endsWith('.'+format))return $('license').textContent='格式不符，未导入'
 mocap={format,bytes:file.size,adapter:'metadata-only',retargeted:false,modelInvoked:false,license:'未核权；GVHMR / SMPL-X 非商用，仅研究',output:'接口清单，不含骨骼或动作文件'};$('license').textContent=format+' 文件头匹配 · 仅元数据';$('handoff').disabled=false
}
$('handoff').onclick=()=>{if(mocap)jsonOut(mocap)}
if(new URLSearchParams(location.search).has('inspectRig'))window.viewReadout=()=>({overhead,drawn,plan:$('plan').getAttribute('aria-pressed'),cam:$('cam').getAttribute('aria-pressed')})
if(new URLSearchParams(location.search).has('inspectRig'))window.stageReadout=()=>({meter:$('meter').textContent,rig:rig.value,mode:$('mode').value,standIns:standIns.map(a=>a.g.visible),blocks:blocks.map(b=>b.visible),pills:pills.map(p=>p.visible),proxies:refs.shown()})
if(new URLSearchParams(location.search).has('inspectRig'))window.rigReadout=()=>actors.slice(0,params.count).map(({g,actions})=>{
 const bone=g.getObjectByName('thigh_l')||g.getObjectByName('Head')
 const box=new T.Box3().setFromObject(g,true)
 return {bone:bone?.name,q:bone?.quaternion.toArray(),floor:box.min.y,height:box.max.y,x:g.position.x,z:g.position.z,eye:camera.position.toArray(),lens:camera.getFocalLength(),clip:actions.find(a=>a.getEffectiveWeight()>0)?.getClip().name}
})
// 演员是否被布景挡住或出了画：沿头、胸两点各自由相机投射射线，有一点在画内且先撞不到可见布景即算可见
if(new URLSearchParams(location.search).has('inspectRig'))window.coverReadout=()=>{const set=stageProp||sets[preset],at=new T.Vector3(),hit=new T.Raycaster()
 if(!set.visible||overhead)return []
 return actors.slice(0,params.count).map(({g})=>{let framed=false
  for(const y of COVER_HEIGHTS){at.set(g.position.x,y,g.position.z)
   const p=at.clone().project(camera);if(Math.abs(p.x)>1||Math.abs(p.y)>1)continue
   framed=true
   const to=at.clone().sub(camera.position),far=to.length()
   hit.set(camera.position,to.normalize())
   if(!hit.intersectObject(set,true).some(o=>o.object.visible&&o.distance<far-.05))return '可见'}
  return framed?'被挡':'画外'})}
const refs=references({T,GLTFLoader,scene,white,red,render,view,pause,download,canvas,rig,chooseRig,invalidate})
let stageProp=null,locks=new Set(),setRevision=0
const fig=canvas.parentElement
function aspect(){const ratio=$('ratio').value;fig.classList.toggle('portrait',ratio==='9:16');fig.style.aspectRatio=ratio.includes(':')?ratio.replace(':',' / '):'';resize()}
$('ratio').onchange=aspect
$('angle').onchange=()=>{extras[current].angle=$('angle').value;invalidate();render(true)}
$('glass').onchange=()=>{if($('glass').value){$('lens').value=$('glass').value;$('lens').dispatchEvent(new Event('input'));$('glass').value=''}}
$('performance').onchange=()=>{extras[current].performance=$('performance').value;invalidate();render(true);if(actors!==premium)$('msg').textContent='跑、打、坐仅高级白模支持'}
$('pin').onclick=()=>{const d=structuredClone(extras[current]),lens=+$('lens').value,angle=$('angle').value,ratio=$('ratio').value,restoreCam=()=>{if(locks.has('cam'))return;Object.assign(extras[current],{angle:d.angle,lens,motion:d.motion,template:d.template});invalidate();render(true)};$('pins').append(button(`${angle} ${lens}mm`,restoreCam));const row=document.createElement('button');row.className='dd-template-card';row.title='点击恢复此机位';row.onclick=restoreCam;row.append(node('span',angle),node('span',lens+'mm','dd-chip'),node('span',ratio,'dd-chip'));$('camList').append(row)}
function updateLock(){const on=locks.has($('object').value);$('lock').textContent=on?'解锁对象':'锁定对象';$('lock').setAttribute('aria-pressed',on)}
$('lock').onclick=()=>{const id=$('object').value;if(locks.has(id))locks.delete(id);else locks.add(id);updateLock();$('msg').textContent='锁定保护点选位移、移除及镜头参数；切换工程将载入对应锁'}
for(const id of ['stage','remove','clear','less','count','lens','angle','motion','glass','offset']){
 const el=$(id);el.addEventListener(el.type==='range'?'input':el.tagName==='SELECT'?'change':'click',e=>{
 const key=['lens','angle','motion','glass','offset'].includes(id)?'cam':$('object').value
 if(locks.has(key)||(['count','less'].includes(id)&&locks.size)||id==='remove'&&[...locks].some(k=>k.startsWith('p'))){e.stopImmediatePropagation();if(el.type==='range')el.value=params[id];$('glass').value='';$('msg').textContent='对象已锁定，先解锁再编辑';render(true)}
 },true)
}
function clearSet(){setRevision++;if(stageProp){scene.remove(stageProp);stageProp.traverse(m=>{if(m.isMesh)m.geometry.dispose()});stageProp=null}$('setFile').value=''}
$('unset').onclick=()=>{if(!stageProp)return nudge($('unset'),'当前用的是内置布景，没有可移除的本地布景','msg');clearSet();render(true);$('msg').textContent='本地布景已移除，恢复内置布景'}
$('setFile').onchange=async e=>{
 const rev=++setRevision,file=e.target.files[0];if(!file)return
 try{
 if(file.size>32000000)throw Error()
 const bytes=await file.arrayBuffer(),dv=new DataView(bytes),n=dv.getUint32(12,true);if(dv.getUint32(0,true)!==0x46546c67||n>6000000)throw Error()
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)))
 if(doc.skins?.length||doc.images?.length||doc.buffers?.some(b=>b.uri!==undefined)||doc.extensionsRequired?.length||doc.accessors?.some(a=>a.count>2000000))throw Error()
 const manager=new T.LoadingManager();manager.setURLModifier(()=>{throw Error()});const result=await new GLTFLoader(manager).parseAsync(bytes,'');if(rev!==setRevision)return
 const root=result.scene,box=new T.Box3().setFromObject(root),mid=box.getCenter(new T.Vector3()),w=box.max.x-box.min.x;if(!(w>0))throw Error()
     clearSet();let tris=0;root.traverse(m=>{if(m.isMesh){m.material=white;m.castShadow=m.receiveShadow=true;if(!m.geometry.attributes.normal)m.geometry.computeVertexNormals();tris+=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3}});root.position.sub(new T.Vector3(mid.x,box.min.y,mid.z));stageProp=group(scene);stageProp.add(root);stageProp.scale.setScalar(7/w);stageProp.userData.tris=tris;$('msg').textContent='本地白盒 GLB 已载入 · 7 m';render(true)
 }catch{nudge($('setFile'),'拒绝此布景：需 32 MB 内、无贴图、无骨骼、无外链的静态 GLB')}finally{e.target.value=''}
}
const takes={}
function captureTake(k){pause();render();const j=pack(),image=canvas.toDataURL('image/png');takes[k]={j,image};$('ab').replaceChildren();for(const [id,v] of Object.entries(takes)){const b=button(`恢复 ${id} · ${v.j.shots.length} 镜 · ${v.j.t.toFixed(2)}s`,()=>restore(structuredClone(v.j))),pic=new Image();pic.src=v.image;b.append(pic);$('ab').append(b)}
  if(takes.A&&takes.B){
    const rowsAB=[['镜头数',takes.A.j.shots.length,takes.B.j.shots.length],['演员人数',takes.A.j.params.count,takes.B.j.params.count],['焦段(mm)',takes.A.j.params.lens,takes.B.j.params.lens],['预演模式',takes.A.j.master.mode,takes.B.j.master.mode],['总时长(s)',takes.A.j.t.toFixed(2),takes.B.j.t.toFixed(2)]]
    const table=document.createElement('table');table.className='dd-ab-diff'
    table.innerHTML='<thead><tr><th>参数</th><th>A</th><th>B</th></tr></thead>'
    const tbody=document.createElement('tbody')
    for(const [label,a,b] of rowsAB){const tr=document.createElement('tr');if(String(a)!==String(b))tr.classList.add('diff');tr.innerHTML=`<td>${label}</td><td>${a}</td><td>${b}</td>`;tbody.append(tr)}
    table.append(tbody);$('ab').append(table)
  }
}
$('takeA').onclick=()=>captureTake('A');$('takeB').onclick=()=>captureTake('B')
$('remix').onclick=()=>{const top=overhead;view(false);captureTake('A');$('saveLocal').click();if(locks.has('cam')){view(top);return}const d=extras[current];d.angle=d.angle==='左侧'?'右侧':'左侧';d.lens=50;invalidate();captureTake('B');view(top);$('msg').textContent='原工程 A · 50mm 侧机位 B，点击画面恢复。'}
$('bundle').onclick=async()=>{
 pause();render()
 try{const j=pack(),blob=await new Promise(done=>canvas.toBlob(done));if(!blob)throw Error();const parts={'project.json':strToU8(JSON.stringify(j)),'cuts.json':strToU8(JSON.stringify(cuts())),'preview.png':new Uint8Array(await blob.arrayBuffer())}
 for(const [key,v] of Object.entries(takes))parts['take-'+key+'.json']=strToU8(JSON.stringify(v.j))
 download(new Blob([zipSync(parts,{level:3})],{type:'application/zip'}),'zip')}
 catch{toast('导出失败：画面过大或内存不足，请改用「工程包 JSON」')}
}
$('png').onclick=()=>{render();canvas.toBlob(blob=>blob?download(blob,'png'):toast('画面过大，无法导出 PNG'))}

// —— 缩略图一律取本站实时渲染：案例卡与资产墙不放假图 ——
const wall=[]
let thumbRenderer=null
try{thumbRenderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});thumbRenderer.setSize(288,162,false);thumbRenderer.shadowMap.enabled=true}catch{}
const thumbCam=new T.PerspectiveCamera(40,16/9,.025,60)
function shoot(){if(!thumbRenderer)return'';thumbCam.position.copy(camera.position);thumbCam.quaternion.copy(camera.quaternion);thumbCam.fov=camera.fov;thumbCam.updateProjectionMatrix();thumbRenderer.render(scene,thumbCam);return thumbRenderer.domElement.toDataURL('image/jpeg',.82)}
function shootCases(){
 if(!thumbRenderer)return
 const top=overhead
 view(false)
 for(const c of cases){try{c.run();const pic=new Image();pic.src=shoot();pic.className='dd-thumb';pic.alt='';c.el.prepend(pic)}catch(e){console.warn('案例缩略图失败',e)}}
 view(top)
}
function refreshWall(){for(const [b,active] of wall)b.setAttribute('aria-pressed',active())}
function buildWall(){
 const box=new T.Box3(),fit=object=>{const g=new T.Group();g.add(object);box.setFromObject(g,true);const mid=box.getCenter(new T.Vector3());object.position.sub(new T.Vector3(mid.x,box.min.y,mid.z));g.scale.setScalar(1.1/Math.max(.001,box.max.y-box.min.y));return g},stand=kind=>{const a=makeActor(kind?adult:model,kind,0).g;scene.remove(a);return a}
 const entries=[['高级白模',()=>adult?stand(true):null,()=>{rig.value='高级白模';rig.onchange()},()=>rig.value==='高级白模'&&$('mode').value!==PILL],['原素体',()=>stand(false),()=>{rig.value='原素体';rig.onchange()},()=>rig.value==='原素体'&&$('mode').value!==PILL],['立方体',()=>{const b=part(scene,0,.9,0,.62,1.8,.47);scene.remove(b);return b},()=>{$('mode').value='立方体';$('mode').onchange()},()=>rig.value==='立方体'],[PILL,()=>{const p=pills[0].clone(true);p.position.set(0,0,0);p.rotation.set(0,0,0);return p},()=>{$('mode').value=PILL;$('mode').onchange()},()=>$('mode').value===PILL],...names.map((name,i)=>[$('item').options[i].text,()=>fit(clone(furniture[i].scene)),()=>{addProp(name);render(true);$('notice').textContent='已添加道具：'+$('item').options[i].text},()=>false])]
 for(const [label,make,use,active] of entries){
  const b=button('',use),pic=new Image();pic.alt=label
  b.className='dd-asset';b.title=label;b.setAttribute('aria-pressed',active())
  let object=null
  try{object=thumbRenderer&&make()}catch(e){console.warn('资产缩略图失败',label,e)}
  if(object)object.visible=true
  pic.hidden=!object
  if(object)try{const s=new T.Scene();s.background=new T.Color(0x141b24);const key=new T.DirectionalLight(0xfff1da,2.4);key.position.set(-3,5,4);s.add(key,new T.HemisphereLight(0xe3f3ff,0x95979d,1.6),object);thumbCam.position.set(1.7,1.4,2.8);thumbCam.lookAt(0,.85,0);thumbRenderer.render(s,thumbCam);pic.src=thumbRenderer.domElement.toDataURL('image/jpeg',.82)}catch(e){console.warn('资产缩略图失败',label,e)}
  b.append(pic,node('span',label));$('assets').append(b);wall.push([b,active])
 }
}
$('screen').onclick=()=>{const on=document.body.classList.toggle('screening');$('screen').setAttribute('aria-pressed',on);if(shots)resize()}
$('dockToggle').onclick=()=>{const open=$('dockToggle').getAttribute('aria-expanded')!=='false';$('dockToggle').setAttribute('aria-expanded',String(!open));$('dockBody').style.display=open?'none':'';$('dockToggle').textContent=open?'展开拆镜表':'收起拆镜表'}
async function verifyStatus(){
  const chip=$('verifyChip')
  try{
    const r=await fetch('./verification.json',{cache:'no-store'})
    if(!r.ok)throw Error('HTTP '+r.status)
    const j=await r.json()
    const ok=j.status==='pass'||j.pass===true
    chip.dataset.state=ok?'pass':'fail'
    chip.textContent=(ok?'回归通过':'回归未通过')+(j.at?'·'+j.at:'')
    chip.title='verification.json：'+JSON.stringify(j).slice(0,200)
  }catch(e){
    chip.dataset.state='unknown'
    chip.textContent='未检测到回归结果'
    chip.title='读取 verification.json 失败（'+e.message+'）。本站尚未接入自动回归脚本，该文件不存在属预期行为。'
  }
}
verifyStatus()
$('wallToggle').onclick=()=>{const on=document.querySelector('nav').classList.toggle('dd-wall');$('wallToggle').setAttribute('aria-pressed',String(on))}
document.querySelectorAll('.dd-mobile-tabs button').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelector('main').dataset.mobilePanel=btn.dataset.panel
    document.querySelectorAll('.dd-mobile-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
  }
})
document.querySelector('main').dataset.mobilePanel='rail'
document.querySelectorAll('.rail-btn').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelector('main').dataset.view=btn.dataset.view
    document.querySelectorAll('.rail-btn').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
  }
})
$('rough').onclick=()=>{
 const rows=cuts().map((c,i)=>({...shots[i],duration:c.ceilSeconds}))
 if(rows.every((r,i)=>r.duration===shots[i].duration))return toast('每镜已是整秒，无需粗剪')
 arrange(rows,extras);jsonOut(cuts());$('status').textContent=`粗剪 · ${shots.length} 镜按生成建议整秒重排，合计 ${+total.toFixed(0)} 秒 · 切点表已导出`
}
// —— 三表：页面运行时直接读仓内 Markdown，单一真源 ——
async function lineage(){
 const host=$('lineageBody')
 try{
  const parts=await Promise.all(['保留表','转化表','删除表'].map(async name=>{const r=await fetch('./'+name+'.md',{cache:'no-store'});if(!r.ok)throw Error(name+' '+r.status);return [name,await r.text()]}))
  host.replaceChildren()
  for(const [name,text] of parts){
   const article=node('article','');host.append(article)
   let table=null
   for(const line of text.split(/\n/).filter(l=>l.trim())){
    if(line.startsWith('# ')){article.append(node('h3',line.slice(2)));continue}
    if(!line.startsWith('|')){article.append(node('p',line));continue}
    if(/^\|[\s|:-]+\|$/.test(line))continue
    const head=!table,tr=document.createElement('tr')
    for(const cell of line.replace(/^\|/,'').replace(/\|$/,'').split('|').map(s=>s.trim())){const td=document.createElement(head?'th':'td');for(const [k,part] of cell.split('`').entries())k%2?td.append(node('code',part)):td.append(document.createTextNode(part));tr.append(td)}
    if(head){table=document.createElement('table');const thead=document.createElement('thead');thead.append(tr);table.append(thead);article.append(table)}
    else{let body=table.querySelector('tbody');if(!body)table.append(body=document.createElement('tbody'));body.append(tr)}
   }
  }
 }catch(e){$('lineageStatus').textContent='三表读取失败（'+e.message+'）。仓内文件：保留表.md / 转化表.md / 删除表.md'}
}
resize();view(false);shootCases();buildWall();load(0);lineage();new ResizeObserver(resize).observe(canvas)
