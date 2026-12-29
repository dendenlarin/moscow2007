// Испытание теми же нажатиями клавиш, что и при обычной игре.
export async function autodrive(limit=22){
   const {j,hero,p,traffic,world,net,roads}=window.preview
   const inTraffic=traffic.density>0&&!net.active
   const dt=[],logs=[],hits=[],legs=[]
   const hit=hero.events.hit
   hero.events.hit=value=>{
     const nearby=traffic.cars.filter(c=>c.active&&Math.hypot(c.x-p.x,c.z-p.z)<8)
       .map(({kind,x,z,stop,edge})=>({kind,x,z,stop,edge}))
     hits.push({x:p.x,z:p.z,m:j.meters,speed:hero.speedKmh,value,gate:net.race?.gate[net.id],nearby})
     hit(value)
   }
   const keys=new Set()
   const hold=(code,v)=>{
     if(v===keys.has(code))return
     if(v)keys.add(code)
     else keys.delete(code)
     document.dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code,bubbles:true}))
   }
   let lastNote=0,prior=0
   let maxSpeed=0
   await new Promise(resolve=>{
    let until=0,stuck=0,lastDistance=hero.distance
    const step=now=>{
     if(prior)dt.push(now-prior)
     prior=now
     const g=j.route
     if(g&&legs.at(-1)!==j.leg){
       legs.push(j.leg)
       until=now+Math.max(98000,g.left*90)
       console.log('Этап',j.leg,j.label,Math.round(g.left),'м')
     }
     if(!stuck||hero.distance>lastDistance+6){
       lastDistance=hero.distance
       stuck=now+15000
     }
     if(!g||now>until||now>stuck||hero.damage>10){
       for(const key of keys)hold(key,false)
       resolve()
       return
     }
     if(now>lastNote){
      logs.push([j.time.toFixed(1),Math.round(j.meters),Math.round(p.x),Math.round(p.z),hero.speedKmh,Math.round(p.heading*180/Math.PI),g.index,hero.damage,net.race?.gate[net.id]].join(' '))
      lastNote=now+2900
     }
     const ahead=inTraffic?6.6+Math.abs(p.speed)*.3:6+Math.abs(p.speed)*.26
     const pts=g.points
     let t=g.left-ahead
     let n=g.index
     while(n<pts.length-2 && pts[n+1].left>t)n++
     const a=pts[n],b=pts[n+1],f=Math.min(1,(a.left-t)/(a.left-b.left||1))
     const dx=b.x-a.x,dz=b.z-a.z
     // На улицах с потоком ведём машину по правой полосе.
     const offset=inTraffic&&!b.court&&roads.width[b.edge]>6?
       (roads.width[b.edge]-3.4)*.5/(Math.hypot(dx,dz)||1):0
     const x=a.x+dx*f-dz*offset,z=a.z+dz*f+dx*offset
     const target=Math.atan2(x-p.x,p.z-z)
     const delta=Math.atan2(Math.sin(target-p.heading),Math.cos(target-p.heading))-p.yaw*.19
     const pace=a.court||b.court?(g.nextTurn<18?5.8:10.8):g.nextTurn<40?8:inTraffic?14:24
     let speed=Math.min(limit,pace,g.left<28&&!net.active?Math.max(.5,g.left*.28):30)
     if(inTraffic){
       const u=Math.sin(target),v=-Math.cos(target)
       for(const c of traffic.cars){
         if(!c.active||Math.abs(c.y-p.y)>2)continue
         const x=c.x-p.x,z=c.z-p.z,d=x*u+z*v
         if(d<0||d>42||Math.abs(x*v-z*u)>2.12)continue
         const forward=c.speed*Math.cos(c.heading-target)
         if(forward<-.5)continue
         const gap=d-(c.kind==='bus'?10:6.5)
         speed=Math.min(speed,Math.max(0,forward+gap*.72))
       }
     }
     hold('KeyW',p.speed<speed-.3)
     hold('KeyS',p.speed>speed+1.6)
     hold('KeyA',delta<-.014)
     hold('KeyD',delta>.014)
     maxSpeed=Math.max(maxSpeed,hero.speedKmh)
     requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
   })
   const avg=dt.reduce((s,n)=>s+n)/dt.length
   dt.sort((a,b)=>a-b)
   hero.events.hit=hit
   return {logs,legs,hits,frames:dt.length,meanFPS:1000/avg,p95:dt[Math.floor(dt.length*.95)],max:dt.at(-1),cash:hero.cash,damage:hero.damage,
     online:net.race?.finish[net.id],world:world.count,time:j.records,dist:hero.distance,done:j.finishCount,traffic:traffic.cars.length,maxSpeed}
}
