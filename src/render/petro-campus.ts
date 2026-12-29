import {CURRENT} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,FELT,GRAIN,LIT,METAL,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import {path} from './petro-courts.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

const cream=0xe6dec5,steel=0x465b59,stone=0x7d7770
const grade=(a:Elevation,x:number)=>{
  const [u,,v]=a.pt(x,0,.7)
  return ground(u,v)-a.b.level!
}

// Два длинных крыла и поперечный корпус имеют один и тот же порядок
// вершин во всех трёх планах. Каждая пара задаёт сечение от свеса до свеса.
const ribs=[[0,1],[19,2],[18,3],[17,4],[16,4],[15,4],[14,5],[13,5],[12,5],[11,6],[10,7],[9,8]]
function foldedRoof(b:Batch,f:Feature){
  const h=f.height,p=f.p,tin=0x9ca4a5
  const edge=(i:number):P3=>[p[2*i],h,p[2*i+1]]
  const ridge=([i,j]:number[]):P3=>[(p[i*2]+p[j*2])/2,h+1.86,(p[i*2+1]+p[j*2+1])/2]
  let r=ridge(ribs[0])
  b.triangle(edge(0),edge(1),r,cream)
  for(let n=1;n<ribs.length;n++){
    const [i,j]=ribs[n-1],[k,l]=ribs[n],q=ridge(ribs[n])
    const len=Math.hypot(r[0]-q[0],r[2]-q[2])
    b.quad(edge(i),r,q,edge(k),tin,METAL,1,len/8)
    if(j===l)b.triangle(r,edge(j),q,tin,METAL)
    else b.quad(r,edge(j),edge(l),q,tin,METAL,1,len/8)
    r=q
  }
  b.triangle(edge(8),edge(9),r,cream)
}

// Стеклянный тамбур с бетонным козырьком. Отметка площадки своя
// для каждого входа, полы верхних этажей остаются горизонтальными.
function portal(a:Elevation,x:number,w:number){
  const y=grade(a,x)
  a.box(x,y-.15,.42,w,.28,1.04,stone,0xb7af9e)
  a.panel(x,y+.13,.071,w,2.52,steel)
  a.glass(x,y+.31,.09,w-.26,2.21,Math.round(w/.85),1,0x35444a)
  a.panel(x,y+.13,.114,1.88,2.31,steel)
  for(const s of [-1,1]){
    a.glass(x+s*.46,y+.39,.135,.777,1.91)
    a.box(x+s*.12,y+.91,.211,.045,.58,.087,0xc3bb99)
  }
  a.ledge(x,y+2.64,.74,w+.38,.244,1.63,0xd3cbb6)
  a.panel(x,y+2.48,.152,.51,.124,0xffd88a,LIT)
  return y
}

// Лиственничная аллея. У № 14 и 16 дверь и проход уже строят mappedDoors
// и garden. У № 18 используем долю стены из более нового, смещённого плана.
function alley(b:Batch,f:Feature,no:number,plates?:Address[]){
  const light=no===13,h=f.height,face=light?0xded1b4:no===2?0xb15b42:0xb7563c
  const shade=tint(face,.79),trim=light?0xb7b9b6:cream
  const doors=f.entrances??[18,312]
  foldedRoof(b,f)
  eachWall(b,f.p,(a,w,i)=>{
    const side=i/2,seed=(f.seed+i*3)%113
    if(!plates){
      if(w<10)a.panel(0,-.13,0,w,h+.13,trim,GRAIN,2,3)
      else a.panel(0,-.13,0,w,h+.13,shade,WINDOWS,Math.round(w/3.08),4.4,seed,-.4,face)
      return
    }
    const hall=side===15,entry=side===18
    const access=no===2?2.59:no===3?1.77:2
    const x=hall?access:doors[1]*.1-w/2
    const base=1.09,step=(h-base-.28)/4
    a.panel(0,-.13,0,w,base+.13,stone,GRAIN,w/5,.25)
    const rooms=(l:number,r:number)=>{
      const span=r-l
      a.panel((l+r)/2,base,0,span,step*4,shade,span<3.8?BARE:WINDOWS,
        Math.max(1,Math.round(span/3.08)),4,seed+(l>0?17:0),0,face)
    }
    if(hall||entry){
      rooms(-w/2,x-2.26)
      rooms(x+2.26,w/2)
      a.panel(x,base,0,4.52,step*4,trim)
      a.glass(x,5.04,.031,2.87,h-5.8,3,5,0x526266)
      if(hall){
        // Проезды 13145, 13148 и 47854 заканчиваются напротив этой оси.
        const y=portal(a,x,3.8)
        path(a,x,.87,no===2?2:no===3?4.88:15.7,3.64,-.028)
        a.sign(plates,x,y+2.99,.084,4.02,.58,'ОБЩЕЖИТИЕ № '+no,'#284955','#fff7db')
      }else if(light){
        path(a,x,.88,2.66,4.45,-.013)
      }
    }else if(w<10)a.panel(0,base,0,w,step*4,trim,GRAIN,2,3)
    else rooms(-w/2,w/2)
    a.panel(0,h-.28,0,w,.28,trim)
    if(w>16){
      for(let j=1;j<4;j++)a.panel(0,base+j*step-.07,.047,w,.119,trim)
      a.ledge(0,h-.28,.068,w,.18,.31,trim)
    }
    if(side===1||side===9){
      const y=grade(a,0)
      a.panel(0,y+.34,.027,w-.4,.17,trim)
      // На низкой стороне склона виден цоколь с вентиляционными окнами.
      if(y<-.63)for(const u of [-.26,0,.26])a.panel(w*u,.24,.048,1.12,.47,0x4a4844)
    }
  })
  if(plates&&!f.entrances)mappedDoors(b,{...f,entrances:doors},plates)
}

// Короткие выходы от крыльца к дорожкам 7496, 11283 и 623079521.
function hostelCourt(a:Elevation,seed:number){
  if(seed===23301){
    path(a,11.07,.84,7.23,2.38,-.022)
  }else if(seed===23290){
    path(a,-15.76,.84,3.37,3.54,-.018)
  }else{
    path(a,12.18,.84,10.43,2.28,-.022)
    path(a,-5.66,.84,9.52,2.28,-.022)
    path(a.at(0,3.21,Math.PI/2),0,-5.66,27.86,2.04,-.037)
  }
}

// Две жилые пластины 1975 и 1977 годов и низкий корпус 1978 года.
// Расцветка по сохранившейся паре, количество этажей по адресной базе.
function hostel(b:Batch,f:Feature,plates?:Address[]){
  const low=f.seed===23301,main=f.seed===23291
  const wall=low?0xcecfca:0xf0dda9,shade=tint(wall,.78),trim=low?0x83898a:0x845341
  const h=f.height,base=low?3.68:3.88,cap=low?.32:.74,span=h-base-cap,n=low?1:14
  b.plane(f.p,h,0x747676,FELT,9)
  b.walls(f.p,h-cap,cap,trim)
  eachWall(b,f.p,(a,w,i)=>{
    const side=i/2,end=w<20,key=(f.seed+i*5)%109
    const lobby=side===(low?0:2)
    a.panel(0,-.13,0,w,base+.13,stone,GRAIN,w/4,.7,0,0,0xb5ab9d)
    if(low){
      a.panel(0,base,0,w,span,shade,WINDOWS,end?4:18,n,key,0,wall)
    }else if(end){
      a.panel(0,base,0,w,span,shade,BARE,5,n,key,0,wall)
      a.panel(w*.21,base,.04,3.68,span,trim,WINDOWS,1,n,key+7)
      if(plates)a.panel(-w*.36,base,.025,.62,span,trim)
    }else{
      const flank=(w-4.9)/2
      for(const s of [-1,1]){
        const x=s*(w-flank)/2
        a.panel(x,base,0,flank,span,shade,WINDOWS,6,n,key+s,0,wall)
        if(plates)a.box(s*(w/2-.36),base,.06,.47,span,.31,trim)
      }
      a.panel(0,base,0,4.9,span,trim,BARE,2,n,key,0)
      a.glass(0,base,.043,3.37,span,3,n,0x4c575c)
      if(lobby)a.box(0,h,-8.32,7.45,2.28,5.48,0xbcb8a8,0x737573)
      if(plates){
        a.ledge(0,h-cap,.09,w+.28,.19,.53,cream)
        for(let j=1;j<n;j++)a.panel(0,base+span*j/n-.12,.063,3.45,.24,trim)
      }
    }
    if(!plates)return
    const count=Math.floor(w/4.15)
    // Разные отметки земли у торцов. Верх всех окон в уровне перекрытия.
    for(let j=0;j<count;j++){
      const x=w*((j+.5)/count-.5),y=grade(a,x)+.97
      a.glass(x,y,.035,w/count-.89,base-.59-y,3,1,0x4b585b)
    }
    a.ledge(0,base-.2,.09,w+.12,.2,.39,trim)
    if(!lobby)return
    hostelCourt(a,f.seed)
    // У 47 два входа по срезам 2016 и 2026. Старый контур без уступа.
    const doors=low?[11.07]:main?[12.18,-5.66]:[-15.76]
    for(const x of doors){
      a.panel(x,-.13,.052,5.66,base-.07,0xb8b3a8)
      const y=portal(a,x,4.86)
      if(x===doors[0]){
        a.panel(x,y+2.58,1.565,5.24,.49,0x514333)
        a.sign(plates,x,y+2.601,1.59,4.64,.444,'ОБЩЕЖИТИЕ','#4d3e31','#fff6cd')
        a.panel(x+3.99,y+2.61,.062,2.72,.52,cream)
        a.tag(plates,x+3.99,y+2.67,.092,'Дмитровское шоссе|'+f.house!.no,2.59,.396)
      }
    }
  })
}

export function campus(b:Batch,f:Feature,plates?:Address[]){
  const h=f.house
  if(!h||h.flags&CURRENT||f.estimatedDoors)return false
  const at=(x:number,z:number,no:string)=>h.no===no&&Math.abs(f.x-x)<.2&&Math.abs(f.z-z)<.2
  if(h.street==='Лиственничная аллея'&&f.p.length===40&&h.levels===4){
    if(f.seed===21594&&at(-3103.1,-9603.75,'18')&&!f.entrances)alley(b,f,13,plates)
    else if(f.entrances?.length!==2||f.entrances[0]!==18)return false
    else if(f.seed===21663&&at(-3221.25,-9561.05,'16'))alley(b,f,3,plates)
    else if(f.seed===21664&&at(-3340.5,-9518.1,'14'))alley(b,f,2,plates)
    else return false
    return true
  }
  if(h.street==='Дмитровское шоссе'&&f.p.length===8&&!f.entrances&&(
    f.seed===23290&&h.levels===15&&at(-3110.1,-9506.85,'47 к2')||
    f.seed===23291&&h.levels===15&&at(-3037.75,-9485.9,'47')||
    f.seed===23301&&h.levels===2&&at(-3067.05,-9521.75,'47 с3'))){
    hostel(b,f,plates)
    return true
  }
  return false
}
