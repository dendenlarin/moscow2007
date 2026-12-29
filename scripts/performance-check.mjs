import {withBrowser,address} from './browser.mjs'
import {writeFileSync} from 'node:fs'

const url=address(process.argv[2])
const seconds=Number(process.argv[3]||16)
const viewport={width:Number(process.env.MSK_WIDTH||1440),height:Number(process.env.MSK_HEIGHT||900)}
const deviceScaleFactor=Number(process.env.MSK_DPR||1)
const results=[]
const set=process.argv[4]||'default'
const runs={
  default:[['центр',0,false,false,24],['дождь',0,true,true,26],['кольцо',7,false,false,57],['кольцо ночью',7,true,false,53]],
  districts:[
    ['Багратион и Сити',['bagration','city'],false,false,16],
    ['Сити ночью',['city','bagration'],true,true,17],
    ['Жилые районы севера',[243288,'vdnh'],false,false,36],
    ['Балаклавский проспект',[56222,'butovo'],true,true,34],
    ['Смотровая и Кутузовский',['capital','ukraina'],false,false,39]
  ],
  academic:[
    ['От проспекта к Профсоюзной',[279317,280136],false,false,39],
    ['Дмитрия Ульянова • к музею',[279620,280395],false,false,29],
    ['Шверника • Гримау',[280998,280060],false,false,34],
    ['Гримау • вечер',[279009,279996],true,true,31],
    ['Вавилова • дождь',[280806,267877],false,true,37]
  ],
  terminals:[
    ['Павелецкая площадь',['pavel','kursk'],false,false,23],
    ['Курский и Садовое кольцо',['kursk','kazan'],true,true,24],
    ['Савёловский вокзал',['savel','riga'],false,true,28],
    ['Рижская площадь',['riga','vdnh'],true,false,28]
  ],
  stations:[
    ['Ярославский и Ленинградский',['yaroslavRail','kazanRail'],false,false,23],
    ['Казанский под дождём',['kazan','sokolniki'],true,true,24],
    ['Тверская Застава',['belorus','tverskaya'],false,false,25],
    ['Киевский и набережная',['kievShed','pierKiev'],true,false,24]
  ],

  long:[['Набережные',['kotel','ukraina'],false,false,38],['Ленинские горы',['msu','hillsQuay'],true,true,36]]
}
if(!runs[set])throw Error('Неизвестный список поездок')
await withBrowser(async open=>{
  const page=await open(url,{viewport,deviceScaleFactor})
  if(!await page.evaluate(()=>!!window.preview))throw Error('Для измерений нужен локальный сервер разработки')
  for(const [name,id,night,rain,speed] of runs[set]){
    const stats=await page.evaluate(async ({id,night,rain,speed,seconds})=>{
      const {stage,traffic,world,j,save,p,hero,move,pause,draw}=window.preview
      pause(true)
      save.settings.minutes=night?1330:840
      save.settings.rain=rain
      stage.rain=Number(rain)
      if(Array.isArray(id)){
        const [from,to]=id
        await move(typeof from==='number'?hero.roads.point(from,.5):j.places[from].target)
        if(typeof to==='number')j.mark(hero.roads.point(to,.5),hero.roads.name(to))
        else j.mark(j.places[to].target,j.places[to].title)
        if(!j.route)throw Error('Нет маршрута '+id)
      }else await move(id?j.places.north.target:j.places.tverskaya.target,id)
      const route=j.route,pts=route.points
      const length=pts[0].left
      let last=0,start=0,d=0,index=0,mirrored=0,peakPatches=0,peakTris=0,peakDistance=0,peakGeos=0,maxPending=0,blank=0
      const delta=[],cpu=[],spikes=[],mem0=performance.memory?.usedJSHeapSize
      await new Promise(resolve=>{
        const render=now=>{
          if(!start)start=now
          const elapsed=now-start,frameTime=now-last
          last=now
          const stamp=performance.now()
          const dt=Math.max(.001,Math.min(frameTime*.001,.07))
          if(elapsed>1000){
            delta.push(frameTime)
            if(frameTime>26)spikes.push([+elapsed.toFixed(1),+frameTime.toFixed(1),Math.round(d),stage.city.pending])
          }
          if(d+10>length || elapsed>1000+seconds*1000){resolve();return}
          d+=speed*dt
          while(pts[index+1].left>length-d)index++
          const a=pts[index],b=pts[index+1],f=(a.left-(length-d))/(a.left-b.left||1)
          p.x=a.x+(b.x-a.x)*f
          p.z=a.z+(b.z-a.z)*f
          p.heading=Math.atan2(b.x-a.x,a.z-b.z)
          p.speed=speed;p.vx=Math.sin(p.heading)*speed;p.vz=-Math.cos(p.heading)*speed
          p.y=(hero.roads.nearest(p,30,undefined,a.y+(b.y-a.y)*f)?.y??0)+.09
          traffic.update(p,dt,stage.clock,0)
          j.update(dt)
          stage.measure(dt)
          if(!world.ready(Math.floor(p.x/128),Math.floor(p.z/128)))blank++
          draw(dt)
          if(stage.materials.lights.riverY.value<999)mirrored++
          if(elapsed>1000)cpu.push(performance.now()-stamp)
          const res=stage.renderer.info
          peakPatches=Math.max(peakPatches,stage.city.count)
          peakTris=Math.max(peakTris,res.render.triangles)
          peakDistance=Math.max(peakDistance,stage.city.distant.count)
          peakGeos=Math.max(peakGeos,res.memory.geometries)
          maxPending=Math.max(maxPending,stage.city.pending)
          requestAnimationFrame(render)
        }
        requestAnimationFrame(render)
      })
      const describe=values=>{
        values.sort((a,b)=>a-b)
        const avg=values.reduce((a,b)=>a+b)/values.length
        const percentile=x=>+values[Math.min(values.length-1,Math.floor(values.length*x))].toFixed(2)
        return {avg:+avg.toFixed(2),p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:percentile(1)}
      }
      const frame=describe(delta)
      return {distance:Math.round(d),n:delta.length,fps:+(1000/frame.avg).toFixed(1),frame,cpu:describe(cpu),blank,mirrored,
        spikes:spikes.length,worst:spikes.sort((a,b)=>b[1]-a[1]).slice(0,6),peakPatches,peakTris,peakGeos,peakDistance,maxPending,
        ratio:+stage.pixelRatio.toFixed(2),regions:world.count,heapChangeMB:Math.round((performance.memory?.usedJSHeapSize-mem0)/1048576)}
    },{id,night,rain,speed,seconds})
    console.log(name,JSON.stringify(stats))
    results.push({name,stats})
  }
})
writeFileSync('.cache/performance'+(set==='default'?'':'-'+set)+'.json',JSON.stringify({viewport,deviceScaleFactor,seconds,results},null,2)+'\n')
