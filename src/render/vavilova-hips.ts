import {area} from '../math.ts'
import {HOUSE,type Feature} from '../world/tiles.ts'
import {METAL,type Batch,type P3} from './batch.ts'

// Вавилова у Губкина. Во всех трёх профилях roof=2 (hipped).
// Дополнительные вершины отмечают ниши, поворот крыла и точки входов.
// Их нельзя отбрасывать в расчёте плана дома ради прямоугольной крыши.
const plans=[
  {way:30415075,no:'37',x:-3248.25,z:6100.8,height:7.9,
    p:[-3247.8,6082.7,-3240.1,6090.4,-3222.9,6107.6,-3232.8,6117.5,-3238.9,6111.4,
      -3250,6100.2,-3255.4,6105.5,-3252.7,6108.2,-3263.3,6118.9,-3273.6,6108.6]},
  {way:36455503,no:'39',x:-3264.8,z:6152.6,height:11.5,
    p:[-3257.5,6134.1,-3246.2,6145.1,-3271.7,6171.1,-3283.4,6159.7,-3276.3,6152.5,
      -3274.5,6154.2,-3262.7,6142.1,-3264.1,6140.8]},
  {way:36455507,no:'41/5',x:-3320.9,z:6181.75,height:8.2,
    p:[-3329.6,6165.1,-3337.6,6173.1,-3332.9,6177.8,-3321.5,6189.2,-3312.3,6198.4,-3304.2,6190.4]}
]

export function vavilovaHip(b:Batch,f:Feature){
  const h=f.house
  if(h?.roof!==2||h.street!=='улица Вавилова'||f.kind!==HOUSE||f.volumes||f.arcade||f.holes)return false
  const site=plans.find(o=>o.no===h.no&&f.seed===(o.way&65535))
  if(!site||h.levels!==(site.no==='39'?3:2)||Math.abs(f.height-site.height)>.05||
    Math.hypot(f.x-site.x,f.z-site.z)>.1||f.p.length!==site.p.length||
    !site.p.every((v,i)=>Math.abs(f.p[i]-v)<.05))return false

  const y=f.height,p=f.p,point=(i:number):P3=>[p[2*i],y,p[2*i+1]]
  const width=site.no==='37'?Math.hypot(p[4]-p[6],p[5]-p[7]):Math.hypot(p[0]-p[2],p[1]-p[3])
  // Относительный подъём как у обычной вальмы в buildings.ts.
  const top=y+width*.18
  const mid=(i:number,j:number):P3=>[(p[2*i]+p[2*j])/2,top,(p[2*i+1]+p[2*j+1])/2]
  const end=(i:number,j:number,k:number):P3=>{
    const [x,,z]=mid(i,j),dx=p[2*k]-p[2*i],dz=p[2*k+1]-p[2*i+1]
    const t=.5*width/Math.hypot(dx,dz)
    return [x+t*dx,top,z+t*dz]
  }
  let ridge:P3[]
  if(site.no==='37'){
    const bend=mid(0,5),a=end(2,3,0),c=end(9,8,0)
    ridge=[bend,bend,a,a,a,bend,c,c,c,c]
  }else if(site.no==='39'){
    const a=end(0,1,7),c=end(3,2,4)
    ridge=[a,a,c,c,c,c,a,a]
  }else{
    const a=end(0,1,5),c=end(5,4,0)
    ridge=[a,a,a,c,c,c]
  }
  const reverse=area(p)<0,paint=h.cover||0x81827f
  for(let i=0,j=ridge.length-1;i<ridge.length;j=i++){
    const u=reverse?j:i,v=reverse?i:j,a=point(u),c=point(v)
    const length=Math.hypot(c[0]-a[0],c[2]-a[2])/7
    if(ridge[u]===ridge[v])b.triangle(a,c,ridge[u],paint,METAL,length,1)
    else b.quad(a,c,ridge[v],ridge[u],paint,METAL,length,1)
  }
  return true
}
