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
  if(i===1) for(let j=0;j<12;j++) part(g,4*Math.sin(j*.524),1.7,4*Math.cos(j*.524),.32,3.4,.32,0xb7c4ce)
  if(i===2) part(g,0,2.94,3,2,.6,.26,0x687887)
  if(i===3) for(let j=-10;j<=10;j++) part(g,j,.01,1.3,.85,.015,.12,0xf6cc76)
  return g
})
const actors = Array.from({length:6},(_,i)=>{
  const g = group(scene), joints = []
  const oval = (p,x,y,z,w,h,d,c)=>part(p,x,y,z,w,h,d,c,sphere)
  oval(g,0,1.62,0,.29,.37,.32)
  oval(g,0,1.6,.145,.067,.09,.08)
  oval(g,0,1.43,0,.17,.23,.17)
  oval(g,0,1.22,0,.46,.5,.3)
  oval(g,0,1,0,.33,.44,.25)
  oval(g,0,.86,0,.38,.28,.31)
  oval(g,0,1.44,0,.235,.07,.23,[0x27638a,0xec804c,0x427966,0xf8c250,0x826098,0x656565][i])
  for(const k of [-1,1]){
    const arm = group(g,k*.224,1.33), leg = group(g,k*.102,.83)
    arm.rotation.z = k*.13
    oval(arm,0,-.14,0,.155,.4,.16)
    oval(arm,0,-.437,.046,.12,.35,.123).rotation.x = -.32
    oval(arm,0,-.625,.1,.096,.16,.107)
    oval(leg,0,-.185,0,.19,.49,.21)
    oval(leg,0,-.558,0,.146,.47,.155)
    oval(leg,0,-.76,.055,.148,.14,.28)
    joints.push({arm,leg,k})
  }
  return {g,joints}
})
let preset, shots, total, t=0, playing=false, overhead=false, last, current=-1
const params = {}
for(const [id,label,min,max,step,value,unit] of [['count','演员人数',1,6,1,2,'人'],['lens','镜头焦距',22,75,1,35,'mm'],['spacing','演员间距',.9,2,.1,1.6,'m'],['offset','机位横偏',-2,2,.1,0,'m'],['stride','走位幅度',0,1.4,.1,1,'×'],['speed','播放速度',.25,2,.25,1,'×']]){
  const el=document.createElement('label'), input=document.createElement('input'), out=document.createElement('output')
  Object.assign(input,{type:'range',id,min,max,step,defaultValue:String(value),value})
  el.append(label,input,out)
  $('controls').append(el)
  input.oninput=()=>{
    params[id]=+input.value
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
  $('reference').hidden=id!=='sourceTab'
  for(const button of document.querySelectorAll('.flow button')) button.setAttribute('aria-pressed',button.id===id)
  if(id==='preview'){
    try{compile(script.value)}catch(err){stage('editTab');$('status').textContent=err.message;return}
    apply()
    view(false)
    $('play').click()
  }
  const target=id==='preview'?canvas:id==='sourceTab'?$('reference'):$('controls')
  target.scrollIntoView({block:'nearest'})
}
for(const button of document.querySelectorAll('.flow button')) button.onclick=()=>stage(button.id)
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
  script.value=markedText=text
  markedPreset=preset
  apply()
  mark.textContent=`${entry.toFixed(2)} → ${clip.currentTime.toFixed(2)} 秒已写入。可继续选出点，或在工程里修改默认推近与前行。`
  entry=clip.currentTime
}
function sample(s,u){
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
function render(force=false){
  let i=shots.findLastIndex(s=>s.start<=t), s=shots[i]
  const {cast,eye,target}=sample(s,(t-s.start)/s.duration)
  actors.forEach(({g,joints},idx)=>{
    g.visible=idx<cast.length
    if(!g.visible)return
    const {x,z,yaw,step}=cast[idx]
    g.position.set(x,0,z)
    g.rotation.y=yaw
    for(const {arm,leg,k} of joints){arm.rotation.x=k*step-.12;leg.rotation.x=-k*step}
  })
  camera.setFocalLength(params.lens)
  camera.position.set(...eye)
  camera.lookAt(...target)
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
    $('info').textContent=`${String(i+1).padStart(2,'0')} / ${shots.length}　${overhead?'橙：机位轨迹　蓝：走位':sizes[s.size][0]+' · '+moves[s.move]+'　'+params.lens+' mm'}`
    current=i
  }
  $('seek').value=t
  $('timeText').textContent=fmt(t)+' / '+fmt(total)
  renderer.render(scene,overhead?plan:camera)
}
function pause(){playing=false;$('play').textContent='播放'}
function jump(time){pause();t=time;render()}
function apply(){
  try{shots=compile($('script').value)}catch(err){$('status').textContent=err.message;return}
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
  preset=i
  const [,name,count,text]=presets[i]
  sets.forEach((g,j)=>g.visible=j===i)
  document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  $('title').textContent=`场景 0${i+1}　${name}`
  shots=null
  for(const el of document.querySelectorAll('#controls input')){el.value=el.id==='count'?count:el.defaultValue;el.oninput()}
  $('script').value=text
  apply()
}
presets.forEach(([name],i)=>{
  const btn=document.createElement('button'), num=document.createElement('b')
  num.textContent=`0${i+1}`
  btn.append(num,name)
  btn.onclick=()=>load(i)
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
$('apply').onclick=apply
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
$('json').onclick=()=>download(new Blob([JSON.stringify({version:1,preset:presets[preset][0],params,total,t,shots:shots.map(s=>({...s,trajectory:trajectory(s)}))})],{type:'application/json'}),'json')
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
  if(shots)render(true)
}
resize()
view(false)
load(0)
new ResizeObserver(resize).observe(canvas)
