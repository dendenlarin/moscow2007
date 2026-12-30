import {gridKey} from '../math.ts'
import {CELL} from '../world/roads.ts'
import {HOUSE,type Feature} from '../world/tiles.ts'
import {ground} from '../world/relief.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,GRAIN,METAL,WINDOWS,tint,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Улица Косыгина, 6. Южный торец и юго-восточный угол сняты в январе 2009 года.
// Отметки оценены по снимку: точка съёмки примерно в 19 м от угла.
const yellow=0xd9c78c,white=0xdedcd2,frame=0xcfd0c8,worn=0x9c8a72,iron=0xa9adab
const belts=[3.9,8.95],floors=[[1.9,1.5],[5.5,1.6],[9.55,1.5]]
const beam=8.05,deck=8.95,rail=9.65

export const isKosygina=(f:Feature)=>f.kind===HOUSE&&f.seed===60691&&f.p.length===8&&
  f.house?.street==='улица Косыгина'&&f.house.no==='6'&&Math.hypot(f.x+3389.7,f.z-4685.3)<.3

// Полуротонда стоит по оси торца: x вдоль стены, d от неё.
// Четыре колонны найдены по снимку, контур карты их не включает.
export const columns=[[-2.42,1],[-1.25,3.45],[1.25,3.45],[2.42,1]] as const
const outline=(r:number,n:number)=>[[r,0],...Array.from({length:n+1},(_,i)=>{
  const t=Math.PI*i/n
  return [Math.cos(t)*r,1.4+Math.sin(t)*r]
}),[-r,0]]

function portico(a:Elevation,near:boolean){
  const n=near?12:6,b=a.b
  // Стенка по дуге, лицом наружу.
  const band=(r:number,y:number,t:number,c:number)=>{
    const p=outline(r,n)
    for(let i=1;i<p.length;i++){
      const [x,d]=p[i],[u,v]=p[i-1]
      b.quad(a.pt(x,y,d),a.pt(u,y,v),a.pt(u,t,v),a.pt(x,t,d),c)
    }
  }
  const lid=(r:number,y:number,c:number,down=false)=>{
    const p=outline(r,n),o=a.pt(0,y,0)
    for(let i=1;i<p.length;i++){
      const s=a.pt(p[i-1][0],y,p[i-1][1]),t=a.pt(p[i][0],y,p[i][1])
      if(down)b.triangle(o,s,t,c)
      else b.triangle(o,t,s,c)
    }
  }
  lid(2.85,beam,worn,true)
  band(2.85,beam,deck-.25,white)
  if(near)lid(3.1,deck-.25,0xb9b4a6,true)
  band(3.1,deck-.25,deck,white)
  lid(3.1,deck,0xb9b7ae)
  for(const [x,d] of columns){
    const [u,,v]=a.pt(x,0,d),y=Math.min(0,ground(u,v)-b.level!)-.1
    if(near)a.column(x,y,d,.36,beam-y,white,10)
    else a.box(x,y,d,.62,beam-y,.62,white)
  }
  if(!near)return band(2.9,deck,rail,0xc4c0b2)
  // Балюстрада: два пояса и балясины между ними.
  const p=outline(2.9,n)
  band(2.9,deck,deck+.1,white)
  for(let i=1;i<p.length;i++){
    const [u,v]=p[i-1],[x,d]=p[i],l=Math.hypot(x-u,d-v),k=Math.round(l/.26)
    b.beam(a.pt(u,rail-.06,v),a.pt(x,rail-.06,d),.14,white)
    for(let j=0;j<k;j++){
      const q=(s:number,y:number)=>a.pt(x+(u-x)*(j+.5+s)/k,y,d+(v-d)*(j+.5+s)/k)
      b.quad(q(-.27,deck+.1),q(.27,deck+.1),q(.27,rail-.1),q(-.27,rail-.1),0xc9c3b2)
    }
  }
}

function light(a:Elevation,x:number,y:number,w:number,h:number){
  a.panel(x,y-.08,.02,w+.16,h+.16,frame)
  for(const s of [-1,1])a.glass(x+s*w/4,y,.04,w/2-.07,h,1,1)
}

function chimney(b:Batch,p:P3,turn:number){
  b.box(p[0],p[1]-1.6,p[2],.9,3,.9,0xb9b1a0,-turn,0x55514c)
}

export function kosyginaHouse(b:Batch,f:Feature,plates?:Address[]){
  if(!isKosygina(f))return false
  const near=!!plates,h=f.height
  eachWall(b,f.p,(a,w)=>{
    const end=w<20,south=end&&a.z>f.z,east=!end&&a.x>f.x
    // Оси окон: пять на торце, двенадцать на длинной стене.
    const axes=end?[-4.25,-1.7,0,1.7,4.25]:Array.from({length:12},(_,i)=>-w/2+6.9+(w-13.8)*i/11)
    a.panel(0,-.08,0,w,h+.08,yellow,GRAIN,w/5,h/5)
    if(near)a.ledge(0,h-.75,.2,w+.8,.4,.8,white)
    a.ledge(0,h-.35,.35,w+1.4,.4,1.1,white)
    if(south)portico(a,near)
    if(!near){
      for(const [y,t] of floors)a.panel(0,y,.03,w-(end?3:10),t,0xb3a98a,WINDOWS,axes.length,.25)
      a.panel(0,belts[1],.04,w,.2,white)
      return
    }
    a.panel(0,belts[0],.03,w,.1,tint(yellow,.62))
    a.panel(0,belts[1]-.05,.04,w,.22,white)
    floors.forEach(([y,t],k)=>axes.forEach((x,i)=>{
      // На торце средняя ось первого этажа занята дверью, у восточной стены это третья ось.
      if(!k&&(south&&i===2||east&&i===2))return
      light(a,x,y,end&&(i===1||i===3)?.85:1.1,t)
    }))
    if(south){
      for(const s of [-1,1])a.panel(s*2.78,-.6,.09,.62,beam+.6,white)
      // Полукруглый верх среднего окна и дверь под козырьком.
      a.disk(0,7.1,.03,.62,frame,.42,12)
      a.disk(0,7.1,.045,.5,0x35312f,.32,12)
      a.panel(0,-.3,.03,1.3,3.1,0x3c3732)
      a.ledge(0,2.95,.4,1.7,.1,.8,iron)
      a.box(w/2-1.35,-.4,.1,.14,h-.4,.14,iron)
      a.tag(plates!,w/2-2.75,3.62,.13,'улица Косыгина|6',1.85,.42)
    }
    if(east){
      a.box(-w/2+9,-.4,.1,.14,h-.4,.14,iron)
      canopy(a,axes[2])
    }
  })
  // Трубы на снимке поднимаются выше карниза на четыре метра, а торец без
  // фронтона: крыша вальмовая. Её цвет скрыт снегом и взят нейтральным.
  eachWall(b,f.p,(a,w)=>{
    if(w>20||a.z<f.z)return
    const l=61.1,x=w/2+.9,y=h+.05,top=h+2.7,c=0x7c7f7d,r=w/2
    const n=a.pt(0,top,r-l),s=a.pt(0,top,-r)
    const ne=a.pt(x,y,-l-.9),nw=a.pt(-x,y,-l-.9),se=a.pt(x,y,.9),sw=a.pt(-x,y,.9)
    b.triangle(sw,se,s,c,METAL,4,2)
    b.triangle(ne,nw,n,c,METAL,4,2)
    b.quad(se,ne,n,s,c,METAL,16,2)
    b.quad(nw,sw,s,n,c,METAL,16,2)
    for(const d of [14.7,23])chimney(b,a.pt(w/2-4,h+2.4,-d),a.turn)
  })
  return true
}

/** Двускатный козырёк бокового входа с деревянным фронтоном и подкосами. */
function canopy(a:Elevation,x:number){
  const w=2.05,d=1.7,y=4.25,top=4.95,b=a.b,snow=0x8b8f8e,wood=0x6b4630
  for(const s of [-1,1]){
    const e=[a.pt(x+s*w,y,0),a.pt(x+s*w,y,d),a.pt(x,top,d),a.pt(x,top,0)] as const
    if(s>0){b.quad(e[1],e[0],e[3],e[2],snow);b.quad(e[0],e[1],e[2],e[3],tint(wood,.6))}
    else{b.quad(e[0],e[1],e[2],e[3],snow);b.quad(e[1],e[0],e[3],e[2],tint(wood,.6))}
    a.beam(x+s*(w-.35),2.1,.05,x+s*(w-.35),y,d-.15,.09,0x2f2d2b)
  }
  b.triangle(a.pt(x-w,y,d+.01),a.pt(x+w,y,d+.01),a.pt(x,top,d+.01),wood)
  a.panel(x,-.3,.03,1.5,3.6,frame)
  a.panel(x,-.3,.05,1.2,2.5,0x3c3732)
  a.glass(x,2.35,.05,1.2,.8,2,1)
}

// Ось торца и направления вдоль него и наружу.
const middle=[-3380.7,4714.5],along=[.9574,-.2887],out=[.2887,.9574]
const at=(x:number,d:number)=>({x:middle[0]+along[0]*x+out[0]*d,z:middle[1]+along[1]*x+out[1]*d})
const home=gridKey(Math.floor(middle[0]/CELL),Math.floor((middle[1]+2)/CELL))

/** Столкновения есть только у колонн, между ними можно пройти к двери.
 * Деревья в самой полуротонде не растут. */
export function kosyginaYard(key:number,decor:Decor){
  decor.plants=decor.plants.filter(p=>{
    const x=p.x-middle[0],z=p.z-middle[1]
    const s=x*along[0]+z*along[1],d=x*out[0]+z*out[1]
    return !(Math.abs(s)<4.2&&d>-1&&d<6)
  })
  if(key===home)for(const [x,d] of columns)
    decor.obstacles.push({...at(x,d),w:.8,d:.8,heading:Math.atan2(along[1],along[0])})
}
