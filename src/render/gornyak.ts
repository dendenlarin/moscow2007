import {randomSequence} from '../math.ts'
import {ground} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,GRAIN,tint,type Batch} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

const angle=Math.atan2(28,131.7)

/** Вдоль проезда 100143706 к гаражам. На южной стороне узкая полоса
 * лиственных деревьев 1150100840 окаймляет открытую лужайку 1150100839.
 * Тропинки по газону, малые формы и посадки внутри полосы приблизительные. */
export function gornyak(b:Batch,d:Decor,plates:Address[]){
  b.level=null
  const a=new Elevation(b,-2676.6,5989.9,-angle)
  const rnd=randomSequence(496)
  function plant(u:number,v:number,r:number,type:number){
    const [x,,z]=a.pt(u,0,v)
    d.plants.push({x,z,r,type,seed:Math.floor(rnd()*65536)})
  }
  // Оставляем сквозной вид от поворота на верхнюю часть склона.
  for(const [u,v,r,t] of [
    [26,16,3.8,2],[40,13,4.2,1],[47,12,3,1],[67,13,4.1,2],[75,12,3.6,1],[83,11,3.9,1],
    [97,10,3.4,2],[105,11,4.1,3],[26,33,3.6,1],[25,44,4.2,1],
    [35,51,3.2,3],[43,49,3.4,1],[64,52,3.2,1],[76,50,4.4,2],[88,51,3.6,2],
    [28,64,3.3,1],[27,73,3.7,3],[27,84,4.3,2],[26,96,4.3,1],[28,104,4,1],
    [27,-21,3.3,1],[34,-24,3.8,1],[52,-35,4,2],[63,-23,3.4,1],
    [48,-9,3.85,3],[77,-12,3.6,1],[76,-32,4.5,2],[75,-41,3,1]
  ])plant(u,v,r,t)
  for(const [u,v,k] of [[25,-8,6],[24,12,3],[30,39,4],[33,7,5],[49,-8,6],
    [62,9,4],[69,-19,6],[74,16,4],[77,-6,6],[79,-32,4],[87,10,4],[96,12,6],[81,49,5],
    [27,57,3],[25,82,4],[24,109,3]]){
    for(let i=0;i<k;i++)plant(u+1.17*i+rnd()*.7,v+2.35*rnd()-1.15,.49+rnd()*.83,8)
  }
  const track=(path:number[][],width:number)=>{
    for(let i=1;i<path.length;i++){
      const [x,,z]=a.pt(path[i-1][0],0,path[i-1][1])
      const [p,,q]=a.pt(path[i][0],0,path[i][1])
      const w=width*(.85+rnd()*.23)
      b.strip(x,z,p,q,-.041,-.041,w,0x9e8866,GRAIN,w/4,Math.hypot(p-x,q-z)/4)
      b.disk(p,-.046,q,w*.5,0xa48d69,GRAIN,4,7)
    }
  }
  track([[20,17],[26,22],[37,28],[53,32],[68,33],[85,30],[99,28],[116,27]],1.37)
  track([[46,31],[51,38],[54,48],[55,54],[56,58]],.89)
  track([[20,-27],[31,-19],[54,-15],[68,-9],[83,1]],1.09)
  for(const [u,v,turn] of [[32,23,.39],[74,34,2.95],[28,78,Math.PI/2],[36,-19,0]]){
    const edge=a.at(u,v,-turn)
    const [x,,z]=edge.pt(0,0,0),[px,,pz]=edge.pt(1.56,0,0)
    b.strip(x,z,px+(px-x)*.28,pz+(pz-z)*.28,-.036,-.036,1.73,0x9b896d,GRAIN)
    d.props.push({x,z,y:-.04,heading:-edge.turn,kind:'bench'},
      {x:px,z:pz,y:-.036,heading:-edge.turn,kind:'bin'})
  }
  // Площадка до самого порога. Бетонная отмостка боксов и оси
  // проездов лежат выше щебня, складок на перепадах нет.
  const pad=[82,-70,119,-72,141,-12,140,0,84,1]
  const p=[]
  for(let i=0;i<pad.length;i+=2){
    const [x,,z]=a.pt(pad[i],0,pad[i+1])
    p.push(x,z)
  }
  b.plane(p,-.03,tint(0xfff1de,1.59),ASPHALT,8)
  const run=[[27,-3.3],[57,-3.2],[86,-3.6],[112,-3.5],[136,-3.9]]
  for(let i=0;i<run.length;i++){
    const [u,v]=run[i],[x,,z]=a.pt(u,0,v)
    d.props.push({x,z,y:-.024,heading:angle,kind:'lamp'})
    if(!i)continue
    const [l,h]=run[i-1]
    const m=a.pt((l+u)/2,5.63,(h+v)/2)
    b.beam(a.pt(l,6.32,h),m,.029,0x383531)
    b.beam(m,a.pt(u,6.32,v),.029,0x383531)
  }
  // Указатель на опоре, повёрнут навстречу въезжающим с проспекта.
  const sign=a.at(86,-3.6,-Math.PI/2)
  b.level=ground(sign.x,sign.z)
  sign.box(0,2.52,.157,2.4,.51,.096,0x565e5e)
  sign.sign(plates,0,b.level+2.562,.212,2.3,.42,'←   ГАРАЖИ','#294567','#fffde8')
  b.level=null
}
