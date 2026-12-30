import {Elevation} from './architecture.ts'
import {LIT,type Batch,type P3} from './batch.ts'
import {atGrade} from './dubrovka-estate.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Пересечение с Большим Симоновским. Первую опору видно перед южным
// срезом дома 3 в 2008 и 2010 гг. Вторая стоит за поворотом в мае 2010.
const crossing={x:3128.43,z:2530.04,r:.15},pointer={x:3134.82,z:2532.75,r:.19}
const metal=0x5d6267,green=0x17603b,ink=0x192331,white=0xf5f2e7

function post(a:Elevation,y:number,h:number,r:number,top:number,paint:number){
  const at=(i:number,u:number,v:number):P3=>a.pt(u*Math.cos(i*Math.PI/4),v,u*Math.sin(i*Math.PI/4))
  for(let i=0;i<8;i++)a.b.quad(at(i+1,r,y),at(i,r,y),at(i,top,y+h),at(i+1,top,y+h),paint)
}

// Пиктограммы набраны из простых граней на лицевой стороне знака.
function signs(a:Elevation,y:number){
  const triangle=(u:number,d:number,r:number,c:number)=>
    a.b.triangle(a.pt(-r,u-r*.64,d),a.pt(r,u-r*.64,d),a.pt(0,u+r*1.05,d),c)
  const walker=(x:number,u:number,k:number)=>{
    const p=(s:number,t:number)=>a.pt(x+k*s,u+k*t,.231)
    const hip=-.018,neck=.078
    a.disk(x-.042*k,u+k*.121,.231,.038*k,ink,.038*k,6)
    a.b.quad(p(-.032,hip),p(.032,hip),p(.007,neck),p(-.055,neck),ink)
    a.b.quad(p(-.122,-.136),p(-.079,-.136),p(0,hip),p(-.032,hip),ink)
    a.b.quad(p(.066,-.136),p(.111,-.136),p(.032,hip),p(0,hip),ink)
    a.b.quad(p(-.134,.009),p(-.101,-.008),p(-.049,.053),p(-.055,neck),ink)
    a.b.quad(p(.073,-.005),p(.108,.004),p(.007,neck),p(.015,.049),ink)
  }
  a.box(0,y+3.46,.158,.76,.76,.088,white)
  a.panel(0,y+3.48,.21,.72,.72,0x235594)
  triangle(y+3.77,.219,.334,white)
  walker(0,y+3.79,1)
  for(const s of [-2,-1,0,1,2])a.panel(.086*s,y+3.596,.232,.054,.03,ink)
  triangle(y+2.94,.188,.446,0xb02c28)
  triangle(y+2.94,.203,.357,white)
  walker(-.106,y+2.877,.71)
  walker(.077,y+2.912,.86)
}

function lamp(b:Batch){
  const {x,z,r}=crossing,a=new Elevation(b,x,z,.34),y=atGrade(a)
  post(a,y-.13,7.97,r,.088,metal)
  post(a,y+7.84,1.44,.084,.063,metal)
  // Две дуги с разным вылетом и высотой, ниже кронштейн контактной сети.
  for(const [reach,h] of [[2.34,10.25],[3.23,11.05]]){
    const p=(t:number):P3=>a.pt(-reach*t*t,y+9.28+(h-9.28)*(2*t-t*t),reach<3?-.04:.04)
    for(let i=0;i<4;i++)b.beam(p(i/4),p((i+1)/4),.074-.006*i,metal)
    a.box(-reach,y+h-.088,0,.7,.14,.26,0x85898a)
    b.quad(a.pt(-reach-.267,y+h-.091,-.099),a.pt(-reach+.267,y+h-.091,-.099),
      a.pt(-reach+.267,y+h-.091,.099),a.pt(-reach-.267,y+h-.091,.099),white,LIT)
  }
  a.beam(0,y+6.53,0,-4.26,y+6.53,0,.074,metal)
  a.beam(0,y+4.94,0,-.46,y+5.88,0,.047,metal)
  a.beam(-.46,y+5.88,0,-1.92,y+6.53,0,.042,metal)
  for(const s of [-1,1]){
    const face=a.at(-.59,.01*s,s<0?Math.PI:0)
    face.arc(0,y+6.16,0,.292,.019,metal,.292,0,Math.PI*2,20)
    const star=(i:number,u:number)=>{
      const t=i*Math.PI/5,r=(i%2?.13:.292)-u
      return face.pt(r*Math.sin(t),y+6.16+r*Math.cos(t),0)
    }
    for(let i=0;i<10;i++)b.quad(star(i,.025),star(i+1,.025),star(i+1,0),star(i,0),metal)
  }
  signs(a,y)
}

export function simonovskyCorner(b:Batch,plates:Address[]){
  lamp(b)
  const {x,z,r}=pointer,a=new Elevation(b,x,z,.34),y=atGrade(a)
  post(a,y-.12,.33,r,.14,ink)
  post(a,y+.21,.34,.14,.076,ink)
  post(a,y+.55,4.21,.061,.049,green)
  a.box(.59,y+3.19,0,1.14,1.45,.096,green)
  a.panel(.59,y+3.23,.057,1.061,.898,white)
  a.panel(.59,y+3.25,.065,1.046,.137,0xe8c23e)
  a.sign(plates,.59,y+3.53,.072,.99,.202,'МАГНОЛИЯ','#f5f2e7','#17603b')
  a.sign(plates,.59,y+3.39,.072,.65,.128,'ПРОДУКТЫ','#f5f2e7','#34302e')
  a.sign(plates,.59,y+4.19,.062,1.04,.365,'ПРОЛЕТАРСКАЯ ↑','#ebe7dc','#1c3762')
  b.triangle(a.pt(1.09,y+3.26,.084),a.pt(1.32,y+3.42,.084),a.pt(1.09,y+3.58,.084),0xac312d)
}

export function cornerObstacles(d:Decor){
  for(const {x,z,r} of [crossing,pointer])d.obstacles.push({x,z,w:2*r,d:2*r,heading:-.34})
}
