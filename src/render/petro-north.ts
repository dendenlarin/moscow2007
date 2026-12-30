import {northPlot} from '../world/petro-north.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {BARE,BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,METAL,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import {oldBalcony,porch,services} from './housing-details.ts'
import {slopeRoof,wallTone} from './residential.ts'
import type {Address} from './plates.ts'

// У семёрки наружные стены крыльев выступают на 2,8 м. Вальмы и
// короткие скаты над уступами опираются на то же кольцо, что и цоколь.
function hipRoof(a:Elevation,w:number,f:Feature){
  const b=a.b,y=f.height,c=0x75817e
  const p=(i:number):P3=>[f.p[2*i],y,f.p[2*i+1]]
  const l=a.pt(-w/2+6.6,y+2.68,-7.25),r=a.pt(w/2-6.6,y+2.68,-7.25)
  b.quad(p(0),p(7),r,l,c,METAL,w/7,1)
  b.quad(p(4),p(3),l,r,c,METAL,(w-22)/7,1)
  for(const i of [1,2,3,5,6,7])b.triangle(p(i),p(i-1),i<4?l:r,c,METAL,1.8,1)
}

// Метка магазина 5016965915 у южного конца стены. Оператор и часы
// отмечены только в 2017 году. Для игры оставляем безымянные витрины.
function shop(a:Elevation,near:boolean){
  const [u,,v]=a.pt(0,0,.62),y=ground(u,v)-a.b.level!
  const green=0x28645b,cream=0xe6dbbb
  a.panel(0,y-.22,.026,8.52,3.35,green)
  a.panel(0,y+.34,.05,8.18,2.28,cream)
  for(const s of [-1,1]){
    a.display(s*2.52,y+.66,.074,2.94,1.79,s===1?14:21)
    if(near){
      a.box(s*2.52,y+.63,.1,.07,1.88,.12,cream)
      a.ledge(s*2.52,y+.51,.118,3.12,.13,.32,0xadada1)
    }
  }
  a.panel(0,y+.16,.078,1.78,2.46,0x263936)
  if(!near)return
  a.box(0,y-.14,.54,2.53,.32,1.14,0x877b69,0xbcb8ad)
  for(const s of [-1,1]){
    a.glass(s*.418,y+.42,.103,.75,2,1,1,0x415052)
    a.box(s*.115,y+1.12,.17,.041,.44,.12,cream)
  }
  a.b.quad(a.pt(-4.3,y+2.69,1.09),a.pt(4.3,y+2.69,1.09),
    a.pt(4.3,y+3.09,0),a.pt(-4.3,y+3.09,0),green,METAL,4,1)
  a.ledge(0,y+2.55,1.07,8.61,.17,.12,green)
  a.panel(0,y+2.58,1.14,8.6,.036,cream)
}

const courtyardWall=(no:string)=>no==='7'?8:no==='9А'?4:0
// Все четыре проверенных кольца имеют положительную площадь.
// У 9А входы оценены по четырём секциям и свободной стороне двора.
// Не добавляем их в реестр и не выводим номера на дверях.
function landings(f:Feature,w:number){
  const e=f.entrances
  if(!e)return [3,1,-1,-3].map(i=>w*i/8)
  const xs:number[]=[]
  for(let i=1;i<e.length;i+=2)xs.push(w/2-e[i]*.1)
  return xs
}

export function northBuilding(b:Batch,f:Feature,plates?:Address[]){
  const site=northPlot(f)
  if(!site)return false
  const {no}=site,old=no==='7',panel=no==='9',grey=no==='9А'
  const color=wallTone(f,old?0xe2c699:panel?0xe1d1ac:grey?0xc0bebe:0xe6d6b7)
  const shade=tint(color,.76),band=old?0x9c5d49:panel?0x658778:grey?0x896451:0xa35542
  const face=panel?WINDOWS:BRICK_WINDOWS,bare=panel?BARE:BARE_BRICK
  const base=old?1.12:.84,cap=old?.78:panel?.45:.56,h=f.height-base-cap,step=h/5
  const address='Локомотивный проезд|'+no
  b.walls(f.p,-.15,base+.15,0x82766c,GRAIN,5,.25,0xad9d87)
  b.walls(f.p,base+h,cap,band,bare,3.1,.19)
  if(!old&&(no!=='11/10'||!slopeRoof(b,f,f.height,0x778481)))
    b.plane(f.p,f.height,0x74726a,FELT,9)
  eachWall(b,f.p,(a,w,i)=>{
    const yard=i===courtyardWall(no),street=i===(old||grey?0:4)
    const seed=(f.seed+i*11)%101
    if(plates)a.ledge(0,f.height-.18,.067,w+.04,.18,old?.5:.27,0xe2dccd)
    if(yard){
      const xs=landings(f,w),half=old?1.69:1.55
      // Оконные простенки заканчиваются у лестницы. На первом этаже
      // за дверью нет светящегося окна даже при смене детализации.
      let left=-w/2
      const windows=(right:number)=>{
        const span=right-left
        a.panel((right+left)/2,base,0,span,h,shade,face,Math.max(1,Math.round(span/3.08)),5,
          seed+Math.round(left+w/2),0,color)
      }
      for(let j=xs.length-1;j>=0;j--){
        const x=xs[j]
        windows(x-half)
        left=x+half
        a.panel(x,base,0,2*half,h,panel?band:shade,bare,1,5,0,0,panel?0x90a891:color)
        for(let k=1;k<5;k++){
          const sill=base+step*k-.32
          if(plates)a.panel(x,sill-.09,.02,1.86,1.56,0xe9e3d6)
          a.glass(x,sill,.045,1.68,1.37,2,1,0x475354)
        }
        if(!plates)continue
        const [u,,v]=a.pt(x,0,.68),y=ground(u,v)-b.level!
        porch(a,x,y,old?2.68:2.48,f.seed+j,old?0xd4c2a8:undefined)
        if(!grey)a.sign(plates,x,y+2.112,old?.188:.334,1.06,.193,'ПОДЪЕЗД '+(old?3-j:j+1),'#26465b','#fff7db')
      }
      windows(w/2)
      if(plates){
        services(a,w,f.height,Math.round(w/3.1),step,seed,xs,true,0xb7a58d)
        a.tag(plates,0,2.9,.13,address,2.75,.42)
      }
      return
    }
    if(!street){
      if(old&&w>7)a.panel(0,base,0,w,h,shade,face,w>14?4:3,5,seed,0,color)
      else{
        a.panel(0,base,0,w,h,shade,bare,Math.max(1,w/3),5,0,0,color)
        if(w>7){
          a.panel((grey?-1:1)*.18*w,base,.022,2.86,h,shade,face,1,5,seed,0,color)
          a.panel(-.34*w,base,.019,.43,h,band)
        }
      }
      if(plates&&i===2)a.tag(plates,-w*.16,3.23,.09,address,3.27,.46)
      return
    }
    const bays=old?22:panel?30:24,dx=w/bays
    if(old){
      hipRoof(a,w,f)
      a.panel(0,base+step,0,w,4*step,shade,face,bays,4,seed,1,color)
      a.panel(1.5*dx,base,0,w-3*dx,step,shade,face,bays-3,1,seed+3,0,color)
      a.panel((3*dx-w)/2,base,0,3*dx,step,shade,bare,3,1,0,0,color)
      shop(a.at((3*dx-w)/2,0),!!plates)
      if(plates)a.ledge(0,base+step-.14,.074,w,.14,.31,0xd3c6b0)
    }else a.panel(0,base,0,w,h,shade,face,bays,5,seed,0,color)
    if(!plates)return
    const columns=old?[1,5,8,13,16,20]:panel?[1,4,7,10,13,16,19,22,25,28]:
      grey?[2,3,8,9,14,15,20,21]:[1,4,7,10,13,16,19,22]
    for(const col of columns){
      const x=(col+.5-bays/2)*dx
      for(let k=1;k<5;k++)oldBalcony(a,x,base+k*step,old?2.41:grey?2.79:2.59,step,
        seed+37*col+13*k,k===4,k<4)
    }
    a.tag(plates,old?w/2-2.28:-w/2+2.28,3.07,.108,address,3.04,.45)
  })
  return true
}
