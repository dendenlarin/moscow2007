import type {MetroBlock,MetroRoom} from '../world/metro.ts'
import {LIT,PLAIN,tint,type Batch,type P3,type Paint} from './batch.ts'

type Finish={floor:number; inlay:number; trim:number; lamp:number}
type Point=(u:number,v:number,h:number)=>P3
const sides=[-1,1] as const
const tau=2*Math.PI

// Низкий купол радиальной Октябрьской в пределах игрового перекрытия.
// Край последнего кольца совпадает с прямоугольником стен.
function dome(b:Batch,p:Point,l:number,w:number,h:number,lamp:number,low:boolean){
  const n=low?8:16
  const rim=(i:number,r:number,t:number)=>{
    const a=tau*i/n,x=Math.cos(a),z=Math.sin(a)
    const k=r||1/Math.max(Math.abs(x),Math.abs(z))
    return p(x*k*l,z*k*w,h-t)
  }
  for(let i=0;i<n;i++){
    const a=rim(i,.52,.06),c=rim(i+1,.52,.06),d=rim(i,.94,.226),e=rim(i+1,.94,.226)
    b.triangle(p(0,0,h),a,c,0xe9e5d6)
    b.quad(a,c,e,d,0xe5e0d2,PLAIN,1,1,0,0,0xc0baab)
    b.quad(d,e,rim(i+1,0,.226),rim(i,0,.226),0xc0baab)
  }
  // В проёмах края купола ниже соседнего перекрытия. Узкая фаска
  // замыкает просвет, не совпадая с плоскостью боковых простенков.
  for(const k of sides)b.quad(p(k*(l-.01),-w,h-.226),p(k*(l-.01),w,h-.226),
    p(k*l,w,h),p(k*l,-w,h),0x9a968a)
  const count=low?13:25
  for(let i=0;i<count;i++){
    const a=2.4*i,r=.835*Math.sqrt((i+.45)/count)
    const drop=.035+r*.116+Math.max(0,r-.52)*.28
    const [x,y,z]=p(l*r*Math.cos(a),w*r*Math.sin(a),h-drop)
    b.disk(x,y,z,.082,lamp,LIT,1,7)
  }
}

// У поперечного перехода длинная ось идёт по X, у контроля и продольных
// коридоров — по Z. Координаты пола, потолка и торцов берём из одной комнаты.
export function lobbySurfaces(b:Batch,id:string,r:MetroRoom,f:Finish,gate:MetroBlock|undefined,low:boolean){
  const {a,b:d,height:h}=r,cx=a.x,cz=(a.z+d.z)/2,length=Math.abs(d.z-a.z)
  const across=!gate&&r.half*2>length
  const l=across?r.half:length/2,w=across?length/2:r.half
  const p:Point=(u,v,t)=>[cx+(across?u:v),a.y+t,cz+(across?-v:u)]
  const flat=(left:number,right:number,near:number,far:number,t:number,c:Paint,tile=PLAIN,end?:Paint)=>
    b.quad(p(left,near,t),p(right,near,t),p(right,far,t),p(left,far,t),c,tile,1,1,0,0,end)
  const row=gate?gate.z-cz:Infinity
  const paid=id==='tretyakovskaya'&&across&&a.z===127
  const wide=id==='cheryomushki'||id==='profsoyuznaya'
  const center=wide?.29:id==='yasenevo'?.73:id==='kaluzhskaya'?.58:.49
  // Цвет пола меняется от освещённой полосы к затенённому цоколю.
  // Вставки стыкуются кромками с гранитом в той же плоскости.
  const floor=(v:number,u:number,c:Paint,top:Paint=c)=>flat(-l,l,v,u,0,c,PLAIN,top)
  const edge=tint(f.floor,.67),bright=tint(f.floor,1.14)
  if(paid||w<1.42||!gate&&l<4)floor(-w,w,f.floor)
  else{
    const stripe=gate?(wide?.23:.117):.088
    const k=w*(gate?center:.72)
    floor(-k,k,bright)
    floor(-k-stripe,-k,f.inlay)
    floor(k,k+stripe,f.inlay)
    floor(-w,-k-stripe,edge,f.floor)
    floor(k+stripe,w,f.floor,edge)
  }
  if(paid){
    // Две ветви от общего контроля к разным подходам. Координаты
    // совпадают с выходами на верхние площадки и их штатными табличками.
    for(const [x,z,c] of [[-22.6,130.9,0x8e4a36],[10.3,129.2,0x655f59]]){
      const k=Math.sign(x)*.94,y=a.y+.004
      b.strip(k,d.z,k,z+.082,y,y,.164,c)
      b.strip(k-Math.sign(k)*.082,z,x+Math.sign(k)*.082,z,y,y,.164,c)
      b.strip(x,z-.082,x,a.z,y,y,.164,c)
    }
  }
  if(!low&&gate){
    const n=Math.ceil(l*2/1.35)
    for(let i=1;i<n;i++){
      const u=l*(2*i/n-1)
      if(Math.abs(u-row)>.64&&Math.abs(u)<l-.28)
        flat(u-.008,u+.008,-w+.03,w-.03,.004,tint(f.floor,.68))
    }
  }
  if(id==='oktyabrskaya'&&gate){
    dome(b,p,l,w,h,f.lamp,low)
    return
  }
  const deck=id==='shabolovskaya'?0xbbbdbb:id==='teplystan'?0xded6c4:0xe6e1d3
  flat(-l,l,-w,w,h,deck)
  if(w<.8||l<1){
    flat(-l*.62,l*.62,-.09,.09,h-.055,f.lamp,LIT)
    return
  }
  // Одна плоскость на рассеиватель. Корпус лампы виден снизу и сбоку.
  const tube=(u:number,v:number,du:number,dv:number,drop=.087)=>{
    if(!low)flat(u-du-.036,u+du+.036,v-dv-.036,v+dv+.036,h-drop+.012,0x69716c)
    flat(u-du,u+du,v-dv,v+dv,h-drop,f.lamp,LIT)
  }
  const bowl=(u:number,v:number,radius:number,metal:number)=>{
    const [x,y,z]=p(u,v,h-.037)
    const n=low?7:radius>.6?14:10
    b.disk(x,y,z,radius,metal,PLAIN,1,n)
    if(!low&&radius>.6)b.disk(x,y-.012,z,radius*.861,0x968e78,PLAIN,1,n)
    b.disk(x,y-.022,z,radius*.692,f.lamp,LIT,1,n)
  }
  // Неглубокие рёбра перекрытия, без торцевых граней за стенами.
  const rib=(u:number,half:number,depth:number)=>{
    for(const k of sides){
      const x=u+half*k
      b.quad(p(x,-w,h-depth),p(x,w,h-depth),p(x,w,h),p(x,-w,h),0xd6d0be,PLAIN,1,1,0,0,0x8e8879)
    }
    flat(u-half,u+half,-w,w,h-depth,0xf2eddc)
  }
  if(id==='shabolovskaya'){
    // Потолок из алюминиевых профилей с купольной подсветкой.
    const n=Math.floor(w*2/(low?.71:.345))
    for(let i=1;i<n;i++){
      const v=w*(2*i/n-1)
      flat(-l,l,v-.018,v+.018,h-.011,0x676f6f)
    }
  }
  if(id==='konkovo'&&gate){
    // Верхние фаски из светлого камня поддерживают ось односвода.
    for(const k of sides){
      b.quad(p(-l,k*w,h-.39),p(l,k*w,h-.39),p(l,k*(w-.61),h-.042),
        p(-l,k*(w-.61),h-.042),0xbeb9ac,PLAIN,1,1,0,0,0xfffcf2)
      flat(-l,l,k*w-.713*k,k*w-.605*k,h-.047,f.lamp,LIT)
    }
  }
  const pitch=gate&&id==='belyaevo'?2.28:gate?3.3:4.15
  const bays=Math.max(1,Math.round(l*2/pitch)),step=2*l/bays
  const passage=!gate&&l>6
  const pairs=w>2.1&&(!passage||id==='tretyakovskaya'||id==='teplystan')
  for(let i=0;i<bays;i++){
    const u=-l+(i+.5)*step,run=Math.min(step*.394,1.77)
    const control=Math.abs(u-row)<run+.085
    if(id==='shabolovskaya'){
      bowl(u,0,.772,0xe9e9dc)
    }else if(id==='leninsky'||id==='oktyabrskaya'){
      // Ряды круглых ниш. На севере Ленинского два ряда, на юге три.
      const offsets=id==='oktyabrskaya'?[0]:a.z<0?[-.385,.385]:[-.42,0,.42]
      for(const v of offsets)bowl(u,v*w,id==='oktyabrskaya'?.355:.393,0x858378)
    }else if(id==='tretyakovskaya'){
      for(const k of sides){
        const v=w*k*.435
        if(!low)flat(u-run-.081,u+run+.081,v-.247,v+.247,h-.034,f.trim)
        tube(u,v,run,.139)
      }
    }else if(id==='belyaevo'&&gate){
      if(i&&!low&&Math.abs(u-step*.5-row)>.15)rib(u-step*.5,.087,.174)
      const north=a.z<0
      // На севере три ленты ЛТ-5, на юге один лестничный марш.
      if(Math.abs(u-row)<.224)tube(u,0,.153,1.83)
      else if(north)for(const v of [-1.89,0,1.89])tube(u,v,.124,.641)
      else tube(u,0,.153,w-.71)
    }else if(id==='kaluzhskaya'&&gate){
      if(!low&&i&&Math.abs(u-step*.5-row)>.15)rib(u-step*.5,.125,.141)
      for(const k of sides)tube(u,k*1.43,run,.215)
    }else if(id==='novoyasenevskaya'&&gate){
      if(i&&Math.abs(u-step*.5-row)>.15)rib(u-step*.5,.104,.18)
      tube(u,0,.163,Math.abs(u-row)<.22?1.83:w*.745)
    }else if(id==='yasenevo'&&gate){
      // Два световых пятна между поперечными кессонами.
      if(i&&!low&&Math.abs(u-step*.5-row)>.15)rib(u-step*.5,.126,.133)
      for(const k of sides)bowl(u,k*1.49,.548,0xb4a971)
    }else if(id==='profsoyuznaya'||id==='konkovo'||id==='belyaevo'){
      if(!control||!gate)tube(u,0,.127,Math.min(w*.71,1.96))
      else tube(u,0,.127,1.76)
    }else if(id==='cheryomushki'||id==='kaluzhskaya'){
      // Поперечные двойные секции.
      for(const k of sides)tube(u+k*step*.107,0,.083,Math.min(w*.688,1.88))
    }else{
      const offset=pairs?(id==='teplystan'?.44:.37)*w:0
      if(!low&&gate&&i===0)for(const k of sides){
        const v=w*k*.78
        flat(-l,l,v-.061,v+.061,h-.049,f.trim)
      }
      tube(u,offset,run,.121)
      if(pairs)tube(u,-offset,run,.121)
    }
  }
}
