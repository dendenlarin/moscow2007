import {body,bumperY} from './body.ts'
import {cabin,glass,mirrors} from './cabin.ts'
import {lettering} from './lettering.ts'
import {Builder,Panel,black,rubber,steel,chrome,paint,sides,up,down,lerp,BODY,GLASS,LENS,TRIM,type P} from './mesh.ts'
import {optics,lampDepth} from './optics.ts'
import {wheels} from './wheels.ts'
import {Float32BufferAttribute} from 'three'

// В transit.ts расстояние до двери отложено вперёд. В модели вперёд смотрит −Z.
export const lineSpec={
  bus:{route:'196',color:0xf4eee1,floor:.58,top:2.64,doors:[
    {z:-4.551,half:.714},{z:-.332,half:.706},{z:4.449,half:.696}
  ]},
  van:{route:'329м',color:0xffc329,floor:.48,top:2.132,doors:[{z:-.133,half:.5335}]}
} as const
export type LineKind=keyof typeof lineSpec
type Door={z:number;half:number}
type Cabin=ReturnType<typeof cabin>
const yellow=0xffc533,cream=0xe9e9dc,blue=0x205477

// У штатного кузова за нарисованными дверями цельная стенка. Режем только
// продольные полосы правого борта, пока body и cabin строят оболочку.
// Все четыре проёма лежат на прямых участках между арками и бамперами.
class LineBody extends Builder {
  readonly spec:typeof lineSpec[LineKind]
  override readonly light:boolean=false
  cutting:boolean
  board=false
  private axle=0
  private tags:number[]=[]

  constructor(kind:LineKind,near:boolean){
    super(kind,false)
    this.spec=lineSpec[kind]
    this.cutting=near
    this.light=!near
  }

  override onAxle(center:P,build:()=>void){
    this.axle=center[2]
    super.onAxle(center,build)
    this.axle=0
  }

  private emit(points:P[],color:number|number[],out:P,material:number){
    super.face(points,color,out,material)
    const lit=this.board?2:material===LENS?1:0
    for(let i=0;i<points.length;i++)this.tags.push(this.axle,lit)
  }

  override face(points:P[],color:number|number[],out:P,material=BODY){
    const [a,b,c,d]=points
    if(!this.cutting||out[0]!==1||points.length!==4||b[2]<=a[2]){
      this.emit(points,color,out,material)
      return
    }
    // У окна обе верхние вершины сдвинуты к центру из-за скоса торцов.
    const at=(p:P,q:P,z:number):P=>{
      const t=(z-p[2])/(q[2]-p[2])
      return [lerp(p[0],q[0],t),lerp(p[1],q[1],t),z]
    }
    let low=a,high=d
    for(const {z,half} of this.spec.doors){
      if(b[2]<=z-half||a[2]>=z+half)continue
      if(low[2]<z-half)this.emit([low,at(a,b,z-half),at(d,c,z-half),high],color,out,material)
      if(b[2]<=z+half)return
      low=at(a,b,z+half)
      high=at(d,c,z+half)
    }
    this.emit([low,b,c,high],color,out,material)
  }

  finish(){
    const g=this.bake()(this.spec.color)
    g.deleteAttribute('panel')
    g.setAttribute('linePart',new Float32BufferAttribute(this.tags,2))
    return g
  }
}

// Надпись в плоскости стекла, без загрузки шрифтов. Строчная «м» имеет
// общую базовую линию с цифрами. На лобовом и правом борту чтение против оси.
function board(m:LineBody,p:Panel,u:number,v:number,h:number,dir:number){
  const van=m.kind==='van',w=h*(van?3.48:2.83)
  p.rect(u,v,w+.036,h*1.52+.036,black,.032)
  m.board=true
  p.rect(u,v,w,h*1.52,van?yellow:0x15191c,.039)
  const ink=van?black:yellow
  lettering(p,m.spec.route.slice(0,3),u-(van?.38*h*dir:0),v,h,ink,.047,dir)
  if(van)lettering(p,'М',u+1.23*h*dir,v-.14*h,.72*h,ink,.047,dir,1,.76)
  m.board=false
}

function pane(p:Panel,a:number,b:number,base:number,top:number){
  glass(p,[[a,base],[b,base],[b,top],[a,top]],'coach',.008)
  if(p.m.light)return
  const z=(a+b)/2,y=lerp(base,top,.68)
  p.rect(z,y,b-a,.029,black,.021)
  p.rect(z,(y+top)/2,.027,top-y,black,.022)
  p.rect(z,base+.041,b-a-.065,.018,steel,.021)
  for(const s of sides)p.rect(z+s*(b-a)*.234,base+.105,(b-a)*.24,.104,0x1b2b35,.019,GLASS,.024)
}

function bus(m:LineBody,c:Cabin){
  const {front,rear}=c
  front.rect(0,.813,2.286,1.575,black,.006)
  glass(front,[[-1.12,.057],[1.12,.057],[1.086,1.148],[-1.086,1.148]],'wind',.009)
  front.rect(0,.60,.027,1.108,black,.029)
  board(m,front,0,1.364,.277,-1)
  glass(rear,[[-1.106,.362],[1.106,.362],[1.051,1.338],[-1.051,1.338]],'coach')
  board(m,rear,-.612,1.06,.25,1)
  rear.rect(0,.153,1.861,.204,black,.009)
  if(!m.light)for(let i=0;i<4;i++)rear.rect(0,.079+i*.05,1.858,.022,steel,.012)
  for(const s of sides){
    const p=c.side(s),side=m.side(s)
    const [a,b,d]=lineSpec.bus.doors
    const sections=s<0?[-5.433,-4.12,-2.841,-1.47,-.104,1.293,2.675,4.099,5.403]:
      [-5.413,a.z-a.half,a.z+a.half,-2.431,b.z-b.half,b.z+b.half,2.081,d.z-d.half,d.z+d.half,5.416]
    for(let i=1;i<sections.length;i++){
      if(s>0&&(i===2||i===5||i===8))continue
      const l=sections[i-1],r=sections[i],z=(l+r)/2
      p.rect(z,.743,r-l,1.356,black,.003)
      if(r-l>.3)pane(p,l+.019,r-.02,.087,1.388)
    }
    board(m,p,-3.166,.374,.284,-s)
    if(s<0){
      side.rect(4.521,.767,1.376,.512,0x1a2729,.008)
      if(!m.light)for(let j=0;j<8;j++)side.rect(4.521,.537+j*.066,1.39,.033,paint.sky,.012,BODY)
    }
    if(!m.light){
      for(const z of [-1.972,1.885,3.56]){
        side.rect(z,.766,.014,.644,paint.lower,.012)
        side.rect(z-.191,.941,.171,.049,black,.013)
      }
      m.top().rect(s*.999,0,.041,10.795,0x999e96,.005)
    }
    m.end(s).rect(0,1.133,2.367,.112,cream,.007)
  }
  m.block(0,m.s.roof+.06,4.344,1.642,.162,1.533,0xadb4ac,BODY,.069,0xd0d5c9)
  if(!m.light)for(const s of sides){
    const x=.379*s,p=m.top()
    p.disc(x,4.307,.33,.33,16,steel,.144)
    p.disc(x,4.307,.283,.283,16,0x343e45,.147)
    for(let j=-3;j<=3;j++)p.rect(x,4.307+j*.074,2*Math.sqrt(.291**2-(j*.074)**2),.025,0x8e999b,.15)
  }
}

function van(m:LineBody,c:Cabin){
  const {front,rear}=c
  glass(front,[[-.909,.022],[.909,.022],[.82,.841],[-.82,.841]],'wind')
  board(m,front,.433,.351,.218,-1)
  front.rect(0,.937,1.52,.029,paint.edge,.005,BODY)
  rear.rect(0,.545,.018,1.086,black,.006)
  m.end(1).rect(0,.957,.016,.664,black,.006)
  rear.rect(0,.902,.355,.048,0xc41c2b,.007,LENS)
  const [{z,half}]=m.spec.doors
  for(const s of sides){
    const p=c.side(s),lower=m.side(s)
    glass(p,[[-1.88,.027],[-.735,.027],[-.735,.789],[-1.496,.789]],'side')
    if(s<0)pane(p,-.636,.362,.074,.805)
    pane(p,.442,1.419,.074,.805)
    pane(p,1.471,2.434,.074,.805)
    p.rect(.463,.887,4.119,.04,paint.edge,.008,BODY)
    board(m,p,1.967,.345,.216,-s)
    if(!m.light){
      for(const [a,b] of s<0?[[-2.413,2.525]]:[[-2.413,z-half],[z+half,2.525]]){
        lower.rect((a+b)/2,1.092,b-a,.105,blue,.009)
        lower.rect((a+b)/2,1.016,b-a,.027,cream,.01)
      }
      lower.rect(-.696,.804,.016,.829,paint.lower,.013)
      lower.rect(-.884,.955,.226,.064,black,.015)
      lower.rect(-.884,.961,.161,.021,chrome,.017)
      if(s>0){
        lower.rect(1.449,.901,2.049,.053,rubber,.018)
        lower.rect(1.449,.913,2.041,.011,steel,.021)
      }
      for(let j=1;j<=3;j++)m.block(s*j*.201,m.s.roof+.009,1.289,.066,.027,2.085,paint.shade,BODY,.009,paint.edge)
    }
    const x=s*.443
    pane(rear,x-.379,x+.379,.057,.771)
  }
  board(m,rear,-.444,.358,.196,1)
}

function entrance(m:LineBody,c:Cabin,{z,half}:Door){
  const {w,spec:{top,floor}}=m,bus=m.kind==='bus'
  const width=half*2,p=c.side(1),belt=m.s.deck[1],h=top-belt
  if(m.light){
    // Вдали остаётся сплошной борт с рисунком закрытых створок.
    p.rect(z,h/2,width,h,black,.003)
    if(bus)m.side(1).rect(z,.78,width,.865,black,.013)
    for(const s of bus?sides:[0]){
      const a=s?half*.43:half*.91
      pane(p,z+s*half/2-a,z+s*half/2+a,.045,h-.052)
    }
    return
  }
  p.rect(z,(c.height+h)/2,width,c.height-h,bus?cream:paint.base,0,BODY)
  const back=w-(bus?1.48:1.16),edge=w-(bus?.738:.064),base=bus?.322:.294
  const inner=new Panel(m,[1,0,0],(u,v,d)=>[back+d,v,u])
  inner.poly([[z-half,floor],[z+half,floor],[z+half,top],[z-half,top]],
    [0x191f24,0x191f24,0x787468,0x787468])
  inner.rect(z,(top+belt)/2,width-.086,top-belt-.125,0x1d3440,.012)
  inner.rect(z,belt-.12,width-.04,.042,yellow,.018)
  // Откосы и потолок закрывают срез кузова, не перекрывая сам проход.
  const rim=p.at(z,h,0)[0]
  for(const s of sides){
    const a=z+s*half
    m.face([[back,base,a],[w,base,a],[w,belt-.053,a],[w-.045,belt,a],[rim,top,a],[back,top,a]],
      [0x232529,0x494a48,0x6a6862,0x6a6862,0x959083,0x464747],[0,0,-s])
    m.block(back+.24,(top+floor)/2,z+s*(half-.127),.037,top-floor,.037,yellow)
    m.block(back+.44,belt-.137,z+s*(half-.127),.429,.038,.038,yellow)
  }
  m.block((rim+back)/2,top+.018,z,rim-back,.036,width,0x625e55)
  // У автобуса первая площадка вмещает полный ход створок. У маршрутки
  // подножка вынесена за порог, верхняя площадка начинается у борта.
  const step=(a:number,b:number,y:number,bottom:number)=>{
    m.block((a+b)/2,(y+bottom)/2,z,b-a,y-bottom,width,0x2a3033,TRIM,0,0x656969)
    m.block(b-.015,y-.009,z,.041,.035,width-.036,yellow)
    for(let i=1;i<=3;i++)m.block(b-i*.045,y+.002,z,.011,.005,width-.072,rubber)
  }
  step(edge,bus?w+.018:w+.17,base,base-.069)
  step(back,edge,floor,base-.016)
}

// Вдали не строим арки, диски со ступицами и многослойную оптику.
// Сохраняем профиль капота, свесы, габарит с зеркалами и контакт шин с дорогой.
function farBody(m:LineBody){
  const {w,f,b,low,s:{wheel:r,axles,front,rear,deck:[nose,belt],cabin:[start],mirror}}=m
  m.face([[-w,nose,f],[w,nose,f],[w,belt,start],[-w,belt,start]],paint.sky,up)
  m.face([[-w,belt,start],[w,belt,start],[w,belt,b],[-w,belt,b]],paint.edge,up)
  m.face([[-w,low,f],[w,low,f],[w,low,b],[-w,low,b]],black,down)
  for(const s of sides){
    const x=s*w,h=s<0?nose:belt
    m.face([[x,low,f],[x,low,b],[x,belt,b],[x,belt,start],[x,nose,f]],paint.base,[s,0,0])
    m.end(s).rect(0,(low+h)/2,2*w,h-low,paint.base)
    m.end(s).rect(0,bumperY(m),2*w,.246,rubber,.06)
    m.block(s*(w+mirror/2-.05),belt+(m.kind==='bus'?.784:.254),start+.18,mirror+.1,.305,.114,rubber)
    for(const z of axles){
      const p=m.side(s)
      m.block(s*(w-r*.35),r*.52,z,r*.65,r*1.04,r*1.31,black)
      p.disc(z,r,r,r,12,rubber,.021)
      p.disc(z,r,r*.56,r*.56,8,steel,.029)
    }
    m.end(-1).rect(s*front[0],front[1],.45,.212,0xffefd7,lampDepth,LENS)
    m.end(1).rect(s*rear[0],rear[1],.17,.35,0xd2291b,lampDepth,LENS)
  }
}

export function lineBody(kind:LineKind,near:boolean){
  const m=new LineBody(kind,near)
  if(near)body(m)
  else farBody(m)
  const c=cabin(m)
  m.cutting=false
  if(kind==='bus')bus(m,c)
  else van(m,c)
  for(const door of m.spec.doors)entrance(m,c,door)
  if(near){
    for(const z of kind==='bus'?[-3.276,-.212,2.291]:[-.214]){
      m.block(0,m.s.roof+.036,z,.92,.089,.641,steel,TRIM,.023,cream)
      m.top().rect(0,z,.719,.467,0x85969a,.084,GLASS,.026)
    }
    mirrors(m)
    optics(m)
    wheels(m)
  }
  return m.finish()
}

/** У автобуса одна створка единичной ширины для всех шести экземпляров.
 * У маршрутки одна сдвижная дверь со скосом в верхней части. */
export function lineLeaf(kind:LineKind){
  const m=new Builder(kind,false),{top,color}=lineSpec[kind]
  if(kind==='bus'){
    // Уплотнители смыкаются с нахлёстом меньше миллиметра.
    m.block(0,(top+.352)/2,0,.048,top-.354,1.001,black)
    const p=new Panel(m,[1,0,0],(z,y,d)=>[.024+d,y,z])
    p.rect(0,.801,.791,.462,0x1a303d,.004)
    p.rect(0,.477,.82,.11,cream,.005)
    p.poly([[-.408,1.123],[.408,1.123],[.408,top-.082],[-.408,top-.082]],
      [0x172b38,0x172b38,0x587383,0x587383],.004,GLASS)
    p.poly([[-.408,1.505],[.408,1.746],[.408,2.493],[-.408,2.493]],
      [0x29414d,0x293f4b,0x647d89,0x526e7b],.006,GLASS)
    p.rect(.188,1.752,.039,.955,0xe4ab35,.009)
    p.rect(0,1.988,.826,.029,black,.011)
    p.rect(0,.811,.42,.074,0xa9381d,.01)
  }else{
    const half=lineSpec.van.doors[0].half-.003,width=half*2,belt=m.s.deck[1]
    m.block(0,(belt+.338)/2,0,.044,belt-.338,width,paint.base)
    const lower=new Panel(m,[1,0,0],(z,y,d)=>[.022+d,y,z])
    lower.rect(0,1.092,width,.105,blue,.009)
    lower.rect(0,1.016,width,.027,cream,.01)
    lower.rect(-.408,.856,.068,.218,black,.012)
    lower.rect(-.408,.856,.027,.169,chrome,.016)
    lower.rect(0,.456,width-.048,.092,rubber,.009)
    const taper=.045/(top-belt)+(m.w-.045-m.s.roofWidth/2)/(m.s.roof-belt-.103)
    const p=new Panel(m,[1,0,0],(z,y,d)=>[.022-taper*y+d,belt+y,z])
    p.rect(0,(top-belt)/2,width,top-belt,paint.base,0,BODY)
    pane(p,-half+.034,half-.038,.074,.805)
    for(const s of sides){
      const a=s*half
      m.face([p.at(a,0,0),p.at(a,top-belt,0),p.at(a,top-belt,-.04),p.at(a,0,-.04)],rubber,[0,0,s])
    }
    m.face([p.at(-half,0,-.04),p.at(half,0,-.04),p.at(half,top-belt,-.04),p.at(-half,top-belt,-.04)],
      0x203841,[-1,0,0])
  }
  const g=m.bake()(color)
  g.deleteAttribute('panel')
  return g
}
