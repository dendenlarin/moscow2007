import {withBrowser,address} from './browser.mjs'
import {writeFileSync} from 'node:fs'

/** Проверяем бюджет кадра с явным завершением GPU, независимо от того,
 * с какой частотой система вызывает requestAnimationFrame в окне. */
const url=address(process.argv[2])
const length=Number(process.argv[3]||240)
const logs=[]
await withBrowser(async open=>{
 const page=await open(url)
 await page.evaluate(()=>preview.pause(true))
 for(const [name,id,night,speed] of [['Тверская',0,false,25],['Дождь',0,true,28],['МКАД',7,false,55]]){
   const info=await page.evaluate(async ({length,speed,night,id})=>{
     const {stage,j,traffic,p,world,save,move,draw}=preview
     const gl=stage.renderer.getContext()
     stage.setQuality('auto')
     stage.rain=Number(night)
     save.settings.minutes=night?1330:960
     await move(id?j.places.north.target:j.places.tverskaya.target,id)
     const channel=new MessageChannel()
     const finished=()=>new Promise((resolve,reject)=>{
       const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
       gl.flush()
       const poll=()=>{
         const signal=gl.clientWaitSync(fence,0,0)
         if(signal===gl.TIMEOUT_EXPIRED)channel.port2.postMessage('')
         else {
           gl.deleteSync(fence)
           if(signal===gl.WAIT_FAILED)reject('Нет ответа видеокарты')
           else resolve()
         }
       }
       channel.port1.onmessage=poll
       channel.port2.postMessage('')
     })
     const frames=[],cpu=[]
     const path=j.route.points,total=path[0].left
     let s=0,n=0,maxTris=0,maxCalls=0,minTime=Infinity
     const dt=1/60
     for(let i=0;i<length+36;i++){
       const start=performance.now()
       if(i>=36)s+=speed*dt
       while(path[n+1].left>total-s)n++
       const a=path[n],b=path[n+1],f=(a.left-(total-s))/(a.left-b.left||1)
       p.x=a.x+(b.x-a.x)*f
       p.z=a.z+(b.z-a.z)*f
       p.heading=Math.atan2(b.x-a.x,a.z-b.z)
       p.speed=speed;p.vx=Math.sin(p.heading)*speed;p.vz=-Math.cos(p.heading)*speed
       p.y=(preview.roads.nearest(p,30)?.y??0)+.09
       traffic.update(p,dt,stage.clock,0)
       j.update(dt)
       draw(dt)
       const end=performance.now()
       await finished()
       const elapsed=performance.now()-start
       if(i>=36){cpu.push(end-start);frames.push(elapsed)}
       maxTris=Math.max(maxTris,stage.renderer.info.render.triangles)
       maxCalls=Math.max(maxCalls,stage.renderer.info.render.calls)
       minTime=Math.min(minTime,elapsed)
     }
     channel.port1.close();channel.port2.close()
     const distribution=arr=>{
       arr.sort((a,b)=>a-b)
       const get=k=>Number(arr[Math.min(arr.length-1,Math.floor(k*arr.length))].toFixed(2))
       return {mean:+(arr.reduce((s,n)=>n+s,0)/arr.length).toFixed(2),median:get(.5),p95:get(.95),p99:get(.99),max:get(1)}
     }
     return {completedMs:distribution(frames),submitMs:distribution(cpu),maxTris,maxCalls,
      cells:stage.city.count,panorama:stage.city.horizon?.count,areas:world.count,
      heapMB:Math.round(performance.memory?.usedJSHeapSize/1048576),resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
   },{length,speed,night,id})
   logs.push({name,info})
   console.log(name,JSON.stringify(info))
 }
})
writeFileSync('.cache/render.json',JSON.stringify(logs,null,2))
