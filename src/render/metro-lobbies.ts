import type {MetroBlock,MetroRoom,MetroStation,MetroWall} from '../world/metro.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,tint,type Batch,type Paint} from './batch.ts'
import {gateBoard,information,ticketOffice,turnstile,type LobbySigns} from './metro-lobby-fixtures.ts'
import {lobbySurfaces} from './metro-lobby-surfaces.ts'

type Finish={stone:number; toe:number; floor:number; inlay:number; trim:number; lamp:number}
const sides=[-1,1] as const
const warm=0xfff1c7,cool=0xeafffb,milk=0xfffbe6
// Облицовка кассового этажа. Привязка по id, без зависимости от порядка
// станций и без обязательного элемента для каждой будущей линии.
const finishes:Partial<Record<string,Finish>>={
  tretyakovskaya: {stone:0xe6d7bf,toe:0x493d37,floor:0x9c8b7e,inlay:0x833f33,trim:0x96643d,lamp:warm},
  oktyabrskaya:   {stone:0xe7e4d7,toe:0x403f3c,floor:0x888684,inlay:0x383937,trim:0x897456,lamp:warm},
  shabolovskaya:  {stone:0xf2eee6,toe:0x888788,floor:0xa69b93,inlay:0x80544a,trim:0x90999a,lamp:milk},
  leninsky:       {stone:0xeee3c5,toe:0x574d40,floor:0x9b9085,inlay:0x834f40,trim:0xa89064,lamp:warm},
  akademicheskaya:{stone:0xe8e8df,toe:0x3f4543,floor:0x9a9d9a,inlay:0x636e70,trim:0x52756b,lamp:cool},
  profsoyuznaya:  {stone:0xd9d8d0,toe:0x565656,floor:0x989893,inlay:0x9f4d3e,trim:0x868785,lamp:milk},
  cheryomushki:   {stone:0xebe1c4,toe:0x393336,floor:0x8c8987,inlay:0x9d553e,trim:0x904739,lamp:milk},
  kaluzhskaya:    {stone:0xe2c9c0,toe:0x6b6663,floor:0x818385,inlay:0xc2bdb2,trim:0x785544,lamp:milk},
  belyaevo:       {stone:0xebe6d9,toe:0x373937,floor:0x88847e,inlay:0xbabeac,trim:0x82776c,lamp:warm},
  konkovo:        {stone:0xe1dfd3,toe:0x6e4534,floor:0x8e8c87,inlay:0x595b59,trim:0x936042,lamp:milk},
  teplystan:      {stone:0xe8dfce,toe:0x473b35,floor:0x98928b,inlay:0x463d38,trim:0xb65a34,lamp:warm},
  yasenevo:       {stone:0xdad7c8,toe:0x534e43,floor:0x898782,inlay:0x353330,trim:0x95904f,lamp:cool},
  novoyasenevskaya:{stone:0xd6ac94,toe:0x584849,floor:0x847e78,inlay:0xc7bcab,trim:0x3a584a,lamp:milk}
}
const finish=(s:MetroStation)=>Object.hasOwn(finishes,s.id)?finishes[s.id]:undefined

export function lobbyFurniture(b:Batch,signs:LobbySigns,s:MetroStation,o:MetroBlock,low:boolean){
  if(o.kind!=='gate'&&o.kind!=='ticket')return
  const f=finish(s)
  if(!f){
    // Другая линия может задать собственные габариты. Не навязываем
    // ей раскладку М6, валидаторы и дату на ценнике.
    const {x,y,z,w,d}=o
    if(o.kind==='gate'){
      b.box(x,y,z,w,.93,d,0x9ca5a6,0,0x293d44)
      b.box(x,y+.93,z,w*.53,.027,d*.19,0xf0b14b)
    }else{
      b.box(x,y,z,w,.98,d,0x754d38)
      b.box(x,y+.98,z,w,1.41,d,0x4c6066)
      b.box(x,y+2.39,z,w,.48,d,0xe7e2ce)
      signs.put(x,y+2.43,z-(z<0?-1:1)*(d/2+.011),z<0?0:Math.PI,w*.9,.39,'КАССА','#f3e5c4','#9d2c28')
    }
    return
  }
  if(o.kind==='gate')turnstile(b,o,low)
  else ticketOffice(b,signs,o,f.trim,f.toe,low)
}

// Площадки снаружи на верхней ступени тоже имеют zone='passage'.
// Ни они, ни мостик между островами не принадлежат кассовому этажу.
function interior(s:MetroStation,r:MetroRoom){
  if(r.zone!=='lobby'&&r.zone!=='passage'||'profile' in r||r.a.y!==r.b.y||r.a.x!==r.b.x||r.height<3)return false
  return r.zone==='lobby'||Math.abs(r.a.z-r.b.z)>1&&s.rooms.some(q=>q.zone==='lobby'&&q.a.y===r.a.y)
}

// Один отрезок уже подрезан по соседним помещениям в world/metro.walls.
// Ищем внутреннюю нормаль, не достраиваем проёмы до ширины зала.
function wallFace(b:Batch,s:MetroStation,w:MetroWall){
  const {a,b:d}=w
  if(w.glass||a.y!==d.y)return
  for(const r of s.rooms){
    if(r.a.y!==a.y||r.height!==w.height||!interior(s,r))continue
    const l=r.a.x-r.half,right=r.a.x+r.half
    if(a.z===d.z&&(a.z===r.a.z||a.z===r.b.z)&&a.x>=l-.0001&&d.x<=right+.0001){
      const turn=a.z<Math.max(r.a.z,r.b.z)?0:Math.PI
      return {r,face:new Elevation(b,(a.x+d.x)/2,a.z,turn),width:d.x-a.x}
    }
    if(a.z===r.a.z&&d.z===r.b.z&&a.x===d.x&&(a.x===l||a.x===right)){
      const turn=a.x===l?Math.PI/2:-Math.PI/2
      return {r,face:new Elevation(b,a.x,(a.z+d.z)/2,turn),width:Math.abs(d.z-a.z)}
    }
  }
}

// Небольшие фрагменты облицовки после контроля. У глубоких станций
// короткий тамбур, у южных длинная стена вдоль лестничной площадки.
function detail(f:Elevation,id:string,y:number,width:number,trim:number){
  const half=width/2
  if(id==='tretyakovskaya'){
    // Два обрамления, как два разных зала за общими турникетами.
    f.panel(0,y+.87,.012,width,1.24,0x714f39)
    for(const k of sides){
      const x=k*half*.48
      f.panel(x,y+.97,.018,half*.8,1.03,0xb08a5e)
      f.panel(x,y+1.02,.024,half*.67,.79,0x503b32)
      if(k<0)f.arc(x,y+1.58,.031,half*.26,.036,0xe0c390,.27,0,Math.PI,10)
      else f.panel(x,y+1.82,.031,half*.61,.036,0xe0c390)
    }
  }else if(id==='profsoyuznaya'){
    // Белая диагональная раскладка с тонкими серыми швами.
    const n=Math.max(2,Math.floor(width/.26)),step=width/n,h=y+1.43
    for(let i=0;i<n;i++){
      const x=-half+step*(i+.5),u=step*.48
      for(const row of [-1,0,1]){
        const v=h+row*step
        f.b.quad(f.pt(x-u,v,.012),f.pt(x,v-u,.012),f.pt(x+u,v,.012),f.pt(x,v+u,.012),
          (i+row)%2?0xf9f4e3:0xf5f2e7)
      }
    }
  }else if(id==='teplystan'||id==='kaluzhskaya'){
    // Тёплая рифлёная керамика либо узкие чеканные металлические кассеты.
    const clay=id==='teplystan',n=clay?13:5,p=width/n
    f.panel(0,y+.48,.01,width,1.91,tint(trim,.53))
    for(let i=0;i<n;i++){
      const x=-half+p*i
      const facet=(a:number,u:number,d:number,v:number,t:number)=>f.b.quad(f.pt(x+a*p,y+.5,d),
        f.pt(x+u*p,y+.5,v),f.pt(x+u*p,y+2.37,v),f.pt(x+a*p,y+2.37,d),tint(trim,t))
      facet(.035,.31,.012,.051,1.33)
      facet(.31,.975,.051,.012,.93)
    }
  }else if(id==='yasenevo'||id==='novoyasenevskaya'){
    const olive=id==='yasenevo',count=olive?4:6,pitch=width/count
    f.panel(0,y+.81,.011,width,1.33,tint(trim,.69))
    for(let i=0;i<count;i++){
      const x=-half+pitch*(i+.5)
      f.panel(x,y+.826,.016,pitch*.942,1.3,trim,PLAIN,1,1,0,0,tint(trim,1.35))
      if(olive){
        f.arc(x,y+1.48,.024,pitch*.32,.037,tint(trim,.58),.534,0,Math.PI*2,10)
      }else{
        for(let j=0;j<3;j++)f.panel(x,y+.87+j*.418,.022,pitch*.78,.338,
          tint(trim,.61),PLAIN,1,1,0,0,tint(trim,1.32))
      }
    }
  }
}

export function lobbyWall(b:Batch,s:MetroStation,w:MetroWall,low:boolean){
  const f=finish(s)
  if(!f)return false
  const side=wallFace(b,s,w)
  if(!side||side.width<.001)return false
  const {face,width,r}=side,{a,height:h}=w,{y}=a,id=s.id
  const lobby=r.zone==='lobby',long=a.x===w.b.x
  const base=id==='shabolovskaya'?.095:id==='konkovo'?.63:.26
  const stone=lobby?f.stone:tint(f.stone,.94)
  face.panel(0,y,0,width,base,f.toe,PLAIN,1,1,0,0,tint(f.toe,1.24))
  // Отдельные плиты, светлее вверху. На длинной галерее ограничен
  // шаг детализации, на коротких простенках не бывает выступающих краёв.
  const n=low?1:Math.min(18,Math.ceil(width/(lobby?1.28:3))),step=width/n
  for(let i=0;i<n;i++){
    const c=tint(stone,1+.046*Math.sin(i*12.7+a.z))
    face.panel((i+.5)*step-width/2,y+base,0,step,h-base,tint(c,.73),PLAIN,1,1,0,0,c)
    if(i&&step>.35&&(lobby||i%2))face.panel(i*step-width/2,y+base,.003,.012,h-base,tint(stone,.6))
  }
  const band=(at:number,size:number,color:Paint)=>face.panel(0,y+at,.006,width,size,color)
  if(id==='cheryomushki'){
    for(const at of [.89,1.85])band(at,.103,f.trim)
  }else if(id==='akademicheskaya'){
    band(2.42,.14,f.trim)
    band(2.58,.042,0x94b6ae)
  }else if(id==='leninsky'||id==='oktyabrskaya'){
    band(h-.541,.479,0x64645b)
    const bays=Math.ceil(width/(id==='leninsky'?1.56:1.04)),size=width/bays
    if(size>.18)for(let i=0;i<bays;i++)face.panel((i+.5)*size-width/2,y+h-.496,.009,
      size-.074,.386,0x849391,PLAIN,1,1,0,0,0xe7efea)
  }else if(id!=='shabolovskaya'&&id!=='belyaevo'){
    band(base+.06,.036,f.trim)
    band(h-.29,.155,f.trim)
  }
  if(lobby&&long&&!low){
    const gate=row(s,r)
    if(gate){
      const z=gate.z+Math.sign(r.a.z-gate.z)*Math.min(2.5,Math.abs(r.a.z-gate.z)*.46)
      const span=Math.min(3.6,Math.abs(gate.z-r.a.z)*.79)
      detail(face.at((face.z-z)*Math.sign(face.turn),0),id,y,span,f.trim)
    }
  }
  // Карман на фактической задней стене кассы. Рамка и считыватель
  // не доходят ни до края будки, ни до ближайшего лестничного проёма.
  if(!long&&!lobby)for(const o of s.blocks){
    if(o.kind!=='ticket'||o.y!==y||Math.abs(o.z-a.z)>o.d/2+.15)continue
    // У южной кассы Тёплого Стана слева начинается коридор.
    const x=s.id==='teplystan'&&o.z>0?-2.35:o.x-Math.sign(o.x)*(o.w/2+1.35)
    if(x-1.08<a.x||x+1.08>w.b.x)continue
    information(new Elevation(b,x,a.z,face.turn),y,low)
  }
  return true
}

function row(s:MetroStation,r:MetroRoom){
  return s.blocks.find(o=>o.kind==='gate'&&o.y===r.a.y&&
    o.z>=Math.min(r.a.z,r.b.z)&&o.z<=Math.max(r.a.z,r.b.z)&&Math.abs(o.x-r.a.x)<=r.half)
}

export function lobbyRoom(b:Batch,signs:LobbySigns,s:MetroStation,r:MetroRoom,low:boolean){
  const f=finish(s)
  if(!f||!interior(s,r))return false
  const gate=r.zone==='lobby'?row(s,r):undefined
  if(r.zone==='lobby'&&!gate)return false
  lobbySurfaces(b,s.id,r,f,gate,low)
  if(gate)gateBoard(b,signs,gate,r.a.y+r.height)
  return true
}
