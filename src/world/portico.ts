/** Въезд с Тверской улицы в Леонтьевский переулок.
 * Свод стоит под небольшим углом к фасаду. У двух проёмов для
 * пешеходов своя высота. Коллизия и облицовка используют одни опоры. */
export const portico={x:-747.43,z:-1374.32,turn:2.17,side:5.38,inner:4.54,
  end:8.83,front:.87,back:-15.15,skew:.137,spring:7.96,top:35.54}
export const gnezdnik={x:-866.8,z:-1549.8,turn:2.1856,inner:4.39,end:4.7,front:.19,back:-14.76,
  skew:.2424,spring:6.14,top:28.2}

export const georgiev={x:-408.5,z:-910,turn:-.966,inner:5.54,end:5.68,front:.87,back:-15.77,
  skew:.0107,spring:6.42,top:28}
export const savvin={x:-547.5,z:-1144.3,turn:-1.07,inner:3.26,end:3.38,front:.83,back:-14.35,
  skew:.0045,spring:5.01,top:29.9}
const arches=[portico,gnezdnik,georgiev,savvin]

export function passageAt(x:number,z:number,r=0){
  if(x> -353+r||x< -907-r||z> -868+r||z< -1590-r)return
  for(const a of arches){
    const c=Math.cos(a.turn),s=Math.sin(a.turn)
    const u=x-a.x,v=z-a.z,depth=u*s+v*c
    if(depth>=a.back-r&&depth<=a.front+r&&Math.abs(u*c-v*s-depth*a.skew)<a.end+r)return a
  }
}
export const inPassage=(x:number,z:number,r=0)=>!!passageAt(x,z,r)
const a=portico,c=Math.cos(a.turn),s=Math.sin(a.turn)
export const piers=[-1,1].map(side=>{
  const p=[]
  const edge=a.side*2-a.inner
  for(const [x,z] of [[a.inner,a.front],[edge,a.front],[edge,a.back],[a.inner,a.back]]){
    const u=x*side+z*a.skew
    p.push(a.x+u*c+z*s,a.z-u*s+z*c)
  }
  return new Float32Array(p)
})
