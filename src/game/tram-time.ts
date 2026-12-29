import {clamp} from '../math.ts'
import {platforms,tramLimit,wrapTrack} from '../world/tram-route.ts'

export const trainCount=18
export const tramWait=(seed:number)=>seed===41804||seed===6808?24:11
export type RunTime={id:number;s:number;speed:number;next:number;dwell:number;hold:number;due:number}

// Один расчёт при первом запуске. Учитываем реальную длину каждого участка,
// торможение к остановке и лимиты на кривых. Только 51 строка на все комнаты.
function calculate(){
  let time=0
  const rows=platforms.map(({s,seed},i)=>{
    const dest=platforms[(i+1)%platforms.length].s
    const length=wrapTrack(dest-s),arrival=time
    time+=tramWait(seed)
    const departure=time
    let at=0,v=0
    while(at<length){
      v+=clamp(Math.min(tramLimit(s+at),Math.sqrt(2.6*(length-at)))-v,-.31,.228)
      at+=v*.2
      time+=.2
    }
    // Небольшой резерв на посадку и проезд перекрёстков.
    time=departure+Math.ceil((time-departure)*1.025)
    return {s,length,arrival,departure,end:time}
  })
  const headway=Math.ceil(time/trainCount),period=headway*trainCount
  rows[rows.length-1].end=period
  return {rows,headway,period}
}
let plan:ReturnType<typeof calculate>|undefined
export const tramSchedule=()=>plan??=calculate()

// Время до отправления из следующей точки. Плавающий график не двигает
// составы по карте скачком, отставание сокращает только запас стоянки.
export function tramInterval(i:number){
  const {rows}=tramSchedule()
  const r=rows[i]
  return r.end-r.departure+tramWait(platforms[(i+1)%rows.length].seed)
}

export function startTram(id:number,boarding=false):RunTime{
  const {rows,headway,period}=tramSchedule()
  const first=platforms.findIndex(p=>p.seed===35920)
  const offset=rows[first].arrival+(boarding?1.6:-6.7)
  if(id===0&&!boarding){
    // Первое прибытие у Кржижановского видно с начальной точки.
    const s=wrapTrack(platforms[first].s-29)
    return {id,s,speed:Math.min(7,tramLimit(s)),next:first,dwell:0,hold:0,due:6.7+tramWait(35920)}
  }
  const time=(offset+id*headway)%period
  const i=rows.findIndex(r=>time<r.end),r=rows[i],next=(i+1)%rows.length
  const due=r.end-time+tramWait(platforms[next].seed)
  const dwell=Math.max(0,r.departure-time)
  const s=wrapTrack(r.s+r.length*Math.max(0,(time-r.departure)/(r.end-r.departure)))
  const speed=dwell?0:Math.min(7,tramLimit(s),Math.sqrt(2.6*wrapTrack(platforms[next].s-s)))
  return {id,s,speed,next,dwell,hold:tramWait(platforms[i].seed),due}
}
