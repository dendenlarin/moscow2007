import type {Metro,MetroStation,MetroTrain} from './metro.ts'

// Секунды симуляции. При смене рейса за туманом остаётся и последний вагон.
export const metroDwell=6
export const metroInterval=(line:MetroStation['line'])=>line===6?31:32
type Side=MetroTrain['side']
type Stop={start:number; incoming?:MetroTrain; outgoing?:MetroTrain}

export type MetroRun={
  train:MetroTrain; elapsed:number; distance:number; doors:number
  /** До начала отправления. После отправления отрицательно. */
  delta:number
  /** До посадки. Ноль на стоянке, Infinity на пути только для высадки. */
  wait:number; boarding:boolean; arrivalOnly:boolean
}

// Время до отправления ближайшего к платформе рейса. Границы посадки
// округляем отдельно, чтобы сумма длительностей не отнимала целый цикл.
function departure(start:number,now:number,period:number){
  const t=(now-start)%period,age=t<0?t+period:t
  if(age<1e-8||period-age<1e-8)return metroDwell
  if(Math.abs(metroDwell-age)<1e-8)return 0
  return metroDwell-age+(age>=(period+metroDwell)/2?period:0)
}

function timetable(metro:Metro){
  const stops=new Map<MetroStation,Record<Side,Stop>>()
  for(const s of metro.stations)stops.set(s,{'-1':{start:0},1:{start:0}})
  for(const train of metro.trains){
    stops.get(train.from)![train.side].outgoing=train
    stops.get(train.to)![train.side].incoming=train
  }
  // На юг идём по порядку станций, на север в обратном порядке.
  for(const {stations} of Object.values(metro.lines))for(const side of [-1,1] as const){
    const period=metroInterval(stations[0].line)
    let start=side<0?0:period/2
    for(let i=side<0?0:stations.length-1;i>=0&&i<stations.length;i-=side){
      const stop=stops.get(stations[i])![side]
      stop.start=start
      if(stop.outgoing)start=(start+metroDwell+stop.outgoing.duration)%period
    }
  }

  function at(station:MetroStation,side:Side,now:number):MetroRun|undefined{
    const stop=stops.get(station)?.[side]
    if(!stop||!Number.isFinite(now))return
    const {incoming,outgoing,start}=stop,period=metroInterval(station.line)
    const delta=departure(start,now,period),approach=delta>metroDwell
    const train=incoming&&(approach||!outgoing)?incoming:outgoing!
    const elapsed=train===incoming?train.duration+metroDwell-delta:-delta
    // У границы карты продолжаем прямую ось пути за станцию. Разгон
    // из тупика в обратном времени даёт торможение при подаче состава.
    const before=!incoming&&approach,after=!outgoing&&delta<0
    const state=train.state(before?delta-metroDwell:after?-delta:elapsed)
    const distance=before?-state.distance:after?train.tunnel.length+state.distance:state.distance
    const boarding=!!outgoing&&delta>0&&!approach
    const wait=!outgoing?Infinity:boarding?0:approach?delta-metroDwell:period+delta-metroDwell
    return {train,elapsed,distance,doors:state.doors,delta,wait,boarding,arrivalOnly:!outgoing}
  }

  /** Начало полной стоянки для прямого старта у конкретной двери. */
  function start(train:MetroTrain){
    return stops.get(train.from)![train.side].start
  }

  /** Оставшаяся стоянка в шкале MetroRide. Время движения начинается с нуля. */
  function board(train:MetroTrain,now:number){
    const stop=stops.get(train.from)?.[train.side]
    if(stop?.outgoing!==train||!Number.isFinite(now))return
    const delta=departure(stop.start,now,metroInterval(train.from.line))
    if(delta>0&&delta<=metroDwell)return -delta
  }

  return {at,board,start}
}

const clocks=new WeakMap<Metro,ReturnType<typeof timetable>>()

/** У каждого плана свой индекс. Часы передаёт игра, даже после долгого отсутствия на станции. */
export function metroTime(metro:Metro){
  let time=clocks.get(metro)
  if(!time){time=timetable(metro);clocks.set(metro,time)}
  return time
}
