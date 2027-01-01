import {isSteklov} from '../world/gubkina-8.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GRAIN,METAL,VACANT,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

const cream=0xd9c3ac,rose=0x9e7470,joint=0x64484a,frame=0x43352f,sill=0xd2cec5
const steel=0x35332f,glass=0x7f9094,dim=0x59656a,mirror=0xa9beba,stone=0xc9b68c
/** Верх двух нижних этажей, ряды окон над ним и шаг осей фасада, м. */
const base=7,rows=7,storey=3.25,first=7.9,size=1.6,bay=5.99,axis=5.15,bays=14

// Отступ t отсчитан вдоль снятой стены от угла у улицы Губкина.
// Слева от зрителя конец с техническими дверями, справа угол у улицы.
const centre=(k:number)=>axis+bay*k

function square(a:Elevation,x:number,y:number,near:boolean){
  if(!near)return
  a.panel(x,y,.02,size,size,frame)
  a.glass(x-.05,y+.04,.035,size-.2,size-.17,1,1,glass,VACANT)
  a.panel(x,y-.07,.05,size+.06,.07,sill)
}
/** Высокий проём на два этажа с тёмными поперечинами. */
function tall(a:Elevation,x:number,near:boolean,w=1.5){
  a.panel(x,.3,.02,w,6.1,near?frame:0x454a4b)
  if(!near)return
  for(const [y,h] of [[.36,1.25],[1.7,1.5],[3.3,1.5],[4.9,1.42]])
    a.glass(x-.04,y,.035,w-.17,h,1,1,dim,VACANT)
}

/** Гранёный стеклянный эркер: треугольник в плане и скошенный низ. */
function crystal(a:Elevation,x0:number,x1:number,e:number,top:number,mid:number,tip:number,near:boolean){
  const m=(x0+x1)/2,b=a.b
  const p=a.pt(x0,mid,.01),q=a.pt(m,mid,e),r=a.pt(x1,mid,.01),t=a.pt(m,tip,.01)
  const P=a.pt(x0,top,.01),Q=a.pt(m,top,e),R=a.pt(x1,top,.01)
  b.quad(p,q,Q,P,mirror,near?VACANT:METAL,2,4)
  b.quad(q,r,R,Q,tint(mirror,.86),near?VACANT:METAL,2,4)
  b.triangle(P,Q,R,tint(mirror,.8))
  b.triangle(t,q,p,0x3f4543)
  b.triangle(t,r,q,0x333836)
  if(!near)return
  for(const [u,v] of [[p,P],[q,Q],[r,R],[P,Q],[Q,R],[p,q],[q,r],[p,t],[q,t],[r,t]])b.beam(u,v,.1,steel)
}

function upper(a:Elevation,w:number,h:number,near:boolean,at:(k:number)=>number,count:number,open:(k:number,s:number,j:number)=>boolean){
  a.panel(0,base,0,w,h-base,cream,GRAIN,w/3,(h-base)/3)
  if(near)a.box(0,base-.05,.04,w,.1,.1,sill)
  a.box(0,h,-.1,w,.12,.34,0x7a4a40)
  for(let k=0;k<count;k++)for(const s of [-1,1]){
    if(near)for(let j=0;j<rows;j++){
      if(open(k,s,j))square(a,at(k)+s*1.35,first+j*storey,near)
    }else{
      // Дальний вид: один столбец окон вместо семи отдельных.
      let n=rows
      while(n&&!open(k,s,n-1))n--
      if(n)a.panel(at(k)+s*1.35,first-.8,.03,size+.5,n*storey,tint(cream,.82),WINDOWS,1,n)
    }
  }
}

/** Снятая стена, юго-восточная. */
function front(a:Elevation,w:number,h:number,near:boolean,plates?:Address[]){
  const b=a.b,x=(t:number)=>w/2-t
  const foot=(t:number,d:number)=>{const [u,,v]=a.pt(x(t),0,d);return ground(u,v)-b.level!}
  a.panel(0,-.6,0,w,base+.6,rose,GRAIN,w/3,2.5)
  // Одно окно из пары отсутствует у угла и в восьмой оси. Два верхних ряда
  // в четвёртой и пятой осях закрыты эркером.
  upper(a,w,h,near,k=>x(centre(k)),bays,(k,s,j)=>!(s>0&&(k===0||k===7))&&!((k===3||k===4)&&j>4))
  for(let k=0;k<bays;k++){
    const c=x(centre(k))
    if(near)a.panel(c-bay/2,-.3,.015,.06,base+.2,joint)
    if(k===7){
      // Кремовая стена с малым окном и белой решёткой.
      a.panel(c+.45,.1,.012,3.4,6.3,cream)
      a.panel(c-1.35,4.75,.02,1.3,1.65,frame)
      if(near){
        a.glass(c-1.39,4.8,.035,1.13,1.5,1,1,dim,VACANT)
        a.panel(c,.6,.03,2.4,1.7,0xe2e0da)
        for(let i=0;i<7;i++)a.panel(c,.72+i*.22,.04,2.3,.07,0x9b9a95)
      }
      continue
    }
    if(k>11){
      // Технические двери у дальнего конца, над ними окна второго этажа.
      for(const s of [-1,1]){
        const u=c+s*1.35
        square(a,u,4.8,near)
        if(k===12&&s>0){
          a.panel(u,.2,.012,1.6,4.5,cream)
          a.panel(u,.2,.02,1.5,2.6,frame)
          if(near)a.glass(u,.3,.035,1.3,2.4,1,2,dim,VACANT)
        }else if(near&&!(k===13&&s<0)){
          const y=Math.max(0,foot(centre(k)-s*1.35,.5))
          a.panel(u,y,.03,1.3,2.55,0x4c4033)
          a.panel(u,y+2.1,.04,.8,.25,0x3a3128)
        }
      }
      continue
    }
    a.panel(c,.1,.012,1.3,6.3,cream)
    for(const s of [-1,1])tall(a,c+s*1.35,near)
  }
  // Два гранёных эркера: большой под карнизом и двухъярусный у угла.
  for(const [t0,t1,e,top,mid,tip] of [
    [31.3,27.7,.9,31,25.6,24.6],[27.7,24.1,1.6,31,25.2,23],[24.1,20,2.6,31,26,23.6],
    [24.2,21.4,1.4,25.6,24.2,22.6],
    [4.8,1.5,1.4,20,15,14],[4.4,1.6,1.4,14,11.6,10.3]
  ])crystal(a,x(t0),x(t1),e,top,mid,tip,near)
  // Надстройка на крыше видна у края кадра, её глубина условна.
  a.box(x(49.5),h,-3,3,1.4,3,cream,0x77736c)
  canopy(a,x(centre(10)),foot(centre(10),1.5),near)
  if(!near)return
  const door=centre(10)+1.35,y=foot(door,.6)
  a.panel(x(door),y,.05,1.6,2.75,frame)
  for(const s of [-1,1])a.glass(x(door)+s*.38,y+.08,.065,.68,2.55,1,1,dim,VACANT)
  a.box(x(door),y+1.05,.12,.5,.05,.06,0x211f1d)
  // Две тёмные доски без текста: на снимке надписи не читаются.
  for(const d of [1.1,1.8])a.panel(x(door+1.35),y+d,.04,.8,.62,0x2b2222)
  a.disk(x(door+1.35),y+2.85,.05,.22,0xe6e5df,.22,12)
  for(let k=1;k<bays;k++)if(k!==7)a.box(x(centre(k)+bay/2-.3),4.1,.25,.34,.2,.3,0x8f8b82)
  a.tag(plates!,x(door+1.35),y+3.4,.06,'улица Губкина|8',1.4,.3)
  garden(a,x,foot)
}

/** Навес: плоская ферма на стене и стеклянный шатёр. */
function canopy(a:Elevation,x:number,y:number,near:boolean){
  const w=4.8,e=2.8,h=y+4
  a.ledge(x,h,e/2,w,.14,e,steel)
  const b=a.b,l=x-1.5,r=x+1.5,top=h+1.1
  const A=a.pt(l,h+.14,2.2),B=a.pt(r,h+.14,2.2),C=a.pt(r,h+.14,.05),D=a.pt(l,h+.14,.05)
  const m=a.pt(x-.4,top,.9),n=a.pt(x+.4,top,.9)
  b.quad(A,B,n,m,mirror,VACANT,3,1)
  b.triangle(B,C,n,tint(mirror,.85));b.triangle(D,A,m,tint(mirror,.85))
  if(!near)return
  for(const [u,v] of [[A,m],[B,n],[C,n],[D,m],[m,n],[A,B]])b.beam(u,v,.08,steel)
  // Нижний пояс уже верхнего, между ними раскосы.
  const low=h-.5
  a.beam(x-1.7,low,2,x+1.7,low,2,.07,steel)
  for(const s of [-1,1])a.beam(x+s*1.7,low,0,x+s*1.7,low,2,.07,steel)
  for(let i=0;i<=6;i++){
    const u=(i/6-.5)
    a.beam(x+u*3.4,low,2,x+(u-.06)*w,h,e-.05,.05,steel)
    a.beam(x+u*3.4,low,2,x+(u+.06)*w,h,e-.05,.05,steel)
  }
  for(const s of [-1,1])for(const d of [.2,.9,1.6])a.beam(x+s*1.7,low,d,x+s*w/2,h,d+.4,.05,steel)
}

/** Низкие цветники с хвойными, две скамьи и урны по снимку. */
function garden(a:Elevation,x:(t:number)=>number,foot:(t:number,d:number)=>number){
  // Участки между цветниками оставлены открытыми, вход свободен.
  for(const [from,to] of [[64.6,59.4],[56,4]]){
    const n=Math.ceil((from-to)/5.2),step=(from-to)/n
    for(let i=0;i<n;i++){
      const t=from-step*(i+.5),y=foot(t,3.2)
      a.box(x(t),y-.45,2.9,step,.85,2.4,stone,0x5d5140)
      for(const s of [-.28,.22])cone(a,x(t+s*step),y+.38,2.9,.45,1.5+((i*7+(s>0?3:0))%4)*.22)
    }
  }
  for(const t of [60.8,54]){
    const y=foot(t,4.8)
    a.box(x(t),y+.42,4.75,1.9,.05,.45,0x2f3632)
    a.box(x(t),y+.5,4.5,1.9,.42,.05,0x2f3632)
    for(const s of [-.8,.8])a.box(x(t)+s,y-.1,4.72,.06,.55,.4,0x2f3632)
    a.box(x(t+1.9),y-.05,4.7,.36,.85,.36,0x24382e)
  }
}
function cone(a:Elevation,x:number,y:number,d:number,r:number,h:number){
  const p=(i:number)=>{const n=i*Math.PI/3;return a.pt(x+Math.cos(n)*r,y,d+Math.sin(n)*r)}
  for(let i=0;i<6;i++)a.b.triangle(p(i+1),p(i),a.pt(x,y+h,d),tint(0x3f5a3a,.85+.06*(i%3)))
}

/** Невидимые на снимке стены: те же материалы и ровная сетка окон, условно. */
function plain(a:Elevation,w:number,h:number,near:boolean){
  const count=Math.max(1,Math.floor((w-2)/bay)),at=(k:number)=>(k-(count-1)/2)*bay
  a.panel(0,-.6,0,w,base+.6,rose,GRAIN,w/3,2.5)
  upper(a,w,h,near,at,count,()=>true)
  for(let k=0;k<count;k++)for(const s of [-1,1]){
    if(near)for(const y of [1.5,4.8])square(a,at(k)+s*1.35,y,true)
    else a.panel(at(k)+s*1.35,.7,.03,size+.5,6,tint(rose,.82),WINDOWS,1,2)
  }
}

export function steklovInstitute(b:Batch,f:Feature,plates?:Address[]){
  if(!isSteklov(f))return false
  const h=f.height,near=!!plates
  b.plane(f.p,h-.04,0x77746d,FELT)
  eachWall(b,f.p,(a,w)=>{
    if(w>20&&Math.sin(a.turn)>0&&Math.cos(a.turn)>0)front(a,w,h,near,plates)
    else plain(a,w,h,near)
  })
  if(plates)mappedDoors(b,f,plates)
  return true
}
