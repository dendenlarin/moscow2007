import {TAU} from '../math.ts'
import {trackOffset,type MetroBlock,type MetroStation} from '../world/metro.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,tint,type Batch,type P3} from './batch.ts'
import {exitBoard} from './metro-belyaevo.ts'

type Signs=Parameters<typeof exitBoard>[1]
const sides=[-1,1] as const

// Значения яркости для общего атласа cladding 128 × 128. У терракоты
// частые вертикальные рёбра, у оливковых панелей вытянутая овальная выемка.
function ribs(i:number,j:number){
  if(i%32<2||j%32===0)return 114
  const u=i%16
  return u<3?146:u<6?255:234-6*(u-6)
}
function cells(i:number,j:number){
  const x=i%32,z=j%64
  if(x<2||z<2)return 95
  const u=(x-16)/13,v=Math.sign(z-32)*Math.max(0,Math.abs(z-32)-14)/14
  const r=u*u+v*v
  return r>1?245:r>.78?193-46*v:215-28*v
}

export const yasenevoFinish={
  teplystan:{marble:0xeee7d9,floor:0x918b84,inlay:0x383435,wall:0xba6944,band:0xba6944,
    base:0x473634,beam:2.95,lamps:[],tile:32,repeat:1.28,shade:ribs},
  yasenevo:{marble:0xa5a08c,floor:0x858381,inlay:0x333333,wall:0xb1a662,band:0xb1a662,
    base:0x776451,beam:2.95,lamps:[],tile:32,repeat:1.28,shade:cells}
}

function teplyColumn(b:Batch,tiles:Batch,signs:Signs,o:MetroBlock){
  const {x,y,z,w,d}=o,f=yasenevoFinish.teplystan
  b.box(x,y,z,w,3.98,d,f.marble)
  // Белый камень виден вдоль зала. На узких боковых гранях та же
  // рифлёная керамика, что и на путевой стене.
  for(const side of sides){
    const u=x+side*(w/2+.004),v=z+side*(d/2+.004)
    tiles.quad([u,y+.22,z-.26],[u,y+.22,z+.26],[u,y+3.97,z+.26],[u,y+3.97,z-.26],
      f.wall,PLAIN,.5,3)
    for(let i=1;i<=5;i++){
      const h=y+i*.66
      b.quad([x-w/2,h,v],[x+w/2,h,v],[x+w/2,h+.012,v],[x-w/2,h+.012,v],0xbeb9ad)
    }
  }
  // Тёмная памятная доска на рифлёной грани. Место в ряду оценено.
  if(x>0&&z===3){
    const u=x-w/2
    b.box(u-.023,y+1.33,z,.032,.54,.42,0x443329)
    signs.put(u-.045,y+1.62,z,-Math.PI/2,.36,.078,'ТЁПЛЫЙ СТАН','#443329','#f6d395')
    signs.put(u-.045,y+1.49,z,-Math.PI/2,.38,.07,'6 НОЯБРЯ 1987','#443329','#f6d395')
  }
}

function roundColumn(b:Batch,o:MetroBlock){
  const {x,y,z,w}=o,r=w/2,f=yasenevoFinish.yasenevo
  const pt=(a:number,h:number):P3=>[x+r*Math.cos(a),y+h,z+r*Math.sin(a)]
  for(let i=0;i<12;i++){
    const a=TAU*i/12,d=TAU*(i+1)/12
    const c=tint(f.marble,.83+.17*Math.cos(a+.6))
    b.quad(pt(a,0),pt(d,0),pt(d,3.68),pt(a,3.68),c,PLAIN,1,1,0,0,f.marble)
    b.quad(pt(a,3.68),pt(d,3.68),pt(d,3.98),pt(a,3.98),0xe5e2d7)
  }
}

// Плафоны на четырёх коротких плечах. Светлые боковые кессоны вынесены
// над колеями, люстры идут двумя рядами со стороны центрального прохода.
function chandelier(b:Batch,x:number,y:number,z:number){
  const bronze=0x594638,glass=0xfff8d5
  b.box(x,y,z,.06,.69,.06,bronze)
  for(const dx of sides)for(const dz of sides){
    const u=x+dx*.225,v=z+dz*.225
    b.quad([x,y,z],[u,y,v],[u,y+.044,v],[x,y+.044,z],bronze)
    const rim=(a:number):P3=>[u+.134*Math.cos(a),y+.15,v+.134*Math.sin(a)]
    for(let i=0;i<6;i++){
      const a=rim(TAU*i/6),d=rim(TAU*(i+1)/6)
      b.triangle([u,y+.025,v],a,d,glass,LIT)
      b.triangle(a,[u,y+.28,v],d,glass,LIT)
    }
  }
}

// В дальнем конце перехода под Профсоюзной турникетов уже не видно.
// Повторяем направление по пути к ним и на длинной галерее за Тарусской.
function directions(b:Batch,signs:Signs,s:MetroStation){
  for(const r of s.rooms){
    if(r.zone!=='passage')continue
    const h=r.a.y+2.4,z=(r.a.z+r.b.z)/2
    const board=(x:number,angle:number)=>{
      const a=new Elevation(b,x,z,angle)
      a.box(0,h,0,3.84,.5,.1,0x263e50)
      for(const d of sides){
        a.box(d*1.6,h+.5,0,.03,r.height-2.9,.03,0x8e9799)
        const [u,y,v]=a.pt(0,h+.04,d*.06)
        signs.put(u,y,v,d>0?angle:angle+Math.PI,3.76,.42,d>0?'К ПОЕЗДАМ  ↑':'ВЫХОД В ГОРОД  ↑')
      }
    }
    if(r.half>40){
      for(let x=-42;x>r.a.x-r.half+5;x-=42)board(x,-Math.PI/2)
    }else if(Math.abs(r.b.z-r.a.z)>70){
      board(r.a.x,r.a.z>r.b.z?0:Math.PI)
    }
  }
}

/** Обычный platform оставляет пути, края острова и указатели поездов.
 * Колонны строим здесь по тем же блокам, по которым ходит игрок. */
export function yasenevoDecor(b:Batch,tiles:Batch,signs:Signs,s:MetroStation){
  if(s.id!=='teplystan'&&s.id!=='yasenevo')return
  const {y,halfLength:l}=s,f=yasenevoFinish[s.id],ts=s.id==='teplystan'
  const top=y+s.rooms[0].height
  directions(b,signs,s)
  for(const o of s.blocks)if(o.kind==='column'){
    if(ts)teplyColumn(b,tiles,signs,o)
    else roundColumn(b,o)
  }
  for(const side of sides){
    const label=ts?(side<0?'Профсоюзная ул.  •  ул. Тёплый Стан':'Новоясеневский просп.  •  Автобус № 398'):
      (side<0?'Тарусская ул.  •  Новоясеневский просп.':'Ясногорская ул.  •  Новоясеневский просп.')
    exitBoard(b,signs,s,side,label)
    const edge=side*(ts?2.95:4.05)
    b.quad([edge-.14,y+.012,-l],[edge-.14,y+.012,l],[edge+.14,y+.012,l],[edge+.14,y+.012,-l],f.inlay)
    if(ts){
      for(const x of [.15,4.35]){
        const u=x*side,h=top-.09
        b.quad([u-.105,h,-l],[u+.105,h,-l],[u+.105,h,l],[u-.105,h,l],0xfff8e6,LIT)
      }
    }else{
      const u=side*3.4,v=side*(trackOffset(s)+2.55),h=top-.21
      // Горизонтальная каменная полоса за буквами названия станции.
      const x=v-side*.013
      b.quad([x,y+1.15,-l],[x,y+1.15,l],[x,y+1.96,l],[x,y+1.96,-l],0x968573)
      b.quad([u,h,-l],[u,h,l],[v,h,l],[v,h,-l],0x595253)
      for(let z=-78;z<=78;z+=6){
        b.disk(side*6.2,h-.012,z,2.64,0xa39e92,PLAIN,1,16)
        b.disk(side*6.2,h-.025,z,2.51,0xe6e1d7,PLAIN,1,16)
        chandelier(b,side*1.91,top-.69,z)
      }
    }
  }
  for(let z=-75;z<=75;z+=ts?3:6){
    b.beam([-8.96,top-.13,z],[8.96,top-.13,z],.24,ts?0xe7e3d9:0xb9b6ad)
    if(!ts||z%6===0){
      const w=ts?4.05:2.95
      b.quad([-w,y+.014,z-.17],[-w,y+.014,z+.17],[w,y+.014,z+.17],[w,y+.014,z-.17],f.inlay)
    }
  }
}
