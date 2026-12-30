import {dist2} from '../math.ts'
import type {Journey} from '../game/journey.ts'
import type {Player} from '../game/player.ts'
import type {Traffic} from '../game/traffic.ts'
import {drivable,type RoadPoint} from '../world/roads.ts'
import {drivingOffset} from '../world/route.ts'
import type {Hud} from '../ui/hud.ts'
import type {Menu} from '../ui/menu.ts'
import {invite} from '../ui/online.ts'
import {label,$} from '../ui/icon.ts'
import type {Online} from './client.ts'
import {courses,type Race} from './protocol.ts'

type Relocate=(p:RoadPoint,job?:number,h?:number)=>Promise<void>

/** Сетевые действия отделены от транспорта сообщений и от одиночных заказов. */
export function session(net:Online,hero:Player,traffic:Traffic,j:Journey,hud:Hud,menu:Menu,
  move:Relocate,resume:()=>void,draw:()=>void,fail:(reason:unknown)=>void){
  const roads=hero.roads,p=hero.motion
  let gate=-1,competing=false,meeting=false,closest=Infinity,missed=false
  let pendingStart:Race|null=null
  const clear=()=>{
    pendingStart=null
    if(competing||meeting)j.cancel()
    gate=-1
    competing=meeting=false
  }
  function follow(){
    if(!net.pin||net.racing)return
    const pt=roads.stop(net.pin,180,net.pin.y)
    if(!pt)return
    j.mark(pt,'Встреча · '+net.pin.name)
    meeting=true
  }
  async function near(id:number){
    const f=net.friends.get(id)
    if(!f)return
    const h=f.pose.h
    const back=10+(net.members.find(m=>m.id===net.id)?.slot??0)*2
    const spot={x:f.x-back*Math.sin(h),z:f.z+back*Math.cos(h)}
    const pt=roads.stop(spot,140,f.pose.y-.09)
    if(!pt){hud.message('Рядом с другом нет дороги');resume();return}
    await move(pt,-1,h)
    if(net.racing)return
    follow()
    hud.message('Рядом · '+f.name)
  }
  function raceGuide(r:Race){
    const current=r.gate[net.id]
    if(gate===current)return
    gate=current
    closest=Infinity
    if(!net.gate){j.cancel();return}
    // До финиша остаётся полный маршрут, а в поле зрения отмечен ближайший створ.
    const course=courses[r.course]
    const finish=j.places[course.to].target
    if(!j.route||gate===0||missed||dist2(j.route.to,finish)>16)j.mark(finish,course.finish)
    j.target=net.gate
    j.label='До финиша'
    missed=false
  }
  async function prepare(r:Race){
    const a=j.places[courses[r.course].from].target
    await move(a)
    if(!net.racing||net.race!==r||r.phase!=='loading')return
    const slot=net.race.participants.indexOf(net.id)
    const b=roads.point(a.id,a.t,drivingOffset(roads,a.id,slot%2))
    const offset=Math.floor(slot/2)*12
    b.x-=Math.sin(b.heading)*offset
    b.z+=Math.cos(b.heading)*offset
    b.y+=.09
    p.snap(b)
    p.boost=1
    gate=-1
    raceGuide(net.race)
    draw()
    net.transmit(true)
    pendingStart=r
  }
  net.onJoin=resumed=>{
    if(!net.common)hero.wanted=0
    hero.invalidateCars()
    if(resumed){
      hud.message('Связь восстановлена')
      if(net.pin&&!net.racing)follow()
    }else if(!net.common&&!net.owner&&!net.racing){
      if(net.friends.has(net.host))void near(net.host).catch(fail)
      else {resume();follow()}
    }
    net.onChange()
  }
  net.onNotice=text=>hud.message(text)
  net.onLeave=()=>{
    clear()
    hero.invalidateCars()
    if(location.hash.startsWith('#room='))history.replaceState(null,'',location.pathname+location.search)
    draw()
  }
  net.onPin=pin=>{
    if(pin){
      if(j.job<0)follow()
      hud.message('Точка встречи · '+pin.name)
    }else if(meeting){
      if(j.label.startsWith('Встреча'))j.cancel()
      meeting=false
    }
  }
  net.onChange=()=>{
    label('online-label',net.code||(net.connected?'Москва':net.busy?'Связь…':'Один'))
    $('online-label').classList.toggle('connected',net.connected)
    $('online-label').classList.toggle('busy',net.busy)
    menu.lobby()
  }
  net.onRace=r=>{
    if(!net.racing||!r){
      if(competing){
        clear()
        const finished=r&&r.finish[net.id]
        const rank=finished?Object.values(r!.finish).filter(t=>t<=finished).length:0
        hud.message(!r?'Спринт отменён':rank?'Финиш · '+rank+' место · Итоги по L':'Заезд завершён · Итоги по L',6)
      }
      return
    }
    competing=true;meeting=false
    if(r.phase==='loading'){
      hud.message('',0)
      void prepare(r).catch(fail)
    }
    else raceGuide(r)
  }
  return {
    interact(street:Parameters<Player['interact']>[0]){
      if(net.driver)return net.requestSeat(0)
      const offer=net.nearSeat()
      if(offer&&!offer.reason)return net.requestSeat(offer.friend.id)
      const target=hero.walking?hero.vehicles(street,traffic.cars):undefined
      if(offer&&!target){hud.message(offer.reason+' · '+offer.friend.name);return}
      hero.interact(street,traffic.cars)
      if(!net.connected)return
      if(target&&!hero.walking){
        if('active' in target)net.send({type:'take',id:target.id})
        else if(!target.key.startsWith('mine-'))net.send({type:'parked',key:target.key})
      }
      net.transmit(true)
    },
    action(type:string,id:number){
      switch(type){
        case 'common':{
          const name=$<HTMLInputElement>('room-name')?.value??net.nickname
          net.leave()
          net.saveName(name)
          if(location.hash.startsWith('#room='))history.replaceState(null,'',location.pathname+location.search)
          net.connect(net.nickname,'',true)
          return
        }
        case 'create':case 'join':
          if(type==='join'&&!net.entry){net.error='Введи шестизначный код комнаты';menu.lobby();$<HTMLInputElement>('room-code')?.focus();return}
          net.connect($<HTMLInputElement>('room-name')?.value??net.nickname,type==='create'?'':net.entry);return
        case 'leave':net.leave();return
        case 'copy-code':case 'copy-link':void invite(net,type==='copy-link');return
        case 'nearby':if(!net.common)void near(id).catch(fail);return
        case 'pin':{
          if(!net.code||!net.connected)return
          const pt=menu.map?.selected?.target
          if(pt){
            const pin={x:pt.x,z:pt.z,y:pt.y}
            if(j.job>=0)j.cancel()
            net.send({type:'pin',pin});resume()
          }
          return
        }
        case 'follow-pin':follow();resume();return
        case 'clear-pin':net.send({type:'pin',pin:null});return
        case 'race':net.send({type:'race',course:'centre'});return
        case 'race-academy':net.send({type:'race',course:'academy'});return
        case 'stop-race':net.send({type:'cancel'});return
        default:menu.action(type,id)
      }
    },
    step(){
      // Только активный кадр после загрузки, восстановления WebGL и выхода из паузы.
      if(pendingStart&&pendingStart===net.race&&net.connected&&net.send({type:'ready'}))pendingStart=null
      if(meeting&&!j.label.startsWith('Встреча'))meeting=false
      const point=net.gate
      if(!competing||!point||missed)return
      const d=Math.sqrt(dist2(point,p))
      closest=Math.min(closest,d)
      // Оставляем запас на доставку сообщения о прохождении створа.
      if(d>closest+40||j.route&&j.route.left<25&&d>50){
        const road=roads.nearest(point,70,drivable,point.y)
        if(road){
          j.mark(road,'Вернись к створу '+(gate+1))
          j.target=point
          missed=true
        }
      }
    }
  }
}
