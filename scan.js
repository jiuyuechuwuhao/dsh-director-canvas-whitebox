import {solveCameraDistanceByOccupancy} from './desk.js'
const w=80,h=48
function compare(a,b){
  let best=Infinity,dx=0,dy=0,raw=0,coverage=0
  for(let j=-3;j<=3;j++)for(let i=-5;i<=5;i++){
    let sum=0,mask=0
    for(let y=4;y<h-4;y+=2)for(let x=6;x<w-6;x+=2){
      const k=y*w+x
      const delta=Math.abs(a[k]-b[k+j*w+i])
      if(Math.abs(a[k]-b[k])>delta+15)mask|=1<<(Math.floor(x/20)+4*Math.floor(y/16))
      sum+=Math.min(60,delta)
    }
    const error=sum/680
    if(!i&&!j)raw=error
    const score=error+.35*(Math.abs(i)+Math.abs(j))
    if(score<best){best=score;dx=i;dy=j;coverage=mask}
  }
  if(coverage.toString(2).split('1').length-1<5 || !(coverage&0x999)){dx=0;dy=0}
  let mass=0,sx=0,sy=0,top=h,base=0
  for(let y=4;y<h-4;y++)for(let x=6;x<w-6;x++){
    const k=y*w+x,delta=Math.abs(a[k-dy*w-dx]-b[k])
    if(delta>Math.max(24,best*2.2)){mass++;sx+=x;sy+=y;top=Math.min(y,top);base=Math.max(y,base)}
  }
  const active=mass>10&&mass<900
  return {cut:best>31&&raw>32,dx,dy,active,x:active?sx/mass/w:null,y:active?sy/mass/h:null,height:active?(base-top+1)/h:null,error:best}
}
function wait(video,event){
  return new Promise((resolve,reject)=>{
    const done=e=>{clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',done);e?.type===event?resolve():reject(Error('视频无法解码或定位'))}
    const timer=setTimeout(done,8000)
    video.addEventListener(event,done);video.addEventListener('error',done)
  })
}
export async function analyse(file,progress){
  const video=document.createElement('video'),c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
  c.width=w;c.height=h;video.muted=true;video.playsInline=true
  const url=URL.createObjectURL(file)
  try{
    const ready=wait(video,'loadeddata');video.src=url;await ready
    const duration=video.duration
    if(!Number.isFinite(duration)||duration<.1||duration>600)throw Error('仅支持 0.1–600 秒且可定位的片段')
    let prev,start=0,flow=[],list=[],thumbnail
    function finish(end){
      const hits=flow.filter(d=>d.active), moving=hits.length>0
      const camera=flow.some(d=>d.dx||d.dy)
      const ratio=hits.map(d=>d.height).sort((a,b)=>a-b)[Math.floor(hits.length/2)]||.6
      const depth=Math.min(8,solveCameraDistanceByOccupancy(ratio,1.8,36))
      let cam=0,x=hits[0]?.x??.5,y=hits[0]?.y??.5
      const analysis=[{frame:0,cam,x:(x-.5)*5,z:0,depth}]
      for(const m of flow){
        cam-=m.dx*5/w
        if(m.active){x=m.x;y=m.y}
        analysis.push({frame:(m.sec-start)/(end-start),cam,x:cam+(x-.5)*5,z:(y-(hits[0]?.y??.5))*3,depth})
      }
      const sec=+(end-start).toFixed(3)
      list.push({thumbnail,line:`${sec}|${ratio>.72?'MS':'WS'}|${camera?'truck':'static'}|A|静立`,data:{width:video.videoWidth,height:video.videoHeight,analysis,moving,source:[start,end],note:`${file.name} · ${start.toFixed(2)}–${end.toFixed(2)}s · ${flow.length+1} 帧 · ${moving?'前景估计 '+hits.length+' 帧':'无可靠主体，站位待核'} · 背景横移 ${cam.toFixed(2)}m（估）`}})
      start=end;flow=[]
    }
    for(let i=0;i/5<duration-.01;i++){
      const sec=i/5
      if(i){const seek=wait(video,'seeked');video.currentTime=sec;await seek}
      ctx.drawImage(video,0,0,w,h)
      const data=ctx.getImageData(0,0,w,h).data,lum=new Uint8Array(w*h)
      for(let k=0;k<lum.length;k++)lum[k]=(data[k*4]*3+data[k*4+1]*6+data[k*4+2])/10
      if(prev){const m=compare(prev,lum);if(m.cut&&sec-start>=.39&&duration-sec>=.1)finish(sec);else flow.push({...m,sec})}
      if(sec===start)thumbnail=c.toDataURL('image/jpeg',.9)
      prev=lum
      progress(i+1)
    }
    finish(duration)
    return list
  }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
