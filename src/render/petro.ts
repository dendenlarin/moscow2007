import type {Feature} from '../world/tiles.ts'
import {bazaar,groceries,stopHall} from './petro-market.ts'
import {petroCourts} from './petro-courts.ts'
import {campus} from './petro-campus.ts'
import {workshop} from './petro-workshop.ts'
import {railStation} from './petro-station.ts'
import {komsomolets} from './komsomolets.ts'
import {ground} from '../world/relief.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {Batch,FELT,LIT,MASONRY} from './batch.ts'
import type {Address} from './plates.ts'

const cladding=0xe0ded4,stone=0x726763,brick=0x9d4e33
const blue=0x196399,light=0x59b9db
const grade=(a:Elevation,x=0,d=0)=>{
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)-a.b.level!
}

function lobby(b:Batch,f:Feature,plates?:Address[]){
  // Нижний ярус разбит по створкам. Сплошная оболочка закрыла бы дверь.
  b.walls(f.p,3.2,f.height-3.2,brick,MASONRY,12.48,8)
  b.plane(f.p,f.height+.015,0x756f64,FELT)
  b.walls(f.p,f.height-.35,.38,0x645d54)
  eachWall(b,f.p,(a,w)=>{
    // Витражи и входы обращены к остановкам и торговым рядам.
    const entrance=a.turn>2.7||a.turn< -1.6
    const base=grade(a),y=base+.34
    const baseWall=(l:number,r:number)=>{
      a.masonry((l+r)/2,-.13,0,r-l,3.33,brick)
      a.panel((l+r)/2,base-.5,.015,r-l,.96,stone)
    }
    a.box(0,5.1,.69,w+2.9,3.54,1.56,cladding,0x837f75)
    a.box(0,4.96,.68,w+2.95,.16,1.61,0x454239)
    a.box(0,8.52,.68,w+3,.17,1.61,0x777b78)
    if(!entrance){
      baseWall(-w/2,w/2)
      for(const s of [-1,1])a.panel(s*w*.2,2.4,.03,w*.29,1.87,0x333632)
      if(!plates)return
      a.box(0,base,.06,3.16,3.16,.22,0x645749)
      for(let j=-4;j<=4;j++)a.box(j*.31,base+.02,.17,.052,3.1,.039,0x271f1a)
      return
    }
    const width=w-5.7,c=.355*width,gap=2.24
    // Два крайних проёма продолжаются через витраж, цоколь и крыльцо.
    for(const [l,r] of [[-w/2,-c-gap],[-c+gap,c-gap],[c+gap,w/2]]){
      baseWall(l,r)
      const left=Math.max(l,-width/2),right=Math.min(r,width/2),x=(left+right)/2
      a.panel(x,y,.034,right-left,4.97-y,0x192832)
      a.box(x,y-.29,.86,right-left,.294,1.85,stone,0xb0a59b)
      if(plates)for(let i=0;i<2;i++)
        a.box(x,base-.38-i*.21,2.1+i*.36,right-left,.58,.38,stone,0xcac0b4)
    }
    // Сквозные крайние створы остаются открыты и издали. Передний
    // край фриза виден снизу, за ним — обрамление высоких фрамуг.
    b.quad(a.pt(-w/2,4.96,0),a.pt(w/2,4.96,0),a.pt(w/2,4.96,1.48),a.pt(-w/2,4.96,1.48),0xb9b5a9)
    for(const k of [-1,1]){
      const x=k*c
      a.ledge(x,y+2.35,.04,2*gap,.53,.27,0x575e59)
      a.panel(x,y+2.88,.078,5.04,.59,0x184d47)
      if(!plates)continue
      for(const side of [-1,1]){
        const u=x+side*(gap-.052)
        a.box(u,base-.29,.045,.104,3.03,.31,0xb0b1aa)
        a.box(u,y+.66,.218,.048,.52,.082,0xd5dad0)
      }
      a.panel(x,y+2.39,.19,4.21,.074,0xffebbd,LIT)
    }
    if(!plates)return
    for(let k=0;k<4;k++){
      const side=k%2?-1:1,centre=side*width*(k<2?.13:.355)
      if(k<2)a.panel(centre,y,.07,6.53,2.83,0x959b99)
      else for(const s of [-1,1])a.panel(centre+s*2.75,y+2.35,.07,1.02,.48,0x959b99)
      for(let j=0;j<6;j++){
        if(k>=2&&j>0&&j<5)continue
        const x=centre+(j-2.5)*1.07
        a.panel(x,y+.13,.088,.964,2.28,0x183540)
        a.panel(x,y+.87,.093,.968,.066,0x9ba09d)
        a.box(x+.36,y+.68,.126,.041,.5,.088,0xd5dad0)
        a.panel(x,y+2.31,.1,.97,.415,0x2d3f40)
      }
      if(k<2)a.panel(centre,y+2.88,.078,5.04,.59,0x164677)
      a.sign(plates,centre,y+2.91,.12,4.81,.513,k<2?'НЕТ  ПРОХОДА':'ВХОД  В  МЕТРО',
        k<2?'#164677':'#146057','#f0ead8')
    }
    // Свой рисунок цветного стекла над дверями, без заимствования панно.
    const n=30,t=width/n,palette=[0xc79748,0x4b9792,0xa8674c,0x4b6a8a]
    const lo=y+3.46,h=4.95-lo
    for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*t
      a.panel(x,lo,.07,t-.056,h,0x2b4747)
      const mid=lo+h*(.5+.32*Math.sin((j+.4)*.68))
      b.triangle(a.pt(x-t*.46,lo,.079),a.pt(x+t*.46,lo,.079),a.pt(x,mid,.079),palette[j%4])
      b.triangle(a.pt(x,mid+.045,.079),a.pt(x+t*.46,4.93,.079),a.pt(x-t*.46,4.93,.079),palette[(j+1)%4])
    }
    for(const s of [-1,1]){
      a.box(width*.248*s,y-.12,.41,.69,4.98-y+.12,.94,0x512f25)
      a.box(width*.498*s,y-.12,.41,.58,4.98-y+.12,.94,stone)
    }
    for(let i=1;i<46;i++)a.panel((i/46-.5)*(w+2.9),5.12,1.479,.064,3.35,0xaaa79c)
    a.sign(plates,0,6.04,1.523,19.68,1.39,'ПЕТРОВСКО-РАЗУМОВСКАЯ','#d7d4c9','#51392c')
    for(let i=-3;i<=3;i++)a.panel(i*4.74,4.87,1.495,2.51,.086,0xffdb9c,LIT)
    const m=a.at(-w*.39,1.66)
    for(const s of [-1,1]){
      m.beam(s*1.17,5.68,0,s*.77,7.99,0,.371,0xc22c20)
      m.beam(s*.77,7.99,0,0,6.03,0,.372,0xc22c20)
      m.box(s*1.17,5.58,0,.87,.23,.35,0xc22c20)
    }
  })
}

function complex(b:Batch,f:Feature,plates?:Address[]){
  // Пара корпусов у конечной. Сетка синего фасада и волна на парапете
  // видны со стороны выхода на фотографии от 15 мая 2008.
  const h=f.height
  shell(b,f,0x365a7b,blue,0x707375)
  eachWall(b,f.p,(a,w)=>{
    const main=a.turn>0&&a.turn<1
    if(w<6)return
    const lo=grade(a)
    a.panel(0,lo-.4,.022,w,3.23,0x174773)
    const n=Math.max(2,Math.round(w/(main?1.88:2.65))),t=w/n
    const crest=(x:number)=>h+(main?.98*(1+Math.cos(Math.PI*2*x/w)):0)
    const face=main?0x759cc1:0x5384af
    for(let j=0;j<n;j++){
      const x=j*t-w/2
      const top=crest(x),end=crest(x+t)
      const row=(y1:number,y2:number,t1:number,t2:number,d:number,c:number)=>{
        b.quad(a.pt(x,y1,d),a.pt(x+t,y2,d),a.pt(x+t,t2,d),a.pt(x,t1,d),c)
      }
      row(2.77,2.77,top-.99,end-.99,.052,j%7===3?0x5279a4:face)
      row(top-.99,end-.99,top,end,.052,light)
      if(!plates)continue
      a.panel(x,2.78,.089,.092,top-2.78,0x113d69)
      for(const y of [4.23,6.59,7.6,9.96])a.panel(x+t/2,y,.082,t,.069,blue)
      a.panel(x+t/2,6.62,.064,t,.92,j%4?0x5ab6d9:0x79c4e3)
      a.beam(x,top,.062,x+t,end,.062,.1,blue)
    }
    if(!plates)return
    if(!main){
      // Вторая линия витрин обращена к Локомотивному проезду.
      const count=Math.max(2,Math.floor(w/4.61)),step=(w-.41)/count
      a.ledge(0,3.18,.29,w,.18,.88,0x18486f)
      for(let j=0;j<count;j++){
        const x=(j+.5-count/2)*step,y=grade(a,x)
        if(j===Math.floor(count*.5)){
          a.panel(x,y-.07,.087,step,3.27-y,0x233541)
          a.glass(x,y+.12,.102,step-.35,2.89-y,4)
        }else a.display(x,y+.42,.086,step-.21,2.5-y,(5*j+f.seed)%16)
        a.panel(x-step*.5,y-.23,.114,.169,3.31-y,blue)
      }
      if(w>12){
        a.sign(plates,0,3.38,.13,Math.min(w*.82,14.7),.824,'ТОРГОВЫЙ  КОМПЛЕКС','#28517e','#fffdea','bold 25px Georgia')
        for(const s of [-1,1])a.panel(w*.32*s,2.99,.733,w*.26,.086,0xffdfa4,LIT)
      }
      return
    }
    a.ledge(0,3.06,.5,w,.181,1.27,0x204473)
    a.sign(plates,0,9.05,.125,Math.min(w*.8,29),1.25,'ТОРГОВЫЙ  КОМПЛЕКС','#28517e','#fffdea','bold 25px Georgia')
    a.disk(0,11.38,.092,.97,0xf5ebca)
    for(let i=0;i<6;i++)a.disk(.41*Math.sin(i*Math.PI/3),11.38+.41*Math.cos(i*Math.PI/3),.105,.241,[0xbd6036,0xe6a43b,0x55805d][i%3],.241,7)
    const count=Math.floor(w/5.86),step=(w-.5)/count
    for(let i=0;i<count;i++){
      const x=(i+.5-count/2)*step,y=grade(a,x)
      if(i===Math.floor(count/2)){
        a.panel(x,y-.05,.103,step-.4,3.1-y,0x1e2b33)
        for(const s of [-1,1])a.glass(x+s*1.18,y+.12,.12,2.29,2.69,2)
      }else a.display(x,y+.31,.086,step-.27,2.6-y,(i+f.seed)%16)
      a.panel(x-step/2,y-.15,.093,.18,3.2-y,blue)
    }
    for(let j=0;j<4;j++)a.sign(plates,w*(j-1.5)*.24,3.36,.134,w*.224,.841,
      (f.seed===28381?['ОПТИКА','САЛОН','АТЕЛЬЕ','ОБУВЬ']:['СВЯЗЬ','КОСМЕТИКА','ЧАСЫ','СУМКИ'])[j],'#195ba0','#f2f1e4')
  })
}

export function petroBuilding(b:Batch,f:Feature,plates?:Address[]){
  if(f.x< -3350||f.x> -2540||f.z< -10310||f.z> -9340)return false
  switch(f.seed){
    case 29430:return workshop(b,f,plates)
    case 21594:case 21663:case 21664:case 23290:case 23291:case 23301:return campus(b,f,plates)
    case 31978:case 31979:return groceries(b,f,plates)
    case 18364:case 18259:case 18365:case 18367:case 31980:bazaar(b,f,plates);break
    case 2877:case 19442:case 19443:case 61045:return railStation(b,f,plates)
    case 26282:case 26283:stopHall(b,f,plates);break
    case 56771:komsomolets(b,f,plates);break
    case 18256:
      if(f.p.length!==8||Math.hypot(f.x+2781.25,f.z+9629.3)>.1)return false
      lobby(b,f,plates)
      break
    case 28381:case 28382:complex(b,f,plates);break
    default:return petroCourts(b,f,plates)
  }
  return true
}
