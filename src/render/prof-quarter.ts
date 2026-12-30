import {mix} from '../math.ts'
import {profQuarterHome} from '../world/prof-quarter.ts'
import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import type {CityData,Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,LOGGIA,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import type {houseCourt} from './cheremushki-courts.ts'
import {oldBalcony,porch} from './housing-details.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

const paint={
  '36 к1':{face:0xdbdfd3,trim:0x537774,roof:0x616d70},
  '38 к1':{face:0xe9ddc9,trim:0x985e43,roof:0x615e56},
  '40 к1':{face:0xe6d6b7,trim:0x846441,roof:0x756a5e}
}
type HouseNo=keyof typeof paint
const chalk=0xefe9d9

// Карниз повторяет все четыре стороны плана. В том числе в дальнем виде
// у 36-го виден фронтон, у 38-го плоская крыша, у 40-го короткие вальмы.
function roof(b:Batch,p:Float32Array,no:HouseNo,y:number,top:number){
  const tone=paint[no].roof
  const corner=(k:number):P3=>[p[k],y,p[k+1]]
  const a=corner(0),c=corner(2),d=corner(4),e=corner(6)
  if(no==='38 к1'){
    b.quad(a,e,d,c,tone,FELT,7,2)
    return
  }
  const ridge=(t:number):P3=>[
    mix((a[0]+c[0])/2,(d[0]+e[0])/2,t),top,mix((a[2]+c[2])/2,(d[2]+e[2])/2,t)]
  const hip=no==='40 к1'?.075:0,l=ridge(hip),r=ridge(1-hip)
  b.quad(a,e,r,l,tone,FELT,7,1)
  b.quad(d,c,l,r,tone,FELT,7,1)
  if(hip){
    b.triangle(c,a,l,tone,FELT,1.5,1)
    b.triangle(e,d,r,tone,FELT,1.5,1)
  }
}

function grade(a:Elevation,x:number,d:number){
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)
}

function drain(a:Elevation,x:number,eave:number){
  const y=grade(a,x,.26)
  a.box(x,y+.48,.19,.13,eave-y-.51,.14,0x828684)
  a.panel(x-.026,y+.49,.267,.043,eave-y-.54,0xc0c1b6)
  a.beam(x,y+.51,.19,x,y+.22,.47,.13,0x757c7b)
  for(let i=1.2;i<eave-y-.3;i+=3.1)a.panel(x,y+i,.274,.17,.061,0x565956)
}

// Входы на стене 2 идут от западного торца. Ось eachWall на ней
// направлена в обратную сторону, для окон нужны отступы слева направо.
function profDoorXs(f:Feature,w:number){
  const xs:number[]=[]
  for(let i=f.entrances!.length-1;i>0;i-=2)xs.push(w/2-f.entrances![i]*.1)
  return xs
}

export function profQuarterBuilding(b:Batch,f:Feature,plates?:Address[]){
  const home=profQuarterHome(f)
  if(!home)return false
  const no=home.no,{face,trim}=paint[no],brick=no==='40 к1',flat=no==='38 к1'
  const stone=brick?BARE_BRICK:BARE,glass=brick?BRICK_WINDOWS:WINDOWS
  const p=f.p,heights=[0,2,4,6].map(k=>ground(p[k],p[k+1]))
  const bottom=Math.min(...heights)-.24,base=Math.max(...heights)+.36
  const top=ground(f.x,f.z)+f.height,eave=top-(flat?0:brick?1.31:1.16)
  const step=2.72,span=step*5
  b.level=0
  b.walls(p,bottom,base-bottom,tint(trim,.53),GRAIN,4,.45,0xa69b8a)
  b.walls(p,base+span,eave-base-span,flat?trim:chalk,GRAIN,8,.23)
  roof(b,p,no,eave,top)
  eachWall(b,p,(a,w,k)=>{
    const id=f.seed%97+29*k,half=w/2
    const windows=(x:number,width:number,cols:number,offset:number)=>
      a.panel(x,base,0,width,span,tint(face,.72),glass,cols,5,id+offset,2,face)
    if(plates){
      a.ledge(0,eave-.15,.1,w+.12,.15,.4,chalk)
      a.panel(0,base-.12,.04,w,.12,trim)
    }
    if(k===2||k===6){
      const edge=3.22
      for(const s of [-1,1])windows(s*(half-edge/2),edge,1,s)
      a.panel(0,base,0,w-edge*2,span,tint(face,.76),stone,3,5,0,0,face)
      if(no==='36 к1'){
        b.triangle(a.pt(-half,eave,0),a.pt(half,eave,0),a.pt(0,top,0),face)
        if(plates){
          a.panel(0,eave+.18,.042,1.14,.42,0x464741)
          for(let i=0;i<3;i++)a.panel(0,eave+.24+.12*i,.063,1.17,.039,0xbfb8ab)
        }
      }
      if(plates){
        if(!brick)for(const s of [-1,1])a.panel(s*(half-edge),base,.026,.29,span,trim)
        if(k===6)a.tag(plates,0,grade(a,0,.1)+2.96,.11,'Профсоюзная|'+no,3.06,.49)
      }
      return
    }

    const stack=(x:number,width:number,n:number)=>{
      const seed=id+17*n
      if(!plates){
        a.panel(x,base+step,.12,width,step*4,0xadaea3,LOGGIA,1,4,seed%91,0,0xdfdace)
        return
      }
      for(let j=1;j<=4;j++)oldBalcony(a,x,base+j*step,width,step,seed+j*13,j===4,j<3)
    }
    const vent=(x:number)=>{
      if(!plates||base-grade(a,x,.08)<.6)return
      a.panel(x,base-.51,.046,.83,.26,0x3f4541)
      a.panel(x,base-.41,.061,.84,.042,0x817c71)
    }
    if(k===0){
      const dx=w/24
      windows(0,w,24,0)
      for(let i=0;i<24;i+=3)stack((i+1.5)*dx-half,2.52,i)
      if(plates)for(let i=0;i<24;i+=6){
        drain(a,(i+3)*dx-half,eave)
        vent((i+1)*dx-half)
        vent((i+5)*dx-half)
      }
      return
    }

    // Между лестницами разный шаг. Разбиваем стену по настоящим дверям,
    // чтобы ни одна не оказалась под квартирным окном или балконом.
    const doors=profDoorXs(f,w),jamb=1.58
    let left=-half
    for(let i=0;i<=doors.length;i++){
      const right=i<doors.length?doors[i]-jamb:half
      const length=right-left,n=Math.round(length/3),dx=length/n
      windows((left+right)/2,length,n,7*i)
      const width=Math.min(2.49,dx-.21)
      if(i)stack(left+dx*.5,width,i*2)
      if(i<doors.length)stack(right-dx*.5,width,i*2+1)
      vent((left+right)/2)
      if(i===doors.length)break
      const x=doors[i]
      left=x+jamb
      a.panel(x,base,0,2*jamb,span,brick?face:trim,plates?stone:glass,1,5,id+i,7)
      // Четыре вытяжные шахты сохраняют высоту при смене детализации.
      a.box(x,eave-.28,-5.36,1.5,top-eave+(plates?.67:.77),.85,brick?0xa58366:0xbdb7a5)
      if(!plates)continue
      a.panel(x,base+step*.73,.034,2.36,4*step,chalk,glass,1,4,id+i,8)
      a.box(x,top+.39,-5.36,1.74,.1,1.07,0x565957,0x797973)
      const y=grade(a,x,.7)
      porch(a,x,y,2.5,f.seed+5*i,trim)
      a.panel(x,y+2.49,1.496,2.66,.08,trim)
      drain(a,x+1.49,eave)
      if(i===0)a.tag(plates,x,y+2.81,.16,'Профсоюзная|'+no,2.4,.36)
    }
  })
  b.level=null
  return true
}

// Дворовая площадка за палисадником 40-го. Грунт повторяет склон,
// плита стола горизонтальна, у каждой опоры своя нижняя отметка.
function tennis(a:Elevation,d:Decor,world:CityData){
  const b=a.b
  for(const x of [-3,0,3]){
    const p=a.at(x,0)
    if(world.blocked(p.x,p.z,2.4)||world.onPath(p.x,p.z,2.35)||world.onPaving(p.x,p.z,2.35))return
  }
  const l=a.at(-4.3,0),r=a.at(4.3,0)
  b.strip(l.x,l.z,r.x,r.z,-.047,-.047,5.86,0xb89c75,GRAIN,1,1.5)
  const y=ground(a.x,a.z)
  b.level=y
  for(const s of [-1,1]){
    const x=s*.86,foot=grade(a,x,0)-y-.14
    a.box(x,foot,0,.18,.67-foot,1.16,0x939181)
    const seat=a.at(s*2.35,2.28,Math.PI)
    d.props.push({x:seat.x,z:seat.z,y:0,kind:'bench',heading:-seat.turn})
  }
  a.ledge(0,.67,0,2.74,.09,1.525,0x326054)
  const line=(x:number,z:number,w:number,h:number)=>{
    const p=(u:number,v:number)=>a.pt(x+u*w/2,.765,z+v*h/2)
    b.quad(p(-1,1),p(1,1),p(1,-1),p(-1,-1),0xe6e1ca)
  }
  for(const s of [-1,1]){
    line(1.35*s,0,.032,1.52)
    line(0,.744*s,2.66,.032)
  }
  line(0,0,2.66,.018)
  a.box(0,.76,0,.036,.155,1.68,0x37484c,chalk)
  d.obstacles.push({x:a.x,z:a.z,w:2.74,d:1.68,heading:-a.turn})
  b.level=null
}

// Типовые отмостки, лавки у дверей и ограды рисует garden. Между
// домом 38 и асфальтом мало места, там только низкие кусты без решётки.
export function profQuarterGarden(b:Batch,d:Decor,g:Roads,world:CityData,f:Feature):ReturnType<typeof houseCourt>{
  const home=profQuarterHome(f)
  if(!home)return
  const plot:NonNullable<ReturnType<typeof houseCourt>>={seed:f.seed,x:f.x,z:f.z,beds:[]}
  eachWall(b,f.p,(a,w,k)=>{
    if(k!==0&&k!==4)return
    const plant=(x:number,z:number,r:number,type:number)=>{
      const p=a.at(x,z),gap=type===8?r+.11:r+.54
      if(world.blocked(p.x,p.z,gap)||world.onPath(p.x,p.z,gap)||
        world.onPaving(p.x,p.z,gap)||!clearOfRoads(g,p.x,p.z,gap))return
      d.plants.push({x:p.x,z:p.z,r,type,seed:f.seed+Math.round(x*37+z*13)})
    }
    if(k===0){
      for(const x of [-26,-11,6,21])plant(x,7+(x+26)%6,3.04,1)
      return
    }
    const xs=profDoorXs(f,w)
    for(let i=1;i<xs.length;i++){
      const u=(xs[i]+xs[i-1])/2
      if(home.no==='38 к1'){
        for(const x of [-1.76,0,1.76])plant(u+x,2.96,.68,8)
      }else plot.beds.push([2,u,Math.min(7.5,xs[i]-xs[i-1]-7),5.15])
    }
    for(const x of [-26,-15,14,25])plant(x,14.4+(x+26)%7,3.65,2)
    if(home.no==='40 к1')tennis(a.at(-4.2,11.3),d,world)
  })
  return plot
}
