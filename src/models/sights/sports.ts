import {Model, TAU, type Point} from './geometry.ts'

const cladding=0xd3c2a4,light=0xeeddb7,limestone=0xcbbaa4,wall=0xc4b099
const cornice=0x9b8b73,stone=0x81776d,glass=0x51666e,sky=0x889da7
const slateColor=0x434b52
const dark=0x2a373b,rim=0xaaa998,brass=0xc89b49,flag=0x54a7bc,white=0xeae3d8

function glassBay(f:Model,x:number,y:number,w:number,h:number,n:number){
  f.panel(x,y,.032,w,h,glass)
  for(let i=0;i<n;i++){
    const u=x+w*((i+.5)/n-.5)
    f.panel(u,y+.1,.061,w/n-.13,h*.37,dark)
    f.panel(u,y+h*.63,.061,w/n-.13,h*.36,i===1?sky:0x70858b)
    f.panel(u+w/(2*n),y,.08,.113,h,rim)
  }
  for(const a of [.38,.625,.87])f.panel(x,y+h*a,.093,w,.116,rim)
}

function stair(f:Model,x:number,y:number,z:number,w:number,h:number,d:number){
  const n=Math.max(2,Math.round(h/.186))
  for(let i=0;i<n;i++)f.box(x,y,z+d*((i+.5)/n-.5),w,h*(1-i/n),d/n+.008,limestone,cladding)
  for(const s of [-1,1]){
    const a=x+s*(w/2-.16)
    f.beam([a,y+h+.92,z-d/2],[a,y+1,z+d/2],.145,stone)
    for(let i=0;i<5;i++)f.box(a,y+h*(1-i/4),z+d*(i/4-.5),.11,1,.11,cornice)
  }
}

export function sportsPalace(){
  const m=new Model()
  m.box(0,-3,0,140,4,87,stone)
  m.box(0,1,0,140,18.75,87,wall)
  m.box(0,19.74,0,140.9,.26,87.9,stone)
  m.box(0,20,0,141.36,.44,88.36,cladding,stone)
  // Низкий выпуклый свод спортзала скрыт за каменным аттиком.
  const path=(i:number,x:number):Point=>[x,20.54+4.4*Math.sin(i*Math.PI/14),73*(i/14-.5)]
  for(let i=0;i<14;i++){
    m.face(0xaaa385,path(i,-61),path(i+1,-61),path(i+1,61),path(i,61))
    for(const s of [-1,1]){
      const x=61*s
      m.face(0x847959,[x,20.28,path(i,0)[2]],path(i,x),path(i+1,x),[x,20.28,path(i+1,0)[2]])
    }
  }
  m.walls(140,87,(f,w,k)=>{
    const main=k%2===0,n=main?19:12,step=w/n
    for(let j=0;j<18;j++)f.panel(0,1.3+j*1.031,.02,w,.057,cornice)
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*step
      const cell=f.at(x,0,.19)
      const width=step*.68
      cell.box(0,.71,-.18,width+.42,15.46,.32,stone)
      glassBay(cell,0,1.04,width,14.95,3)
      cell.panel(0,6.12,.18,width+.16,1.47,brass)
      cell.panel(0,6.35,.2,width-.47,.98,0xb47c34)
      cell.arc(0,6.85,.23,.49,.35,0x76512d,10,0,TAU)
      cell.box(-step/2,1,-.04,step*.18,16.62,.65,limestone)
      cell.box(-step/2,16.02,.16,.43,.48,.28,cornice)
      if(i%2===0)cell.cyl(0,20,.02,.055,2.7,rim,5)
      if(!main||Math.abs(x)>19)continue
      cell.box(0,.2,.17,width,4.7,.7,dark)
      cell.panel(0,2.09,.55,width,.12,brass)
      cell.panel(0,4,.55,width,.78,glass)
      for(let j=-1;j<=1;j++)cell.panel(1.43*j,.86,.585,.13,3.46,rim)
    }
    if(main){
      f.box(0,5.08,1.8,37.25,.36,4.92,stone,limestone)
      stair(f,0,-.55,3.2,38,1.55,4.6)
    }
  })
  return m.finish('Дворец спорта')
}

export function minorArena(){
  const m=new Model()
  m.box(0,-4,0,141,7.63,81,limestone)
  m.box(0,3.58,0,142,.59,82,light)
  m.box(0,4.15,0,135,12.17,75,glass)
  m.box(0,16.14,0,143,1.07,83,light)
  m.box(0,17.2,0,141,1.66,81,stone)
  m.box(0,18.77,0,138,.42,78,rim)
  m.taper(0,19.15,0,135,2.72,74,119,53,0xa69b88,0x817769)
  m.walls(135,75,(f,w,k)=>{
    const n=k%2?10:17,step=w/n
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*step
      glassBay(f,x,4.32,step-.16,11.31,4)
      f.box(x-step*.5,4.07,2.63,1.04,12.19,1.34,cladding)
      f.box(x-step*.5,15.47,2.63,1.34,.74,1.59,white)
      f.box(x,.46,3.01,step*.68,2.99,.23,glass)
      f.panel(x,.63,3.16,step*.54,2.57,dark)
      f.panel(x,17.37,3.05,step-.24,.88,glass)
      if(i%2===0){
        f.box(x,17.2,3.42,.09,4.94,.09,stone)
        f.panel(x+.48,19.66,3.43,1,2.56,flag)
      }
    }
    if(k%2===0)for(const s of [-1,1])stair(f,s*37,-.63,6.93,15.3,4.81,8.17)
    f.box(0,18.27,3.21,w+5.9,.28,.63,cladding)
  })
  return m.finish('Малая спортивная арена')
}

export function druzhba(){
  const m=new Model()
  const n=28
  const p=(i:number,r:number,y:number):Point=>{
    const a=TAU*i/n
    // Переход от плавно скруглённого основания к почти квадратному своду.
    const u=Math.sin(a),v=Math.cos(a),e=y>17?6:3.45
    const radius=r/(Math.abs(u)**e+Math.abs(v)**e)**(1/e)
    return [u*radius,y,v*radius]
  }
  m.cyl(0,-1.7,0,40.5,2.38,stone,56)
  m.cyl(0,.61,0,38.5,4.36,glass,56)
  m.lathe(0,0,[[3.4,41],[4.5,44],[4.74,44.22],[5.16,40]],56,cladding)
  for(let i=0;i<n;i++){
    const a=p(i,39,4.93),b=p(i+1,39,4.93),c=p(i+.5,24,18.42)
    m.face(glass,a,b,c)
    const lerp=(a:Point,b:Point,k:number):Point=>[a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1]),a[2]+k*(b[2]-a[2])]
    for(let row=1;row<=7;row++)m.beam(lerp(a,c,row/8),lerp(b,c,row/8),.12,rim)
    for(let j=1;j<=3;j++)m.beam(lerp(a,b,j*.25),c,.115,slateColor)
    const foot=p(i,40.9,.26),ridge=p(i,39.8,7.17),peak=p(i,24.5,19.73)
    const before=p(i-.5,24,18.42)
    m.face(0xc3bfb3,a,ridge,peak)
    m.face(0xebe4da,a,peak,before)
    m.face(0xaaa79c,a,c,ridge)
    m.face(0xdcdad0,ridge,c,peak)
    m.face(0xccc6bc,before,peak,[0,22.17,0])
    m.face(0xe4e1d6,peak,c,[0,22.17,0])
    m.beam(foot,ridge,.85,0xb7b2aa,1.3)
    m.beam(ridge,peak,.39,0xd4cdc1)
    if(i%7===0){
      const f=m.at(0,0,0,i*TAU/n)
      f.box(0,3.83,43.04,18,.45,8.52,stone)
      stair(f,0,-.17,49,9.23,4.35,8.6)
    }
  }
  m.lathe(0,0,[[21.39,4.64],[22.08,4.64],[22.44,4.5]],16,glass)
  return m.finish('Универсальный спортивный зал «Дружба»')
}

export function swimmingPool(){
  const m=new Model()
  const pool=0x5ca7bd
  m.box(0,-1.72,0,114.6,2.52,80.34,wall,0xceb787)
  // Большая ванна и прыжковая площадка с вышкой.
  for(const [x,w] of [[-13,50],[28,22]]){
    m.box(x,.8,0,w+1.6,.15,26.8,white)
    m.box(x,.95,0,w,.04,25,pool)
    if(w===50)for(let k=-4;k<=4;k++){
      m.box(x,1,2.5*k,w,.067,.14,k%2?white:0x224d82)
      for(const s of [-1,1])m.box(x+s*22.48,1.077,2.5*k,5,.078,.16,0xbd5030)
    }
    for(const s of [-1,1]){
      m.box(x+s*(w/2+.24),1,0,.2,.17,25,slateColor)
    }
  }
  m.box(40,.81,0,2.38,10.36,3.65,light)
  for(let i=0;i<3;i++){
    const y=4.11+i*3.4
    m.box(37.56,y,0,5.78,.44,3.84,light)
    for(const s of [-1,1]){
      m.box(37.47,y+1.41,s*1.83,5.67,.092,.092,rim)
      m.box(34.84,y+.42,s*1.83,.083,1,.083,rim)
    }
  }
  for(const s of [-1,1]){
    const f=m.at(0,0,39.78*s,s<0?Math.PI:0)
    f.box(0,.22,-3.39,109.48,12.58,5.34,stone)
    for(let j=-9;j<=9;j++){
      f.box(5.83*j,.24,-.33,1.12,12.6,1.31,cladding)
      f.panel(5.83*j,.71,.37,1.56,1.21,light)
    }
    f.box(0,3.32,-1,110,.48,2.76,light)
    f.box(0,12.69,-2,111,.53,5.31,cladding)
    for(let k=0;k<18;k++){
      f.box(0,.72,-6.61-k*1.01,105,11.38-k*.605,1.02,wall,k%6===0?0xc2b0a1:0x405e72)
    }
    for(const sign of [-1,1]){
      const x=sign*53.47
      f.beam([x,12.87,-5.24],[x,1.56,-24.76],1.3,cladding)
      f.box(sign*37,12.96,-3.45,17.4,2.36,4.76,sky)
      f.box(sign*37,15.28,-3.45,18.25,.25,5.65,stone)
    }
    f.box(0,12.6,-4.65,22.5,3.89,5,glass)
    f.box(0,16.33,-4.65,23.96,.29,5.72,white)
    const g=m.at(s*55,0,0,s*Math.PI/2)
    g.box(0,.61,0,38,3.9,3.6,wall)
    g.box(0,4.41,0,38.7,.26,4.26,light)
    for(let n=-4;n<=4;n++)g.panel(n*3.91,1.46,1.82,1.77,1.97,dark)
    g.box(0,4.59,0,13.13,4.45,3.93,sky)
    g.box(0,8.98,0,13.41,.4,4.35,stone)
  }
  return m.finish('Открытый плавательный бассейн')
}
