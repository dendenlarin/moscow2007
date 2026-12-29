import {area} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,GRAIN,METAL,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'

const stucco=0xfffcf4,stone=0xeee9dd,iron=0x514d48,red=0xad4940
type Face={a:Elevation,w:number}

// Ступенчатые плечи и закруглённый верх с двумя лицевыми стенками.
function gable(a:Elevation,x:number,h:number,main:boolean,near:boolean){
  const w=main?5.8:4.7,r=main?1.64:1.16,y=h+(main?.95:.76)
  const n=near?10:6,d=.21,back=-.86
  a.box(x,h-.04,(d+back)/2,w,.56,d-back,stucco)
  a.box(x,h+.52,(d+back)/2,2*r+.36,y-h-.52,d-back,stucco)
  const point=(i:number,z:number)=>a.pt(x+r*Math.cos(i*Math.PI/n),y+r*Math.sin(i*Math.PI/n),z)
  for(let i=0;i<n;i++){
    const p=point(i,d),q=point(i+1,d),u=point(i,back),v=point(i+1,back)
    a.b.triangle(a.pt(x,y,d),p,q,stucco)
    a.b.triangle(a.pt(x,y,back),v,u,stone)
    a.b.quad(p,u,v,q,0x948a7b)
  }
  const eye=main?.48:.41
  a.disk(x,y+.05,d+.046,eye,0x3c3937,eye,near?12:8)
  if(!near)return
  a.arc(x,y,d+.02,r-.13,.13,stone,r-.13,0,Math.PI,n)
  a.arc(x,y+.05,d+.065,eye,.115,0xe1d8c6,eye,0,2*Math.PI,12)
  a.panel(x-.08,y-eye+.08,d+.067,.052,2*eye-.06,0x756e65)
  a.box(x,h+.47,-.32,w+.12,.075,1.22,0xab9f90)
}

function roof(faces:Face[],h:number,near:boolean){
  const [{a,w},side]=faces,b=a.b
  // От наружного угла вдоль обоих крыльев. Во дворе ендова доходит
  // до самого угла уступа, не перекрывая выемку между стенами.
  const ridge=(u:number,v:number)=>a.pt(w/2-u,h+1.86,-v)
  const start=ridge(w-3.4,6.4),bend=ridge(6.7,6.4),end=ridge(6.7,side.w-3.5)
  const fold=ridge(6.7,19)
  const [left,corner,right,tip,back,inside,recess,yard]=faces.map(({a,w})=>a.pt(-w/2,h,0))
  b.quad(left,corner,bend,start,red,METAL,5,1)
  b.quad(corner,right,end,fold,red,METAL,3.5,1)
  b.triangle(corner,fold,bend,red,METAL,1.5,1)
  b.triangle(right,tip,end,red,METAL,1.4,1)
  b.quad(tip,back,fold,end,red,METAL,2,1)
  b.triangle(back,inside,fold,red,METAL,.6,1)
  b.triangle(inside,bend,fold,red,METAL,1.3,1)
  b.triangle(inside,recess,bend,red,METAL,.6,1)
  b.quad(recess,yard,start,bend,red,METAL,4,1)
  b.triangle(yard,left,start,red,METAL,1.4,1)
  for(const s of [-1,0,1])gable(a,s*w*4/15,h,s===0,near)
  if(!near)return
  for(const face of [faces[0],side]){
    const chimneys=face===side?[-2.8,4.7,6.4]:[-19.6,-17.9,-6.8,-3.3,6.2,12.7]
    for(const x of chimneys){
      face.a.box(x,h+1,-5.7,1.02,1.57,.81,0xc59b79)
      face.a.box(x,h+2.56,-5.7,1.18,.15,.97,0xaa876d,iron)
    }
  }
}

function grade(a:Elevation,x:number,d:number){
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)-a.b.level!
}

function drain(a:Elevation,x:number,h:number){
  const y=grade(a,x,.17)+.18
  a.panel(x+.09,y,.017,.32,h-y-.72,0xbfb5a4,GRAIN,.14,3,0,0,0xece6da)
  a.box(x,y,.115,.118,h-y-.29,.134,0x887f72)
  a.beam(x,h-.41,.115,x,h-.18,.33,.138,0x756e66)
}

function doorway(a:Elevation,x:number,court:boolean,blue:boolean){
  // Горизонтальная площадка выше верхнего края уклона у данного входа.
  const y=Math.max(grade(a,x-1,.85),grade(a,x+1,.85),grade(a,x,.1))+.21
  const top=Math.max(y+2.29,court?2.67:2.91)
  a.box(x,y-.68,.41,2.14,.68,1.04,0x797674,0xb6b0a7)
  a.panel(x,y,.119,1.82,top-y,iron)
  if(court){
    a.panel(x,y+.03,.143,1.51,top-y-.16,blue?0x593638:0x403e39)
    a.panel(x+.24,y+.19,.162,.042,top-y-.38,0x251f1c)
    a.panel(x-.18,y+1.59,.17,.46,.17,0xd4cabe)
  }else{
    a.glass(x,y+.06,.143,1.65,top-y-.16,2)
    a.panel(x-.42,y+1.48,.168,.42,.29,0xe9e1c4)
  }
  a.box(x+.1,y+.91,.201,.06,.42,.09,0xbcb19a)
  a.ledge(x,top,.59,2.4,.15,1.39,blue?0x3e668f:0x887f72)
  if(blue){
    a.panel(x-1.42,y+1.2,.09,.81,1.09,0xa33632)
    a.panel(x+1.48,y+.89,.09,.92,1.45,0xe1b551)
    a.panel(x+1.48,y+2,.11,.84,.17,0xaa3227)
  }
}

function arch(a:Elevation,x:number,court:boolean,id:number){
  const base=grade(a,x,.23)+(court?2.02:.58),r=court?.63:.94
  const top=Math.max(base+1.06,court?3.26:2.64)
  const p=(u:number,v:number)=>a.pt(x+r*u,top+v,.079)
  a.b.quad(p(-1,0),p(1,0),p(.81,.33),p(-.81,.33),0x383c3c)
  a.b.quad(p(-.81,.33),p(.81,.33),p(.39,.52),p(-.39,.52),0x424648)
  a.b.triangle(p(-.39,.52),p(.39,.52),p(0,.57),0x424648)
  a.panel(x,base-.09,.086,2*r+.06,top-base+.12,iron)
  if(court)a.glass(x,base,.108,2*r-.11,top-base-.07)
  else a.display(x,base,.108,2*r-.11,top-base-.07,id%16)
  a.panel(x,top,.113,.052,.54,0xafa99c)
  a.panel(x,base-.1,.122,2*r+.19,.094,stone)
}

function upstairs(a:Elevation,x:number,y:number,pair:boolean,balcony:boolean,tall:number){
  for(const s of pair?[-1,1]:[0]){
    const u=x+s*.65,w=pair?.84:1.19
    const low=balcony||tall===s&&s!==0
    const base=y+(low?.09:.79),h=low?2.51:1.81
    a.panel(u,base-.055,.039,w+.16,h+.15,0x766e61)
    a.glass(u,base,.063,w,h)
    if(!pair)a.panel(u,base+h*.72,.081,w,.052,0xbab4a5)
    a.panel(u,base-.071,.091,w+.24,.095,stone)
    if(low&&!balcony)a.panel(u,base+.66,.096,w,.052,iron)
  }
  if(!balcony)return
  a.ledge(x,y-.06,.42,2.93,.16,1.04,0xa49b90)
  a.rail(x,y+.1,.9,2.73,.86,iron,.35)
  for(const s of [-1,1])a.at(x+s*1.36,.45,s*Math.PI/2).panel(0,y+.94,0,.9,.067,iron)
}

// Надписи на фото прогулки. Привязка магазинов к отдельным проёмам условна.
function signs(front:Face,side:Face,metro:Face,f:Feature,plates?:Address[]){
  const x=-front.w*.5+6.53
  front.a.panel(x,3.43,.169,8.52,1.06,0xe6e1d5)
  front.a.panel(x,3.43,.19,5.51,1.06,0x233d7f)
  metro.a.panel(0,3.42,.17,metro.w-.94,.77,0x963831)
  if(!plates)return
  // На остальных витринах различимы только цвет и форма фризов.
  front.a.box(-4.3,3.41,.103,6.85,.78,.26,0xd4c6a9)
  front.a.panel(-4.3,4.12,.249,6.85,.075,0x9b4838)
  front.a.box(5.2,3.43,.096,6.19,.79,.24,0xf0efe5)
  front.a.panel(5.2,3.47,.229,6.17,.102,0x314478)
  side.a.box(3.25,3.52,.092,6.37,.64,.235,0x8c4336)
  front.a.sign(plates,x,3.48,.21,5.42,.98,'Очкарик  САЛОН ОПТИКИ','#1e3474','#fbfaf6','26px Arial')
  metro.a.sign(plates,-2.16,3.45,.2,6.19,.71,'ОБУВЬ','#923529','#ffe5a7')
  metro.a.sign(plates,3.03,3.45,.2,3.94,.71,'Р Е М О Н Т','#a23632','#fff4e6')
  // Белая жесть слева на Дмитрия Ульянова описана без точной даты.
  side.a.sign(plates,-side.w/2+2,4.22,.13,3.13,.48,'ПЛОЩАДЬ ХО ШИ МИНА','#f0eee3','#252827')
  if(f.house?.street)front.a.tag(plates,front.w/2-2,4.24,.13,f.house.street+'|'+f.house.no,3.05,.48)
}

/** Профсоюзная, 2/22. Восемь стен контура 35560090, начиная с Профсоюзной. */
export function cornerHouse(b:Batch,f:Feature,plates?:Address[]){
  const faces:Face[]=[],h=f.height,near=!!plates
  eachWall(b,f.p,(a,w)=>faces.push({a,w}))
  if(area(f.p)>0)faces.reverse()
  faces.push(...faces.splice(0,faces.findIndex(({w})=>w>45)))
  const [front,side,,rear,,,yard,metro]=faces
  b.walls(f.p,-.075,h+.075,tint(stucco,.68),GRAIN,5,3,stucco)
  roof(faces,h,near)
  for(const face of faces){
    const {a,w}=face,court=face===yard||face===rear,street=face===front||face===side||face===metro
    const l=-w/2,r=w/2,lo=grade(a,l,0),hi=grade(a,r,0)
    b.quad(a.pt(l,lo-.28,.026),a.pt(r,hi-.28,.026),a.pt(r,hi+.74,.026),a.pt(l,lo+.74,.026),0x928e87)
    a.panel(0,h-.84,.032,w,.84,stone)
    if(near){
      a.ledge(0,h-.28,.09,w+.49,.28,.53,stone)
      a.box(0,h-.72,.05,w+.26,.12,.27,0xd5ccbc)
      a.panel(0,h-.36,.09,w,.079,0xaa9e8f)
      if(w>12)drain(a,l+.34,h)
      if(face===front)for(const k of [-1.5,2.5])drain(a,k*w/15,h)
    }
    if(w<3)continue
    const count=face===front?13:face===side?9:Math.round(w/3.2)
    const step=face===front?w/15:face===side?w/10:w/count
    if(!near){
      a.panel(0,4.21,.04,count*step,h-4.9,stone,WINDOWS,count,3,count,1)
      a.panel(0,.1,.04,w,3.67,stone,WINDOWS,count,1,count,0)
      continue
    }
    for(let i=0;i<count;i++){
      const k=i-(count-1)/2,x=k*step
      const landing=court&&i%4===2
      const pair=court?i%2===1&&i<count-1:face===metro?i%2===1:
        street&&k%2===0&&Math.abs(k)<(count-1)/2
      const tall=face===front&&Math.abs(k)<=2?(k>0?1:-1):0
      for(let j=0;j<3;j++){
        const y=4.23+(h-4.9)/3*j-(landing?1.63:0)
        upstairs(a,x,y,pair,court&&pair&&j>0,tall)
      }
      if(court&&!landing){
        a.panel(x,4.03,.071,step,.056,iron)
        if(pair)a.panel(x,grade(a,x,.08)+.19,.054,.89,.41,0x655e54)
      }
      if(landing||street&&i%4===1)doorway(a,x,court,face===rear||face===yard&&i===2)
      else if(court&&i>0||street)arch(a,x,court,i+count)
      else a.glass(x,grade(a,x,.2)+1.16,.06,1.21,1.81)
    }
  }
  signs(front,side,metro,f,plates)
}
