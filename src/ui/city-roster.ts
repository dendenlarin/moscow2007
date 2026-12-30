import './city-roster.css'
import type {Player} from '../game/player.ts'
import {formatDistance} from '../math.ts'
import {bitAway,bitMetro,type CityPlayer} from '../net/protocol.ts'
import type {Atlas} from './cartography.ts'
import {cityEntries,nearestFirst,playerState,type CityEntry} from './city-players.ts'
import {$,icon,label} from './icon.ts'

// В обеих панелях сохраняем скролл и строки между снимками.
// Только на карте строка служит кнопкой. Событие обрабатывает общий data-do.
export function fillPlayers(list:HTMLElement,atlas:Atlas,entries:readonly CityEntry[],map=false){
  const sorted=entries.slice().sort(nearestFirst)
  const roads=atlas.roads
  const named=(i:number)=>!!roads.name(i)
  for(let i=0;i<sorted.length;i++){
    const p=sorted[i]
    let row=list.children.item(i) as HTMLElement|null
    if(!row){
      row=document.createElement(map?'button':'div')
      row.className='city-row'
      if(map)row.dataset.do='city-player'
      else row.setAttribute('role','listitem')
      row.innerHTML='<i></i><span><b dir="auto"></b><small></small></span><strong></strong>'
      list.append(row)
    }
    const street=p.f&bitMetro?null:roads.nearest(p,65,named)
    const state=playerState(p.self&&!map?{...p,f:p.f&~bitAway}:p)
    const detail=state+(street?' · '+roads.name(street.id):'')
    if(map)row.dataset.i=String(p.id)
    row.style.setProperty('--car',p.color)
    row.classList.toggle('city-self',p.self)
    row.children[0].textContent=String(p.slot+1)
    row.children[1].children[0].textContent=p.name
    row.children[1].children[1].textContent=detail
    row.children[2].textContent=p.self?'Ты':p.meters<100?Math.round(p.meters)+' м':formatDistance(p.meters)
    row.title=p.name+' · '+detail
  }
  while(list.childElementCount>sorted.length)list.lastElementChild!.remove()
}

export class CityRoster {
  private root?:HTMLElement
  private source?:readonly CityPlayer[]
  constructor(private atlas:Atlas,private hero:Player){}
  get visible(){return !!this.root}
  set(open:boolean){
    const net=this.atlas.net
    if(!open||!net.connected){
      this.root?.remove()
      this.root=undefined
      this.source=undefined
      return
    }
    if(!this.root){
      const root=document.createElement('section')
      root.id='city-players'
      root.className='glass'
      root.setAttribute('aria-labelledby','city-heading')
      root.innerHTML='<header>'+icon('friends',20)+'<h2 id="city-heading"></h2><b id="city-count"></b><kbd>Tab</kbd></header>'+
        '<div id="city-rows" class="scroll" role="list" tabindex="-1"></div>'+
        '<p id="city-wait">Получаем список игроков…</p>'
      $('ui').append(root)
      this.root=root
    }
    this.refresh()
  }
  refresh(){
    if(!this.root)return
    const net=this.atlas.net
    if(!net.connected){this.set(false);return}
    if(net.cityPlayers===this.source)return
    this.source=net.cityPlayers
    const entries=cityEntries(net,this.hero.motion)
    label('city-heading',net.common?'Общая Москва':'Частная комната')
    label('city-count',String(entries.length||(net.common?net.online:net.members.filter(m=>m.online).length)))
    $('city-wait').hidden=entries.length>0
    fillPlayers($('city-rows'),this.atlas,entries)
  }
}
