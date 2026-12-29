import type {Feature} from '../world/tiles.ts'
import {CURRENT} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {Batch,GRAIN,LIT,METAL,SLABS} from './batch.ts'
import type {Address} from './plates.ts'

const pole=0x9b9f94,cream=0xe7dcbf,iron=0x535553,blue=0x1d4e6c,glass=0x233d47
const panels=[0xdecb98,0xb4ac88,0xc0ad8e,0xe8cda1]
const retail=[
  ['ОБУВЬ','#842b25',0x973b27],['КОЖГАЛАНТЕРЕЯ','#1b5649',0x236457],
  ['ОДЕЖДА','#3e497b',0x3c517a],['ДЖИНСЫ','#25476e',0x1c5780],
  ['ЧАСЫ','#883225',0x9e3931],['СУМКИ','#84612b',0xac7133],
  ['ТКАНИ','#356147',0x367556],['ТРИКОТАЖ','#714151',0x944755],
  ['ОПТИКА','#27598b',0x225f91],['КОСМЕТИКА','#724365',0x994663],
  ['КНИГИ','#1a5861',0x266964],['ПРОДУКТЫ','#9d3e2f',0xb4452b]
] as const
function groundAt(a:Elevation,x:number){
  const [u,,v]=a.pt(x,0,0)
  return ground(u,v)-a.b.level!
}

function awning(a:Elevation,w:number,y:number,color:number,stripes:boolean){
  const n=stripes?9:1
  const p=(u:number,z:number)=>a.pt((u/n-.5)*w,y-.44*z,.22+z*1.41)
  for(let i=0;i<n;i++){
    const c=i%2?cream:color
    a.b.quad(p(i,1),p(i+1,1),p(i+1,0),p(i,0),c)
    a.b.quad(p(i,0),p(i+1,0),p(i+1,1),p(i,1),c)
    a.panel(((i+.5)/n-.5)*w,y-.6,1.63,w/n,.16,c)
  }
  for(const s of [-1,1]){
    const x=s*(w/2-.08)
    a.beam(x,y-.88,.17,x,y-.48,1.58,.054,iron)
  }
}

/** Ряды вдоль улицы и у выхода из метро. Полки и пороги каждой
 * секции идут от местного тротуара, даже на двухметровом перепаде. */
function stalls(b:Batch,f:Feature,plates?:Address[]){
  shell(b,f,0xb1a488,0x59645f,0x778484,METAL,2)
  eachWall(b,f.p,(a,w)=>{
    const main=a.turn>2.2&&a.turn<2.4
    const end=a.turn>.62&&a.turn<.9&&f.seed===18364
    const street=main||end
    const n=Math.max(1,Math.round(w/(street?4.65:9.6))),t=w/n
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*t,y=groundAt(a,x)
      const p=a.at(x,0)
      const seed=i+f.seed,entry=main&&n>=7&&i%13===Math.floor(n/2)%13
      const [text,bg,c]=retail[seed*7%retail.length]
      if(!street){
        p.panel(0,y-.44,.023,t-.07,1.03,0x716b5d)
        if(plates&&w>20){
          p.panel(0,y+.61,.031,t-.2,Math.max(1.37,f.height-y-.94),panels[seed%4],METAL,3,1)
          if(i%3===0)p.panel(0,y,.045,2.38,2.2,0x717977,METAL,1,1)
          else p.panel(0,y+1.6,.049,3.83,.48,0x413b30)
        }
        continue
      }
      p.panel(0,y-.61,.034,t,3.92,entry?blue:panels[seed%4])
      p.panel(0,y+.22,.044,t-.38,2.24,glass)
      p.panel(0,y+2.5,.07,t,.83,c)
      if(!plates)continue
      p.box(0,y-.36,.34,t,.57,.97,0x787263,0xb4ae9a)
      p.box(-t*.5,y-.23,.16,.13,3.57,.26,0x897d6a)
      if(entry){
        p.glass(0,y+.23,.071,t-.48,2.32,4,1,0x212a2d)
        p.ledge(0,y+3.07,.91,t+.11,.17,1.95,blue)
        for(const s of [-1,1]){
          p.box(s*(t*.5-.16),y-.3,1.66,.19,3.4,.21,blue)
          p.panel(s*.26,y+1.11,.101,.082,.64,cream)
        }
        p.box(0,y+3.16,1.7,t+.12,1.12,.34,0x15435c)
        p.sign(plates,0,y+3.26,1.895,t-.03,.89,'Т И А С','#15435c','#ffebb1')
        p.panel(0,y+2.94,1.65,t-.21,.096,0xffddaa,LIT)
        continue
      }
      if(seed%11===1){
        p.panel(0,y+.23,.073,t-.38,2.31,0xb3b4a4,METAL,3,2)
        for(let j=0;j<9;j++)p.panel(0,y+.28+j*.253,.085,t-.38,.052,0x777e79)
      }else{
        const s=i%2?1:-1
        p.display(-.59*s,y+.41,.072,t-1.6,1.97,(seed*5+Math.floor(i/4))%16)
        p.box(s*(t*.5-.73),y+.21,.066,1.17,2.29,.073,iron)
        p.glass(s*(t*.5-.73),y+.32,.114,.99,2.06,1)
        p.panel(s*(t*.5-1.08),y+1.08,.14,.071,.42,cream)
        if(seed%3===2)p.panel(-.59*s,y+.71,.087,t-1.64,.071,cream)
      }
      if(seed%3!==1)awning(p,t-.08,y+2.74,c,seed%5===0)
      else p.ledge(0,y+2.52,.47,t-.05,.133,1,0x827561)
      p.sign(plates,0,y+2.76,.126,t-.17,.536,text,bg,'#fff6d8')
      p.panel(0,y+3.31,.16,t,.125,0xc1bba4)
    }
    if(!main||!plates||w<63)return
    const head=a.at(3.2,0)
    head.box(0,f.height+.01,.28,17.1,1.39,.42,0x15435c)
    head.sign(plates,0,f.height+.09,.515,16.9,1.21,'ТК  ТИМИРЯЗЕВСКИЙ','#15435c','#f8eaca')
  })
}

function shops(b:Batch,f:Feature,plates?:Address[]){
  const vega=f.seed===18367
  const h=f.height
  shell(b,f,vega?0xb7a58d:0xc2b7a4,iron,0x787369,GRAIN,3)
  eachWall(b,f.p,(a,w)=>{
    const main=a.turn>1.92&&a.turn<2.46
    const rear=a.turn< -1.02&&a.turn> -1.3
    const n=Math.max(2,Math.round(w/(main||rear?12.5:14.5))),step=w/n
    const top=vega?12.18:h-.86
    a.ledge(0,h-.23,.073,w+.47,.24,.53,vega?0x7d4636:0x1b6383)
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*step,y=groundAt(a,x),p=a.at(x,0)
      const centre=main&&i===Math.floor(n*.5)
      const area=step-.93
      p.panel(0,y-.72,.025,step,1.26,0x7d7466)
      p.panel(0,y+.57,.037,step-.04,h-y-.82,panels[(i+f.seed)%4],GRAIN)
      const sill=vega?5.12:4.15
      p.panel(0,sill,.061,area,vega?4.4:2.48,glass)
      if(!plates)continue
      if(vega){
        p.box(0,sill-.22,.21,area+.37,4.76,.41,0xddd4c6)
        p.glass(0,sill,.438,area,4.23,6,2,0x38647c)
        p.panel(0,sill+1.03,.451,area,.14,0x152536)
        p.panel(0,10.65,.083,area,.86,0x222f3e)
        for(let j=1;j<=6;j++){
          p.panel((j/7-.5)*area,sill,.456,.126,4.23,0x132937)
          p.panel((j/7-.5)*area,10.65,.098,.118,.885,pole)
        }
      }else{
        p.glass(0,sill,.081,area,2.47,6)
        p.box(0,sill-.18,.13,area,.17,.42,iron)
      }
      if(centre){
        p.panel(0,y-.05,.16,area,top-y-.44,0x433d39)
        for(const s of [-1,1])p.glass(s*area*.23,y+.14,.2,area*.442,3.45-y,4,1,0x1d2324)
        p.ledge(0,3.69,.55,area+.21,.25,1.34,blue)
        p.sign(plates,0,4,.21,area-.2,.936,'ТОРГОВЫЙ ЦЕНТР','#dad5c6','#20346a')
      }else{
        const count=Math.max(2,Math.floor(area/3.5))
        for(let j=0;j<count;j++){
          const u=(j+.5-count/2)*area/count
          p.display(u,y+.64,.087,area/count-.23,Math.max(1.3,3.24-y),(j+i*3+f.seed)%16)
        }
      }
      p.panel(step/2-.08,y-.17,.112,.128,h-y-.12,0x958876)
    }
    if(main&&plates){
      const name=vega?'В Е Г А':f.seed===31980?'Е В Р О П А':'ТОРГОВАЯ ГАЛЕРЕЯ'
      a.box(0,top-.47,.39,w*.45,1.64,.31,0xcebea7)
      a.sign(plates,0,top-.38,.578,vega?14:w*.44,1.51,name,'#cebea7',vega?'#a23229':'#24477d')
      if(vega)for(const d of [-1,1]){
        a.sign(plates,d*w*.299,top-.22,.111,w*.29,1.2,d>0?'СВАДЕБНЫЙ САЛОН':'ТОРГОВЫЙ ЦЕНТР','#cdbc9e','#293953')
      }
    }
  })
}

export function bazaar(b:Batch,f:Feature,plates?:Address[]){
  if(f.seed===18364||f.seed===18259)stalls(b,f,plates)
  else shops(b,f,plates)
}

// Окошки в торцах, чтобы не ставить ещё один ряд ларьков на дорожку.
// У остановки видны газетные развороты, у поворота на рынок — ящики.
function counter(a:Elevation,plates:Address[],press:boolean){
  const y=groundAt(a,0),paint=press?blue:0x28604e
  a.box(0,y-.21,.12,4.12,3.18,.32,paint)
  a.ledge(0,y+2.69,.44,4.43,.22,1.04,cream)
  a.panel(0,y+.87,.291,3.81,1.69,glass)
  a.panel(0,y+1.93,.315,1.09,.49,0x597375)
  a.ledge(0,y+.92,.53,1.42,.09,.63,pole)
  a.sign(plates,0,y+.25,.305,3.19,.47,press?'ПРЕССА':'ОВОЩИ  И  ФРУКТЫ',
    press?'#1d4e6c':'#28604e','#fff4d8')
  for(const s of [-1,1]){
    const p=a.at(s*1.25,0)
    if(press){
      for(let j=0;j<9;j++){
        const x=(j%3-1)*.39,h=y+1.03+Math.floor(j/3)*.493
        p.panel(x,h,.31,.361,.442,j%3===0?0xc2c5bd:cream)
        p.panel(x,h+.332,.324,.361,.096,[0x9d3e2f,blue,0x426e5f][(j*2+Math.floor(j/3))%3])
        p.panel(x-.051*s,h+.059,.324,.2,.231,j%2?0x5c8293:0x9d774e)
      }
    }else{
      p.display(0,y+1.23,.316,1.19,1.23,21)
      for(let j=0;j<2;j++){
        const x=j*.61-.305
        p.box(x,y+.91,.45,.58,.23,.49,0xb68950)
        p.box(x,y+1.14,.45,.51,.12,.43,[0xab3f2a,0xe68c32,0x829347,0xd7b840][j+(s<0?2:0)])
      }
    }
    p.panel(-.61*s,y+.88,.34,.061,1.67,pole)
  }
}

function pavement(a:Elevation,from:number,to:number,width:number,y:number){
  const b=a.b,level=b.level
  const [x,,z]=a.pt(from,0,width/2),[u,,v]=a.pt(to,0,width/2)
  b.level=null
  b.strip(x,z,u,v,y,y,width,0xc5b6a2,SLABS,width/6,(to-from)/6)
  b.level=level
}

// 46038250 и 46038251 на плане 2009 года отмечены как supermarket.
// На западном фасаде первого корпуса до оси дорожки 56707 всего 3,2 м.
export function groceries(b:Batch,f:Feature,plates?:Address[]){
  const h=f.house,long=f.seed===31978
  if(!h||h.flags&CURRENT||h.street!=='Дмитровское шоссе'||f.p.length!==8||
    h.no!==(long?'24А с1':'24 с6')||
    Math.abs(f.x+(long?2907.25:2854))>.2||Math.abs(f.z+(long?9461.05:9512.35))>.2)return false
  const paint=long?0x923b2b:0x366658
  shell(b,f,0xcac1a9,paint,0x777d78,METAL,2)
  eachWall(b,f.p,(a,w,i)=>{
    const front=i===(long?0:4),end=i===2
    if(!front){
      if(!plates)return
      if(end){
        counter(a.at(long?-2.5:0,0),plates,long)
        pavement(a,-w/2-(long?3.12:0),long?1.7:w/2+4.2,3.8,-.046)
      }
      else if(w>30){
        const y=groundAt(a,0)
        a.panel(0,y-.08,.032,4.8,3.19,iron)
        a.panel(0,y+.03,.045,4.39,2.95,0x8e9591,METAL,2,1)
        a.panel(0,y+.03,.063,.071,2.96,iron)
        for(const s of [-1,1])a.panel(w*.27*s,f.height-1.42,.03,w*.32,.71,glass)
      }
      return
    }
    a.panel(0,f.height-.56,.031,w,.47,paint)
    if(!plates){
      a.panel(0,.84,.025,w-.54,1.71,glass)
      return
    }
    pavement(a,-w/2,w/2,long?3.12:4.2,-.044)
    const n=long?18:9,step=w/n
    for(let j=0;j<n;j++){
      const spot=(j+.5-n/2)*step,p=a.at(spot,0),y=groundAt(p,0)
      const door=long?j===3||j===n-4:j===4
      p.panel(0,y-.28,.043,step,.96,0x7d7770)
      p.panel(0,y+.57,.055,step-.19,2.02,cream)
      if(door){
        p.box(0,y-.25,.29,step-.19,.39,.78,0x82766c,0xc9c0ac)
        p.glass(0,y+.14,.079,step-.56,2.48,4)
        for(const s of [-1,1])p.box(s*.17,y+1.06,.144,.062,.61,.087,cream)
        p.ledge(0,y+2.67,.66,step+.15,.19,1.46,paint)
        p.panel(0,y+2.55,1.35,step-.64,.094,0xffe6ac,LIT)
        p.sign(plates,0,y+2.88,.16,step-.1,.64,long?'ПРОДУКТЫ':'УНИВЕРСАМ',
          long?'#923b2b':'#366658','#fff4db')
      }else{
        p.display(0,y+.71,.071,step-.45,1.75,j%3===0?21:14)
        p.panel(0,y+.66,.089,.092,1.87,pole)
        p.panel(0,y+2.02,.089,step-.32,.071,pole)
        p.panel(0,y+2.65,.084,step-.05,.21,paint)
      }
    }
    a.tag(plates,w*.378,f.height-.52,.075,'Дмитровское ш.|'+h.no,3.12,.414)
  })
  return true
}

// Две вытянутые торгово-остановочные постройки из плана 2009 года.
// Их торцы смыкаются с тротуарами по обе стороны Дмитровского шоссе.
export function stopHall(b:Batch,f:Feature,plates?:Address[]){
  shell(b,f,0x345169,blue,0x717470,METAL)
  eachWall(b,f.p,(a,w)=>{
    a.ledge(0,2.88,.16,w+.5,.31,.52,0xcacccd)
    if(w<6){
      if(plates){
        a.display(0,.29,.04,3.98,2.02,f.seed%16)
        a.sign(plates,0,2.42,.09,4.7,.41,'ПРЕССА','#28517e','#fffdea')
      }
      return
    }
    const front=f.seed===26282?a.turn>1:a.turn< -1
    const n=7,t=w/n
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*t,y=groundAt(a,x)
      a.panel(x,y-.22,.026,t-.113,.92,0x8c9490)
      a.panel(x,y+.67,.047,t-.178,1.66,glass)
      if(!plates)continue
      if(i===2||i===3){
        a.glass(x,y+.29,.077,t-.24,2.06,4,1,0x5b797d)
        a.panel(x,1.16,.098,t-.17,.073,cream)
        if(front)a.panel(x,2.29,.125,t-.18,.065,0xffdc98,LIT)
      }else{
        a.display(x,y+.56,.073,t-.28,1.69,(i*7+f.seed)%16)
        a.box(x,y+.63,.16,t-.35,.092,.28,iron)
        a.panel(x,1.93,.11,t,.078,pole)
        const [label,bg]=retail[(i%2===0?11:i+f.seed)%12]
        a.sign(plates,x,2.39,.102,t-.19,.429,label,bg,'#fff6d8')
      }
      a.box(x-t/2,y-.09,.086,.093,2.95,.104,pole)
    }
    if(!plates)return
    a.sign(plates,-t*.5,2.38,.115,7.88,.444,'КИНОТЕАТР «КОМСОМОЛЕЦ»','#15477b','#fffdf1')
  })
}
