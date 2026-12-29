/** Доходный дом Бахрушиных и торговый дом на углу Козицкого.
 * Ритм окон и оформление магазинов по видам Тверской летом 2009-го. */
import {TAU} from '../math.ts'
import type {Feature} from '../world/tiles.ts'
import {Batch,EMPIRE,GRAIN,LIT,METAL,SASH} from './batch.ts'
import {Elevation,eachWall,shell} from './architecture.ts'
import type {Address} from './plates.ts'

const cream=0xffeed2,limestone=0xe6d4bb,oat=0xd4ba91,sand=0xc6a075
const brass=0xbb8746,iron=0x463d3a,granite=0x89695f,slate=0x43515a
const pair=[-1,1]

function shop(a:Elevation,x:number,d:number,w:number,slot:number,y=.46,h=3.22){
  a.panel(x,y-.13,d,w+.31,h+.27,iron)
  a.display(x,y,d+.02,w,h,slot)
  a.panel(x,y+h-.45,d+.058,w,.066,iron)
  for(const s of pair)a.box(x+s*w*.268,y,d+.075,.052,h,.052,iron)
  a.ledge(x,y-.19,d+.02,w+.52,.16,.44,granite)
}

function shade(a:Elevation,x:number,y:number,d:number,w:number,c:number){
  const pt=(s:number,h:number,t:number)=>a.pt(x+s*w/2,y+h,d+t)
  const l=pt(-1,-.53,1.31),r=pt(1,-.53,1.31),p=pt(-1,0,0),q=pt(1,0,0)
  a.b.quad(l,r,q,p,c,GRAIN,2,.21)
  a.b.quad(p,q,r,l,c)
  a.box(x,y-.77,d+1.31,w,.26,.062,c)
  for(const s of pair)a.beam(x+s*w*.46,y-.91,d,x+s*w*.46,y-.59,d+1.28,.046,brass)
}

function rosette(a:Elevation,x:number,y:number,d:number,r:number){
  a.disk(x,y,d,r,0xab8766,r,8)
  for(let i=0;i<6;i++){
    const t=i*TAU/6
    a.disk(x+Math.sin(t)*r*.57,y+Math.cos(t)*r*.57,d+.018,r*.39,cream,r*.38,5)
  }
  a.disk(x,y,d+.028,r*.32,limestone,r*.32,6)
}

function balustrade(a:Elevation,x:number,y:number,d:number,w:number,far:boolean){
  a.ledge(x,y,d,w,.14,.4,limestone)
  a.ledge(x,y+.93,d,w,.15,.44,cream)
  const n=Math.max(2,Math.round(w/3.6))
  for(let i=0;i<=n;i++)a.box(x+w*(i/n-.5),y,d,.76,1.02,.37,cream)
  if(far)return
  const balusters=n*7
  for(let i=0;i<balusters;i++){
    const u=x+w*((i+.5)/balusters-.5)
    a.panel(u,y+.08,d,.14,.91,limestone)
    a.panel(u,y+.32,d+.01,.23,.32,limestone)
    a.panel(u,y+.77,d+.01,.22,.11,cream)
  }
}

function aircon(a:Elevation,x:number,y:number,d:number){
  a.box(x,y,d,.91,.63,.36,0xcac1b2)
  a.disk(x-.11,y+.31,d+.19,.236,0x645f57,.236,10)
  for(let i=0;i<4;i++)a.panel(x-.11,y+.14+.106*i,d+.21,.4,.023,limestone)
  a.box(x+.32,y+.39,d+.18,.155,.07,.07,0x365387)
}

export function bakhrushin(b:Batch,f:Feature,plates:Address[],far:boolean){
  const wall=0xdfbd8f,h=f.height
  shell(b,f,0xfffcf6,limestone,slate,EMPIRE,1.25)
  const a=new Elevation(b,-767.6,-1485.45,-.9654)
  const w=47.83
  a.panel(0,-.17,.071,w,h+.14,sand,GRAIN,11,5,0,0,wall)
  a.masonry(0,.01,.085,w,4.55,oat)
  a.panel(0,.02,.1,w,.54,granite)
  a.ledge(0,4.58,.16,w,.35,.71,limestone)
  a.ledge(0,8.35,.17,w,.25,.78,cream)
  a.ledge(0,16.88,.18,w,.23,.74,limestone)
  a.ledge(0,20.18,.13,w,.23,.46,limestone)
  a.ledge(0,20.45,.32,w+.24,.32,1.2,oat)
  a.ledge(0,20.81,.42,w+.27,.14,1.38,slate)
  // Центральная ось, по бокам два вынесенных эркера на колоннах.
  for(const x of [-10.84,0,10.84]){
    const central=x===0,width=central?5.78:4.08,z=central?.5:1.26
    a.box(x,20.78,z-1.42,width,central?2.45:2.26,3.83,wall,slate)
    a.glass(x,21,z+.52,width-1.27,1.52,central?3:2,1,iron,SASH)
    a.ledge(x,23.05,z-1.31,width+.26,.17,4.35,slate)
    if(!far)for(const s of pair) {
      const px=x+s*(width*.5-.34)
      a.box(px,20.6,z+.57,.49,2.77,.35,oat)
      a.ledge(px,23.28,z+.61,.79,.19,.61,slate)
      a.disk(px,22.83,z+.77,.17,granite)
      a.panel(px,21.32,z+.77,.07,1.35,granite)
    }
  }
  if(far){
    for(const s of pair)a.box(s*10.84,4.68,.65,3.96,15.92,1.27,oat)
    a.glass(0,5,.155,46.6,15,20,4,iron,SASH)
    return
  }
  for(const s of pair){
    const x=s*10.84
    a.box(x,.01,.21,3.87,4.61,.39,granite)
    a.ledge(x,4.56,.74,4.34,.26,1.45,oat)
    a.glass(x,4.87,.31,2.65,3.26,1,1,iron,SASH)
    a.box(x,8.52,.62,3.95,12.12,1.19,wall,oat)
    a.ledge(x,8.42,.77,4.46,.32,1.89,limestone)
    a.ledge(x,11.98,.96,4.1,.23,1.41,oat)
    a.ledge(x,15.62,.92,4.48,.21,2.02,oat)
    a.rail(x,15.83,1.91,3.66,1.02,iron,.15)
    for(const sx of pair){
      const q=x+sx*1.39
      a.column(q,4.82,.91,.356,3.61,limestone,8)
      a.ledge(q,7.99,.92,1.19,.25,1.13,cream)
      rosette(a,q,7.91,1.52,.28)
      a.box(x+sx*1.67,8.72,1.19,.29,6.99,.25,oat)
      a.box(x+sx*1.41,15.85,1.36,.42,4.65,.53,sand)
      a.box(x+sx*1.46,15.88,1.54,.21,4.42,.23,limestone)
      rosette(a,x+sx*1.39,19.92,1.72,.35)
    }
    a.window(x,9.2,1.257,2.09,2.18,sand,false,SASH)
    a.window(x,12.65,1.25,2.41,1.97,sand,true,SASH)
    a.window(x,16.87,1.25,2.11,2.39,sand,false,SASH)
    a.rail(x,4.84,1.38,2.68,.81,iron,.16)
    a.panel(x,.01,.42,1.83,2.84,0x4e3c2a)
    a.glass(x,.72,.44,1.53,1.85,2,1)
    // Боковые секции фасада.
    for(let i=0;i<5;i++){
      const u=s*(13.93+i*2.15)
      for(const y of [5.26,9.21,13.07,17.41])a.window(u,y,.133,1.31,y>17?2.2:2.55,limestone,false,SASH)
      a.box(u,20.21,.41,.35,.4,.66,oat)
    }
    for(let i=0;i<3;i++)shop(a,s*(14.56+i*3.47),.19,2.96,4+i,.44,3.14)
    a.sign(plates,s*18.34,3.72,.24,10.58,.91,s<0?'ПОДАРКИ':'САЛОН МОДЫ','#37292e','#ffdb89')
    a.ledge(s*5.7,12.11,.69,6.5,.24,1.48,limestone)
    a.rail(s*5.7,12.35,1.38,6.36,1.04,iron,.16)
    a.ledge(s*5.7,8.45,.34,6.5,.26,.72,sand)
    for(let j=0;j<4;j++)a.window(s*(3.92+j*1.42),5.24,.146,1.17,2.51,sand,false,SASH)
    for(const x of [-1,1])a.beam(5.58*s+x*2.09,11.48,.21,5.58*s+x*2.09,12.19,1.3,.28,oat)
    for(let i=0;i<3;i++)shop(a,s*(1.55+i*2.91),.148,2.54,i%2?7:4,.22,3.4)
    a.box(s*4.44,3.67,.235,8.82,.93,.21,s<0?0x772032:0x492942)
    a.sign(plates,s*4.44,3.74,.35,8.19,.78,s<0?'ЦЕНТР ЮВЕЛИР':'М     ОДЕЖДА     М',s<0?'#762231':'#492942','#fff7db')
  }
  for(let i=-4;i<=4;i++){
    const x=i*2.02
    for(const y of [9.08,13.02,17.41])a.window(x,y,.165,1.32,2.26,sand,false,SASH)
    if(Math.abs(i)>2&&i%2===0)aircon(a,x,12.4,.51)
    const right=x+1.01
    a.box(right,16.94,.27,.25,3.28,.31,limestone)
    a.ledge(right,19.78,.34,.61,.29,.49,cream)
    if(Math.abs(i)<4)rosette(a,right,15.79,.27,.23)
  }
  for(const s of pair){
    a.window(1.16*s,5.26,.14,1.8,2.63,sand,false,SASH)
    a.ledge(s*2.54,8.54,.75,.7,.41,1.64,limestone)
    a.box(s*2.54,8.83,.8,.55,4.43,1.28,oat)
    a.panel(s*2.54,9.12,1.47,.31,4.1,cream)
    a.beam(s*2.54,7.6,.38,s*2.54,8.52,1.27,.32,sand)
  }
  for(const y of [8.52,12.11]){
    a.ledge(0,y,.76,5.22,.21,1.62,cream)
    a.rail(0,y+.23,1.54,4.75,.97,iron,.167)
  }
  a.sign(plates,-10.84,3.34,.56,3.51,1.12,'БЮРО ТУРИЗМА','#005c36','#fffefa','bold 23px Arial')
  a.tag(plates,10.84,3.64,.57,'Тверская улица|12',2.52,.44)
}

function lantern(a:Elevation,x:number,y:number,d:number){
  a.beam(x,y+.16,d,x,y+.55,d+.34,.051,iron)
  a.beam(x,y+.61,d,x,y+.61,d+.37,.054,iron)
  a.box(x,y+.51,d+.35,.25,.35,.26,iron)
  a.panel(x,y+.57,d+.49,.18,.24,0xffdfa0,LIT)
  a.ledge(x,y+.85,d+.35,.31,.06,.33,iron)
}

const rose=0xe5b097,pearl=0xfff0de
export function eliseev(b:Batch,f:Feature,plates:Address[],far:boolean){
  shell(b,f,0xffefeb,cream,slate,EMPIRE,.74)
  // Отступ от плоскости крайних осей меняется в двух местах.
  // Сводчатая галерея выходит на Козицкий переулок.
  const a=new Elevation(b,-834.8,-1574.78,-.933)
  a.box(0,.04,.48,47.87,15.79,1.46,rose)
  a.masonry(0,-.08,1.241,47.95,5.18,rose)
  a.panel(0,-.19,1.257,47.94,.74,granite)
  a.ledge(0,5.03,1.31,48.32,.37,.69,limestone)
  a.ledge(0,10.83,1.29,47.97,.24,.63,pearl)
  a.ledge(0,15.41,1.32,48.56,.33,.92,pearl)
  a.ledge(0,15.84,1.41,48.63,.37,1.24,cream)
  balustrade(a,0,16.18,1.47,47.64,far)
  a.box(0,16.18,1.34,3.94,1.79,.51,rose)
  a.disk(0,17.68,1.61,1.33,cream,1,18)
  a.arc(0,17.77,1.72,1.53,.19,iron,1.09)
  for(const s of pair){
    a.box(s*1.55,16.46,1.57,.32,1.62,.41,pearl)
    a.beam(s*1.42,17.48,1.56,s*3.87,16.42,1.56,.19,cream)
  }
  rosette(a,0,17.41,1.83,.79)
  if(far){
    a.glass(0,5.61,1.33,44.4,9.24,17,2,iron,SASH)
    a.glass(0,.5,1.33,46,3.6,9,1,iron)
    return
  }
  for(let i=-8;i<=8;i++){
    const x=i*2.617
    a.window(x,5.95,1.26,1.51,3.29,pearl,false,SASH)
    a.window(x,11.92,1.26,1.38,2.42,cream,false,SASH)
    a.box(x,9.63,1.28,1.91,.73,.11,0xd4a68e)
    a.ledge(x,10.39,1.42,2.12,.14,.52,cream)
    for(const s of pair){
      a.panel(x+.88*s,5.87,1.33,.092,3.59,cream)
      a.box(x+1.11*s,11.06,1.28,.22,3.9,.27,limestone)
      a.ledge(x+1.11*s,14.87,1.45,.39,.33,.42,pearl)
      a.panel(x+.61*s,9.74,1.36,.16,.55,cream)
    }
    a.arc(x,11.85,1.38,.67,.085,pearl,.36,Math.PI,TAU,8)
    if(!i)a.pediment(x,9.56,1.6,1.83,.68,pearl,limestone)
    else if(Math.abs(i)===8||Math.abs(i)<=2)a.arc(x,9.59,1.47,.79,.194,pearl,.77,0,Math.PI,10)
    rosette(a,x,9.98,1.53,i===0?.34:.27)
    a.box(x,15.19,1.58,.48,.44,.28,oat)
    if(i>2&&i<7)aircon(a,x,11.45,1.64)
  }
  for(const s of pair){
    a.box(s*23.42,5.2,1.32,.42,10.28,.47,cream)
    for(let i=0;i<4;i++){
      const x=s*(4.62+i*5.21)
      shop(a,x,1.33,3.59,s>0?8+i:11-i,.61,3.01)
      a.ledge(x,3.84,1.39,4.08,.16,.41,cream)
      for(const k of pair)a.box(x+1.931*k,.52,1.39,.19,3.36,.26,cream)
      if(i<3||s<0)shade(a,x,3.71,1.51,3.79,s>0?0x652c22:0x937557)
      lantern(a,x+2.49*s,2.29,1.42)
    }
    lantern(a,s*1.95,2.54,1.34)
    balustrade(a,s*20.85,5.28,1.49,3.71,false)
  }
  // Дверной тамбур с полукруглым козырьком.
  a.panel(0,0,1.4,2.84,3.69,iron)
  a.glass(0,.18,1.44,2.56,2.68,2,1)
  a.arc(0,2.99,1.56,1.39,.14,granite,1.41)
  a.arc(0,3.13,3.03,1.5,.071,brass,.79,0,Math.PI,14)
  for(let i=0;i<14;i++){
    const p=(n:number,d:number)=>a.pt(Math.cos(n*Math.PI/14)*1.5,3.13+Math.sin(n*Math.PI/14)*.79,d)
    b.quad(p(i,1.38),p(i,3.01),p(i+1,3.01),p(i+1,1.38),iron,METAL)
    b.triangle(a.pt(0,3.13,3),p(i,3.01),p(i+1,3.01),0x302529)
  }
  a.sign(plates,-10.86,4.041,1.51,15.42,.88,'Э   Т   А   Ж','#efca33','#2a2826','bold 34px Arial')
  a.sign(plates,12.16,4.05,1.5,12.66,.88,'Е Л И С Е Е В С К И Й','#d9ac94','#482011','bold 29px Georgia')
  a.sign(plates,3.66,4.2,1.5,3.18,.59,'МАГАЗИН','#d9ac94','#4e2417','bold 25px Georgia')
  a.tag(plates,22.32,3.39,1.58,'Тверская улица|14',2.49,.47)
  eachWall(b,f.p,(u,w,i)=>{
    if(i!==12)return
    u.panel(0,-.11,.045,w,15.91,rose,GRAIN,11,4)
    u.masonry(0,0,.065,w,5.12,rose)
    u.panel(0,0,.08,w,.59,granite)
    u.ledge(0,5.16,.11,w,.37,.7,pearl)
    u.ledge(0,15.69,.2,w,.53,1.22,pearl)
    balustrade(u,0,16.2,.23,w,false)
    const n=10,pitch=w/n
    for(let i=0;i<n;i++){
      const x=pitch*(i+.5)-w/2
      if(i>=6){
        u.window(x,6.1,.11,1.61,3.08,cream,false,SASH)
        u.window(x,11.7,.11,1.43,2.3,cream,false,SASH)
        continue
      }
      shop(u,x,.16,3.89,(8+i%4),.6,3.11)
      u.window(x,5.88,.16,3.75,2.32,cream,true,SASH)
      u.arc(x,8.2,.28,2.03,.15,pearl,1.65)
      u.window(x,11.61,.14,1.39,2.62,cream,false,SASH)
      rosette(u,x,10.45,.28,.42)
      u.box(x+pitch*.45,5.62,.22,.32,9.47,.41,pearl)
      u.ledge(x,5.08,.62,pitch,.15,1.79,iron)
      lantern(u,x+2.23,2.65,.2)
      u.beam(x+2,6.02,.21,x+2,5.21,1.48,.049,iron)
    }
    u.sign(plates,-14,4.11,.23,10,.73,'ЕЛИСЕЕВСКИЙ','#d9ac94','#482011','bold 29px Georgia')
  })
}

/** Бывшая гостиница «Центральная». В 2009-м работы уже шли, но
 * декоративный фасад по документам появился в следующем году. */
export function hotel(b:Batch,f:Feature,plates:Address[],far:boolean){
  const stucco=0xe6cfb0,white=0xf6e8cd,h=f.height
  shell(b,f,0xfffcf4,limestone,slate,EMPIRE,1.5)
  eachWall(b,f.p,(a,w,i)=>{
    const main=i===4,wing=i===10
    if(!main&&!wing)return
    const n=main?17:18,pitch=w/n
    a.masonry(0,.01,.071,w,h-.04,stucco)
    for(const y of [5.26,9.82,13.61,21.88,h-.32]){
      const heavy=y>21||y<6
      a.ledge(0,y,.19,w+.56,heavy?.39:.18,heavy?1.09:.52,white)
      if(!far&&heavy)a.ledge(0,y-.18,.14,w+.3,.17,.59,oat)
    }
    a.box(0,h+.033,-.18,w,.83,.47,stucco)
    a.ledge(0,h+.84,-.09,w+.17,.16,.64,granite)
    // Забор с навесом для прохожих.
    const green=0x376055
    a.panel(0,-.7,1.92,w,3.54,green,GRAIN,w/4,1)
    a.ledge(0,2.77,1.17,w+.17,.18,2.13,0x59665f)
    if(far){
      a.glass(0,5.63,.143,w-.74,19.27,n,5,iron,SASH)
      return
    }
    for(let k=0;k<n;k++){
      const x=pitch*(k+.5)-w*.5
      const centre=main?k===8:k===4
      const bay=main&&k===n-1||wing&&!k||centre
      a.window(x,.75,.23,1.68,2.71,cream,true,SASH)
      a.window(x,6.03,.22,1.68,2.16,cream,true,SASH)
      a.arc(x,8.19,.297,.99,.14,limestone,.78)
      a.box(x,9.05,.33,.31,.52,.33,white)
      for(const y of [10.47,14.22,18.42,22.72]){
        a.window(x,y,.192,1.15,y>22?1.88:2.17,limestone,false,SASH)
        if(y===10.47)a.ledge(x,12.88,.21,1.83,.21,.53,white)
      }
      if(bay){
        a.box(x,8.8,.57,3.02,4.87,1.24,stucco)
        a.ledge(x,8.84,.93,3.34,.27,1.44,white)
        for(const s of pair){
          a.column(x+s*1.17,9.09,1.14,.161,4.45,white,8)
          a.beam(x+s*1.05,7.91,.16,x+s*1.05,8.96,1.34,.26,sand)
        }
        a.ledge(x,13.5,.87,3.63,.27,1.48,cream)
        a.window(x,9.6,1.26,1.66,2.35,limestone,true,SASH)
        a.rail(x,13.8,1.45,3.31,.91,iron)
      }else if(k%3===0){
        a.ledge(x,18.12,.51,2.63,.16,1.07,limestone)
        a.rail(x,18.31,.99,2.43,.88,iron)
      }
      // Металлические секции стройплощадки и бруски лесов.
      a.box(x-pitch*.5,-.74,1.96,.122,3.64,.18,0x74837a)
      a.box(x,2.63,1.98,pitch,.071,.13,0xe5e2c7)
      a.panel(x,.05,1.94,pitch-.13,.56,0x315046)
      if(k%4===0){
        a.box(x,2.89,1.79,.084,3.02,.08,0x64645b)
        a.beam(x,3.08,.44,x,4.11,1.8,.058,slate)
      }
    }
    a.sign(plates,0,1.24,2.048,8.71,.91,'Р Е К О Н С Т Р У К Ц И Я','#2c4c56','#f3e8cd','bold 23px Arial')
    if(main){
      a.tag(plates,-22.81,1.93,2.04,'Тверская улица|10',2.45,.42)
      a.panel(8,.62,2.01,2.98,1.71,0xece7da)
      a.panel(8,2,2.04,2.98,.33,0x284370)
      for(let k=0;k<6;k++)a.panel(8,1.82-.15*k,2.04,2.62-.32*(k%3),.044,0x6a6b63)
      a.panel(-9,1.33,2.03,3.79,.61,0xf5c033)
      a.sign(plates,-9,1.38,2.06,3.71,.51,'ОБХОД   →','#f6c634','#282525','bold 31px Arial')
    }
  })
}
