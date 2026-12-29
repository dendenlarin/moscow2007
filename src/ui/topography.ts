import {clamp} from '../math.ts'
import {FACET,elevation,relief,type Relief} from '../world/relief.ts'

type Context=CanvasRenderingContext2D
const palette=[[31,67,78],[42,86,80],[80,104,75],[134,115,75],[159,100,66],[182,132,90],[207,180,144]]
let sheet:HTMLCanvasElement|undefined

/** Теневая отмывка. Солнечный свет сверху слева. Размер ограничен
 * исходной сеткой, текстура создаётся при первом включении слоя. */
function hillshade(dem:Relief){
  const c=document.createElement('canvas'),h=dem.samples
  const w=c.width=dem.meta.cols,n=c.height=dem.meta.rows
  const ctx=c.getContext('2d',{alpha:false})!
  const image=ctx.createImageData(w,n),pixels=image.data
  const colors=new Uint8Array(1800*3)
  for(let i=0;i<1800;i++){
    const t=Math.min(palette.length-1.001,i/270),f=Math.floor(t)
    for(let k=0;k<3;k++)colors[i*3+k]=palette[f][k]*(1-(t-f))+palette[f+1][k]*(t-f)
  }
  for(let i=0;i<h.length;i++){
    const k=3*clamp(h[i]-1000,0,1799)
    const v=i>w&&i<h.length-w?1+clamp((h[i+1]-h[i-1]+h[i+w]-h[i-w])*.006,-.4,.39):1
    pixels[i*4]=colors[k]*v
    pixels[i*4+1]=colors[k+1]*v
    pixels[i*4+2]=colors[k+2]*v
    pixels[i*4+3]=255
  }
  ctx.putImageData(image,0,0)
  return c
}

export function paintRelief(ctx:Context,l:number,t:number,r:number,b:number,scale:number){
  const dem=relief
  if(!dem)return
  sheet??=hillshade(dem)
  const {step,x,z,cols,rows}=dem.meta
  ctx.drawImage(sheet,x-step/2,z-step/2,step*cols,step*rows)
  if(scale<.085)return
  const delta=scale>.87?2:scale>.28?5:10
  const size=scale>.19?FACET:2*FACET
  const line=(px:number,pz:number,a:number,y:number,d:number,side:number)=>{
    const hi=Math.max(a,y,d),lo=Math.min(a,y,d)
    for(let n=(Math.floor(lo/delta)+1)*delta;n<=hi;n+=delta){
      let u=0,v=0,q=0,s=0
      const edgeA=(a<n)!==(y<n),edgeB=(y<n)!==(d<n)
      if(edgeA)u=(n-a)/(y-a)
      else u=v=(n-a)/(d-a)
      if(edgeB){q=1;s=(n-y)/(d-y)}
      else q=s=(n-a)/(d-a)
      ctx.moveTo(px+size*(side?u:v),pz+size*(side?v:u))
      ctx.lineTo(px+size*(side?q:s),pz+size*(side?s:q))
    }
  }
  ctx.beginPath()
  for(let v=Math.floor(t/size)*size;v<b;v+=size){
    const x0=Math.floor(l/size)*size
    let a=elevation(x0,v),c=elevation(x0,v+size)
    for(let u=x0;u<r;u+=size){
      const mid=elevation(u+size,v),end=elevation(u+size,v+size)
      line(u,v,a,mid,end,1)
      line(u,v,a,c,end,0)
      a=mid;c=end
    }
  }
  ctx.strokeStyle='#ffecb950'
  ctx.lineWidth=.85/scale
  ctx.stroke()
}

export function probeHeight(x:number,z:number){
  return relief?.water(x,z)||elevation(x,z)
}
