import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,MASONRY,OFFICE} from './batch.ts'
import type {Address} from './plates.ts'

const clay=0x9e5140,edge=0x61362c,stone=0xb3a99b,gold=0xd4ae65,bronze=0x604e40

// Складки знамени расходятся от центральной звезды. Обобщённый рельеф
// вместо фотографии. В дальнем плане остаётся только силуэт на консоли.
function relief(a:Elevation,x:number,y:number,near:boolean){
  for(const s of [-1,1]){
    const face=(u:number,v:number,p:number)=>a.pt(x+s*u,y+v,1.37+p)
    const folds=near?5:2,steps=near?10:4
    const at=(i:number,j:number)=>{
      const u=i/steps,v=j/folds
      return face(.19+u*(3.25+.68*v),(.6+v*1.52)*u+1.89*v-1.42+.17*Math.sin(13*u+v),
        .21*(j%2)+.087*Math.sin(11*u))
    }
    for(let i=0;i<steps;i++)for(let j=0;j<folds;j++){
      const l=s===1?i:i+1,r=s===1?i+1:i
      a.b.quad(at(l,j),at(r,j),at(r,j+1),at(l,j+1),j%2?0x887563:bronze)
    }
  }
  const corner=(n:number)=>{
    const t=n*Math.PI/5,r=n%2?.62:1.55
    return a.pt(x-Math.sin(t)*r,y+Math.cos(t)*r,1.73)
  }
  for(let i=0;i<10;i++)a.b.triangle(a.pt(x,y,2.1),corner(i),corner(i+1),i%2?0xb5976b:0x927752)
}

function entrance(a:Elevation,plates?:Address[]){
  const b=a.b,x=4.8
  const [u,,v]=a.pt(x,0,1.23)
  const y=ground(u,v)-b.level!+.39
  // Три ступени выходят к дороге. Ограждение не загораживает её поворот.
  for(let i=0;i<3;i++){
    const d=1.27-i*.291
    a.box(x,y-.68,d*.5,9.24-i*.26,.42+i*.13,d,0x806e62,stone)
  }
  a.box(x,y,.19,4.52,3.32,.42,gold)
  a.panel(x,y,.417,3.61,2.83,edge)
  for(const s of [-1,1])a.box(x+s*4.32,y-.39,.58,.48,6.91-y,.76,gold)
  if(!plates)return
  for(let i=-2;i<2;i++){
    const u=x+(i+.5)*.84
    a.glass(u,y+.17,.436,.77,2.02,1,1,0x463d36,OFFICE)
    a.glass(u,y+2.26,.436,.77,.48,1,1,0x463d36,OFFICE)
    if(i===-1||i===0)a.box(x+(i+.5)*.28,y+.88,.47,.058,.61,.09,gold)
  }
  a.panel(x,y+3.26,.433,4.61,.086,0x755838)
  a.sign(plates,x,y+4.18,.13,5.86,.68,'МУЗЕЙ ГЕРОЕВ','','#f0d195','bold 34px Arial')
  a.tag(plates,13,3.16,.114,'Большая Черёмушкинская|24 к3',2.45,.42)
  for(const s of [-1,1]){
    a.panel(x+s*2.85,y+1.07,.075,.52,.79,bronze)
    a.panel(x+s*2.85,y+1.11,.102,.46,.7,gold)
    for(let i=0;i<3;i++)a.panel(x+s*2.85,y+1.28+i*.1,.118,.3,.034,edge)
  }
}

// Три уровня по карте. Уличный объём нависает над дверями, два других
// понижаются к дворовой части. Отметка боковых окон общая по углам.
export function heroesMuseum(b:Batch,f:Feature,plates?:Address[]){
  const h=f.height
  b.walls(f.p,-.13,.53,edge)
  b.walls(f.p,.4,6.11,0x75392e,MASONRY,1.26,9.54,clay)
  b.plane(f.p,6.51,0x5d5653,FELT)
  eachWall(b,f.p,(a,w)=>{
    if(Math.abs(a.turn-2.622)<.01){
      const hall=(x:number,width:number,depth:number,d:number,top:number)=>{
        const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([s,t])=>{
          const [u,,v]=a.pt(x+s*width*.5,0,d+(t-1)*depth*.5)
          return [u,v]
        })
        b.walls(pts,6.51,top-6.57,0x934739,MASONRY,1.26,(top-6.57)/.64,clay)
        b.walls(pts,top-.06,.1,edge)
        b.plane(pts,top+.04,0x716963,FELT)
      }
      hall(-9.24,10.36,16.76,-.15,10.39)
      hall(5.18,18.55,25.55,1.21,h)
      b.quad(a.pt(-4.1,6.51,-.22),a.pt(14.46,6.51,-.22),a.pt(14.46,6.51,1.21),a.pt(-4.1,6.51,1.21),edge)
      entrance(a,plates)
      relief(a,5.1,h-3.63,!!plates)
      for(let j=0;j<4;j++){
        const x=-13.36+j*2.57
        a.panel(x,7.06,-.12,1.24,1.97,edge)
        a.glass(x,7.22,-.084,1.03,1.72,1,1,0x4d4647,OFFICE)
      }
      if(plates)for(let j=-3;j<=3;j++)a.panel(5.1+j*2.36,6.56,1.232,.057,h-6.68,0x914737)
    }else if(w>12){
      const n=Math.floor(w/3.5)
      for(let i=0;i<n;i++){
        const x=w*((i+.5)/n-.5)
        a.panel(x,1.29,.032,1.03,3.9,edge)
        a.glass(x,1.46,.06,.858,3.54,1,2,0x3c3937,OFFICE)
      }
    }
  })
}
