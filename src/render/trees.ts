import {randomSequence,TAU} from '../math.ts'
import {BARK,Batch,GRAIN,PLAIN,type P3,tint} from './batch.ts'
import type {Plant} from './streets.ts'

const palettes=[0xabb484,0xd3c891,0x9cad88,0xb6b97e,0xc3ac78,0x8eaf91,0xacc98c,0xddd0a4]
const bark=[0x57432f,0xe3dece,0x685a43,0x46392e]
const evergreen=0x5b826e
const hedge=[0x7d996a,0x7eaa74,0x9eab7b,0x8aaf6d]

/** Крупные ветви и ствол сделаны объёмными. У коротких побегов своя
 * ориентация, яркость листьев и нормаль. Геометрия входит в пакет ячейки. */
function stem(b:Batch,{x,z,seed}:Plant,r:number,h:number,start:number,species:number,detail:boolean){
  const n=detail?6:4,c=bark[species],dx=Math.cos(start)*r*.067,dz=Math.sin(start)*r*.067
  if(!detail){
    const p=(i:number,top:boolean):P3=>{
      const t=start+TAU*i/n
      return [x+Math.cos(t)*r*(top?.59:1)+(top?dx:0),top?h:-.28,z+Math.sin(t)*r*(top?.59:1)+(top?dz:0)]
    }
    for(let i=0;i<n;i++)b.quad(p(i+1,false),p(i,false),p(i,true),p(i+1,true),tint(c,i%2?.54:.64),GRAIN,.37,4.6,i,0,c)
    return
  }

  // Отдельная последовательность сохраняет форму кроны. U идёт по обхвату
  // в метрах со своим смещением для дерева, знак отличает берёзу. V от земли.
  const rnd=randomSequence(seed^0x3da74),offset=1+64*rnd(),other=3+Math.floor(3*rnd())
  const lower=tint(c,.59)
  let prevFoot=0
  for(let i=0;i<=n;i++){
    const t=start+TAU*i/n,cs=Math.cos(t),sn=Math.sin(t)
    const u=(offset+i*r)*(species===1?-1:1)
    const root=r>.14&&(i===1||i===other)
    const foot=b.size
    // Утолщаем только две несмежные кромки до первого изгиба у земли.
    // На каждой добавляется по одному треугольнику с обеих сторон.
    if(root){
      const reach=r*(1.24+.17*rnd())
      b.put([x+cs*reach,-.28,z+sn*reach],lower,cs,.16,sn,BARK,u,-.28)
    }
    const side=b.size,y=root?r*(1.75+1.55*rnd()):-.28
    const f=(y+.28)/(h+.28),rad=r*(1-.41*f)
    b.put([x+cs*rad+dx*f,y,z+sn*rad+dz*f],root?tint(c,.59+.41*f):lower,cs,.035,sn,BARK,u,y)
    b.put([x+cs*r*.59+dx,h,z+sn*r*.59+dz],c,cs,.025,sn,BARK,u,h)
    if(i){
      const prev=foot-2
      if(prevFoot!==prev)b.index.push(foot,prevFoot,prev)
      if(root)b.index.push(foot,prev,side)
      b.index.push(side,prev,prev+1,side,prev+1,side+1)
    }
    prevFoot=foot
  }
  // Ветвь с изгибом уходит в листву острым концом. Два треугольных
  // сечения делят вершины между гранями, включая освещение изгиба.
  const twig=species===1?0x655141:tint(c,.57)
  for(let i=0;i<3;i++){
    const t=start+TAU*i/3+(rnd()-.5)*.49,cs=Math.cos(t),sn=Math.sin(t)
    const y=h*(.45+i*.101+rnd()*.068),height=h*(1.15+.22*rnd())-y
    const reach=h*(.245+.136*rnd()),bend=h*(rnd()-.5)*.108
    const k=b.size
    for(let j=0;j<3;j++){
      const a=t+TAU*j/3,u=Math.cos(a),v=Math.sin(a)
      b.put([x+u*r*.43,y,z+v*r*.43],lower,u,0,v,GRAIN,j*.13,0)
      b.put([x+cs*reach*.66+u*r*.216,y+height*.48,z+sn*reach*.66+v*r*.216],
        twig,u,0,v,GRAIN,j*.13,height*.55)
    }
    b.put([x+cs*reach-sn*bend,y+height,z+sn*reach+cs*bend],twig,0,1,0,GRAIN,.13,height)
    for(let j=0;j<3;j++){
      const a=k+j*2,q=k+((j+1)%3)*2
      b.index.push(q,a,a+1,q,a+1,q+1,q+1,a+1,k+6)
    }
  }
}

function bough(b:Batch,x:number,y:number,z:number,r:number,h:number,angle:number,tilt:number,tone:number){
  const u=Math.cos(angle),v=Math.sin(angle)
  const p=(s:number,t:number):P3=>[x+u*r*s-v*tilt*t,y+h*t,z+v*r*s+u*tilt*t]
  const k=b.size
  b.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),tint(tone,.53),PLAIN,.49,.977,.004,.012,tint(tone,1.29))
  for(let j=0;j<4;j++){
    const n=3*(k+j),s=j===1||j===2?1:-1
    b.normal[n]=u*s*.34-v*.37
    b.normal[n+1]=.865
    b.normal[n+2]=v*s*.34+u*.37
  }
}

export function tree(stems:Batch,leaves:Batch,plant:Plant,detail=true){
  const {x,z,r,seed,type}=plant
  const rnd=randomSequence(seed),start=rnd()*TAU
  if(type===8){
    const c=hedge[Math.floor(rnd()*hedge.length)]
    for(let i=0;i<3;i++)bough(leaves,x,r*.64,z,r*(.83+.28*rnd()),r*.89,start+i*Math.PI/3,r*.24,c)
    return
  }
  if(plant.pavingAngle!==undefined){
    // Посадочная лунка и каменная рамка на замощённом тротуаре.
    // Дерево стоит вертикально, обе кромки следуют уклону под ним.
    const level=stems.level
    stems.level=null
    const u=Math.sin(plant.pavingAngle),v=-Math.cos(plant.pavingAngle)
    const s=.73+seed%5*.034
    stems.strip(x-u*s,z-v*s,x+u*s,z+v*s,.044,.044,s*2,0x928475,GRAIN,.5,.5)
    const a=s-.09
    stems.strip(x-u*a,z-v*a,x+u*a,z+v*a,.051,.051,a*2,seed%2?0x594731:0x493d32,GRAIN,.23,.23)
    stems.level=level
  }
  if(type===7){
    // Старая сосна. Ствол голый до середины, крона из отдельных лап.
    const h=r*3.2,u=Math.cos(start)*r,v=Math.sin(start)*r
    const trunk:[number,number][]=[[0,0],[.34,.05],[.62,.02],[.93,.08]]
    for(let i=1;i<trunk.length;i++){
      const [y,s]=trunk[i-1],[t,q]=trunk[i]
      stems.beam([x+u*s,y*h,z+v*s],[x+u*q,t*h,z+v*q],r*(.1-.022*i),i===1?0x5d4a3c:0x8a5f42)
    }
    for(let i=0;i<9;i++){
      const y=h*(.42+i*.062),a=start+i*2.4,l=r*(.82-Math.abs(i-3)*.075)*(.8+rnd()*.3),c=Math.cos(a),e=Math.sin(a)
      stems.beam([x+u*.04,y,z+v*.04],[x+c*l*.7,y+h*.035,z+e*l*.7],r*.026,0x7b573f)
      for(let k=0;k<2;k++)bough(leaves,x+c*l*.6,y+h*.01,z+e*l*.6,r*(.4+rnd()*.12),h*.085,a+k*1.5,.14,evergreen)
    }
    bough(leaves,x+u*.08,h*.93,z+v*.08,r*.42,h*.09,start,.12,evergreen)
    return
  }
  const conifer=type===4,roll=rnd()
  const species=type?[0,1,2,0,2,3][type]??0:roll<.27?0:roll<.47?1:roll<.81?2:3
  const poplar=type===2||species===2&&seed%5===0
  const wide=poplar?.73:species===1?.93:1.276
  const h=r*(poplar?3.77:conifer?3.23:2.41+rnd()*.69)
  const w=r*wide*(.9+rnd()*.18)
  const color=palettes[Math.floor(rnd()*palettes.length)]
  const lift=h*(species===1?.332:.393)
  stem(stems,plant,Math.min(.33,r*(species===1?.043:.064)),lift,start,species,detail)
  if(conifer){
    for(let i=0;i<4;i++){
      const y=h*(.295+i*.166)
      for(let j=0;j<3;j++)bough(leaves,x,y,z,w*(.91-.17*i),h*.195,start+j*Math.PI/3+i,.12,evergreen)
    }
    return
  }
  if(type===6){
    // Плакучая ива. За длинными зелёными прядями видны развилки ствола.
    for(let i=0;i<13;i++){
      const a=start+TAU*i/13,rad=w*(.63+rnd()*.22)
      const u=Math.cos(a)*rad,v=Math.sin(a)*rad
      const top=h*(.69+rnd()*.17),drop=h*(.23+rnd()*.114)
      if(i%3===0)stems.beam([x,lift*.76,z],[x+u*.88,top*.87,z+v*.88],.113,0x695338)
      bough(leaves,x+u,top-drop,z+v,r*.43,drop,a+Math.PI*.5,w*.119,i%3?0xbccc8c:0xa6c682)
      bough(leaves,x+u*1.14,top-drop*1.57,z+v*1.14,r*.263,drop*1.07,a+1.23,w*.065,0xa6b678)
    }
  }
  const n=detail?3:2
  // Текстура включает развилку ветвей, нижнюю часть ствола рисует отдельное тело.
  const crop=species===1?.164:species===2?.138:.183
  for(let i=0;i<n;i++){
    const a=start+i*Math.PI/n,cs=Math.cos(a),sn=Math.sin(a)
    const u=.5+(species%2)*.25+.002,v=(species<2?.5:0)+.009
    const k=leaves.size
    const top=h*(.951+.072*rnd())
    const shift=(species===1?-.076:0)*w
    leaves.quad([x+cs*(shift-w),crop*top,z+sn*(shift-w)],[x+cs*(shift+w),crop*top,z+sn*(shift+w)],
      [x+cs*(shift+w),top,z+sn*(shift+w)],[x+cs*(shift-w),top,z+sn*(shift-w)],
      0x918d80,PLAIN,.246,.485*(1-crop),u,v+.485*crop,tint(color,1.57))
    for(let j=0;j<4;j++){
      const sign=j===1||j===2?1:-1,ix=(k+j)*3
      leaves.normal[ix]=cs*sign*.46
      leaves.normal[ix+1]=.89
      leaves.normal[ix+2]=sn*sign*.46
    }
  }
  if(detail&&species!==1)for(let i=0;i<3;i++){
    const a=start+TAU*i/3+.21,rad=w*(.38+rnd()*.23)
    const y=h*(.496+rnd()*.27)
    bough(leaves,x+Math.cos(a)*rad,y,z+Math.sin(a)*rad,w*(.39+rnd()*.18),h*.183,
      a+Math.PI*.5+rnd()*.69,w*(.132+rnd()*.23),color)
  }
  // Наклонный верх кроны виден и в высокой камере.
  if(species===1)bough(leaves,x,h*.631,z,w*.387,h*.065,start,w*.35,color)
  else bough(leaves,x,h*.796,z,w*.728,h*.097,start,w*.691,color)
}
