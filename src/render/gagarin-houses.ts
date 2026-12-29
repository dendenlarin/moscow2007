import {gagarinHome} from '../world/gagarin-block.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,GRAIN,LOGGIA,METAL,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import {oldBalcony,porch,services} from './housing-details.ts'
import type {Address} from './plates.ts'
import {vavilovaTower} from './gagarin-tower.ts'

// Два ската от фактических карнизов к серединам торцов. Конёк остаётся
// на высоте дома из карты, в том числе при смене детализации.
function roof(b:Batch,f:Feature,y:number,paint:number){
  const p=f.p
  const v=(i:number):P3=>[p[i*2],y,p[i*2+1]]
  const ridge=(i:number,j:number):P3=>[(p[i]+p[j])/2,f.height,(p[i+1]+p[j+1])/2]
  const north=ridge(0,6),south=ridge(2,4)
  b.quad(v(1),v(0),north,south,paint,METAL,8,1)
  b.quad(v(3),v(2),south,north,paint,METAL,8,1)
}

function stack(a:Elevation,x:number,base:number,step:number,id:number,near:boolean){
  // Вдали остаётся одна полоса остекления. Вблизи видны консоли,
  // решётки, застеклённые рамы и открытые площадки со второго этажа.
  if(!near){
    a.panel(x,base+step,.08,2.52,4*step,0xabaea4,LOGGIA,1,4,id%101,1,0xd3cfc6)
    return
  }
  for(let floor=1;floor<5;floor++)
    oldBalcony(a,x,base+step*floor,2.52,step,id+floor*13,floor===4,floor<4)
}

// Вызывается из purpose после foundation. Сам рисует все входы, чтобы
// на ступенях не возникла вторая дверь из общего mappedDoors.
export function gagarinBuilding(b:Batch,f:Feature,plates?:Address[]){
  const home=gagarinHome(f)
  if(!home)return false
  if(home.no==='8'){
    vavilovaTower(b,f,plates)
    return true
  }
  const ten=home.no==='10',face=ten?0xe4d5b9:0xd9ddd1,trim=ten?0x9c6a51:0x597877
  const zinc=ten?0x727d7b:0x887062,base=ten?1.26:1.04,eaves=f.height-1.42
  const step=(eaves-base-.22)/5
  b.walls(f.p,-.14,base+.14,tint(trim,.7),GRAIN,4,.4,trim)
  b.walls(f.p,eaves-.22,.22,0xece7d7)
  roof(b,f,eaves,zinc)
  eachWall(b,f.p,(a,w,i)=>{
    const end=i===0||i===4,yard=i===6,id=(f.seed+i*31)%127
    const cols=end?4:yard?15:18
    a.panel(0,base,0,w,5*step,tint(face,.76),end?BARE:WINDOWS,cols,5,id,1,face)
    if(end){
      a.b.triangle(a.pt(-w/2,eaves,0),a.pt(w/2,eaves,0),a.pt(0,f.height,0),face)
      for(const s of [-1,1]){
        a.panel(s*w*.25,base,.024,3.04,5*step,tint(face,.76),WINDOWS,1,5,id+21+s,1,face)
        stack(a,s*w*.25,base,step,id+21+s,!!plates)
      }
      if(!plates)return
      a.panel(0,eaves+.32,.042,.82,.39,0x504f49)
      for(let j=0;j<3;j++)a.panel(0,eaves+.36+j*.12,.063,.87,.037,0xada99c)
      for(const s of [-1,1])a.beam(0,f.height,.08,s*w/2,eaves,.08,.105,zinc)
      // Южный торец смотрит на трамвайную улицу. Между балконами
      // остаётся место для синей адресной таблички.
      if(i===4)a.tag(plates,0,3.54,.12,'улица Вавилова|'+home.no,3.12,.52)
      return
    }
    if(!yard){
      for(const k of [1,4,7,10,13,16])
        stack(a,((k+.5)/cols-.5)*w,base,step,id+k*17,!!plates)
    }
    if(!plates)return
    a.ledge(0,eaves-.17,.13,w+.22,.15,.44,zinc)
    const entries:number[]=[]
    if(yard){
      // Стена 3 записана с юга на север. По узлам OSM это подъезды 3, 2, 1.
      for(let k=0;k<3;k++){
        const x=w/2-home.doors[2*k+1]*.1
        const [u,,v]=a.pt(x,0,.7),y=ground(u,v)-b.level!
        entries.push(x)
        a.panel(x,base,.032,3.22,5*step,tint(face,.74),BARE,1,5,0,0,face)
        a.panel(x,base+step,.052,2.39,4*step,trim,WINDOWS,1,4,id+k,1,face)
        porch(a,x,y,2.54,f.seed+k)
        a.sign(plates,x,y+2.42,1.51,1.26,.205,'ПОДЪЕЗД '+(3-k),'#244365','#f2f1e7')
        // Шахты смещены от конька в сторону двора.
        a.box(x+2.2,eaves+.76,-4.76,.94,1.32,.69,0xb99779)
        a.box(x+2.2,eaves+2.08,-4.76,1.09,.12,.87,0x727874)
      }
    }
    services(a,w,eaves,cols,step,id,entries,yard,trim)
  })
  return true
}
