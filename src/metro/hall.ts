import {TAU} from '../math.ts'
import {edgeZ,type Layout} from './layout.ts'
import {Model} from './model.ts'
import {mendeleevHall} from './mendeleev.ts'

const glow=0xffface,trim=0x59473a,cream=0xe6d7b6
function flowers(m:Model,z:number,metal:boolean){
  for(const x of [-1.22,0,1.22]){
    const tall=x===0?.34:0,c=metal?0x978053:0xf7eed4
    m.post(x,.15,z,.32,.14,c)
    m.post(x,.29,z,.18,.72+tall,c,.42)
    m.post(x,1.01+tall,z,.42,.27,c,.26)
    m.post(x,1.28+tall,z,.26,.09,c,.39)
    for(let i=0;i<11;i++){
      const a=i*TAU/11,r=i%2?.28:.12
      const u=x+r*Math.cos(a),v=z+r*Math.sin(a),h=.27+Math.sin(i*12)*.15
      m.post(u,1.35+tall,v,.018,h,trim)
      m.post(u,1.35+tall+h,v,.045,.18,c,.12,7)
    }
  }
}


export function platform(m:Model,l:Layout){
  const s=l.station,w=s.edge,end=l.end,petro=l.index===1,timir=l.index===2,dmit=l.index===3
  const mendel=s.id==='mendeleevskaya'
  const wall=w+3.33,stone=dmit?0xae7862:mendel?0xe7e5df:0xe9ddc9
  m.box(0,-1.35,0,w*2,1.35,edgeZ*2,petro?0xa89885:dmit?0xc6a494:mendel?0x9a9996:0xb6aea1,'tile')
  for(const k of [-1,1]){
    m.box(k*(w-.24),.001,0,.47,.008,163,0xe3d7c6,'marble')
    m.box(k*(w-.65),.002,0,.108,.009,163,0xf8e8bd)
    m.box(k*wall,-1.35,0,.2,5.35,edgeZ*2,stone,'marble')
    for(const [y,h] of [[-.85,1.12],[1.45,.077],[2.65,.06]])
      m.box(k*(wall-.135),y,0,.08,h,edgeZ*2-.08,trim)
    for(let z=-67;z<80;z+=33.5){
      m.sign(k*(wall-.16),2.02,z,petro?10:7,.71,-k*Math.PI/2,s.name.toUpperCase(),dmit?'#8f5e54':'#ded5c4',dmit?'#fff1d2':'#453f36')
    }
    if(!mendel)for(let z=-78;z<82;z+=2.4){
      // Тонкая разметка лежит на плитах. Видна только её верхняя грань.
      const x=k*(w-.23)
      m.quad([x-.145,.019,z-.04],[x+.145,.019,z-.04],[x+.145,.019,z+.04],[x-.145,.019,z+.04],0xfffaeb)
      if(!timir)m.box(k*8.15,5.1,z,.042,.08,1.62,glow)
    }
    if(!timir){
      m.arch(k*(wall-4.1),2.8,-edgeZ,4.25,2.53,edgeZ*2,0xf2e5d0,18)
      if(!mendel)m.box(k*(wall-3.98),5.03,0,.28,.085,165,glow)
      if(!mendel)m.box(k*(wall-3.98),5.12,0,.45,.16,165,trim)
    }
    if(l.index===4)for(const z of [-50,-17,17,50]){
      m.box(k*(wall-.18),.45,z,.08,2.4,4.3,0x477080,'tile')
      for(let j=0;j<3;j++){
        m.box(k*(wall-.24),1.27,z-1.3+j*1.25,.04,.62,1.12,0xb84729)
        m.box(k*(wall-.25),1.52,z-1.3+j*1.25,.04,.26,.82,0xf3cb78)
        for(const a of [-1,1])m.box(k*(wall-.26),1.06,z-1.3+j*1.25+a*.33,.04,.29,.3,trim)
      }
      m.box(k*(wall-.25),1.84,z-1.57,.04,.64,.22,0xeaba70)
    }
  }
  const r=timir?wall:3.72,h=timir?5.9:2.66,y=timir?2.9:3.48
  m.arch(0,y,s.bottom,r,h,(timir?edgeZ:end)-s.bottom,0xf7ecda)
  for(let z=s.bottom;z<end;z+=m.low?6:timir?3:1.55)
    m.arch(0,y,z,r-.018,h-.02,.022,0xbdb199)
  if(timir){
    for(const z of l.seats){
      m.box(0,.01,z,1.04,.34,3.8,trim)
      m.box(0,.35,z,1.28,.13,4.06,0x905637)
      m.post(0,.47,z,.12,3.84,0xa49578)
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        m.post(Math.cos(a)*.38,4,z+Math.sin(a)*.38,.13,.61,trim,.26)
        m.post(Math.cos(a)*.38,4.61,z+Math.sin(a)*.38,.24,.05,glow)
      }
      m.arch(0,y,z-1,r-.03,h-.03,2,0xffffe6)
    }
  }else for(const k of [-1,1]){
    // У наклона карниз остаётся только со стороны путей. Полная
    // балка и световая полоса иначе торчат внутрь свода над лентой.
    m.box(k*4.63,3.26,(s.bottom+edgeZ)/2,2.69,.37,edgeZ-s.bottom,0xc5ac87)
    const outer=4.63+2.69/2
    m.box(k*(4.25+outer)/2,3.26,(s.bottom-edgeZ)/2,outer-4.25,.37,edgeZ+s.bottom,0xc5ac87)
    if(dmit||l.index===4){
      const x=k*5.94
      m.quad([x,3.5,-edgeZ],[x,3.5,edgeZ],[x,4.72,edgeZ],[x,4.72,-edgeZ],stone)
    }
    m.box(k*3.47,3.39,(s.bottom+end)/2,.16,.28,end-s.bottom,0xfff8d3)
    if(dmit)for(let z=-34;z<35;z+=1.02){
      m.box(k*3.33,3.52,z,.17,.7,.98,trim)
      m.box(k*3.23,3.57,z,.06,.6,.87,glow)
    }
  }
  for(const p of l.piers){
    const {x,z,w,d}=p,k=Math.sign(x)
    m.box(x,.01,z,w+.14,.12,d+.12,trim)
    m.box(x,.13,z,w,3.15,d,stone,'marble')
    if(mendel){
      m.box(x,3.06,z,w+.14,.2,d+.14,stone,'marble')
    }else if(petro){
      for(const v of [-1,1]){
        m.box(x+v*.49,.14,z,.082,3.1,d+.025,0x86846a)
        m.box(x,.14,z+v*.52,w+.018,3.1,.07,0x788071)
      }
      m.box(x,3.09,z,w+.14,.18,d+.18,cream)
    }else if(m.low&&!dmit){
      // На Савёловской у каждого пилона пять ярусов. В лёгком режиме
      // сохраняем расширение к своду и непрерывные вертикальные швы.
      for(const a of [-1,1]){
        const face=(u:number,v:number,pad=0)=>{
          const x0=x+a*(w/2+.03+pad),x1=x0+a*.18
          m.quad([x0,.13,z+u],[x0,.13,z+v],[x1,3.28,z+v],[x1,3.28,z+u],
            pad?0x56514a:stone,.51,.76,pad?'plain':'marble',(v-u)/3,1.05)
        }
        face(-d/2,d/2)
        for(let u=-d/2+.24;u<d/2;u+=.69)face(u,Math.min(u+.099,d/2),.01)
        for(const v of [z-d/2,z+d/2]){
          const edge=x+a*w/2
          m.quad([edge,.13,v],[edge+a*.03,.13,v],[edge+a*.21,3.28,v],[edge,3.28,v],stone,.68,.94,'marble',.07,1.05)
        }
      }
    }else{
      for(let j=0;j<5;j++)for(const a of [-1,1]){
        const ds=dmit?.01:.18*(j/4)**2
        m.box(x+a*(w*.5+ds),.13+j*.63,z,.06,.64,d,stone,'marble')
        if(!dmit)for(let u=-d/2+.24;u<d/2;u+=.69){
          const v=x+a*(w*.5+ds+.04),h=.13+j*.63,t=z+u
          m.quad([v,h,t],[v,h,t+.099],[v,h+.64,t+.099],[v,h+.64,t],0x56514a)
        }
      }
      if(dmit)for(const v of [-1,1])m.box(x-k*1.24,.13,z+v*(d/2-.17),.16,3.17,.34,0x864633)
    }
  }
  // За вазами Тимирязевской продолжаются оба пути.
  if(timir||petro||mendel){
    m.box(0,0,(end+edgeZ)/2,timir?7.2:2*r,9,edgeZ-end+.36,stone,'marble')
    // У Петровско-Разумовской закрываем ленту снаружи до путевого торца.
    // На Тимирязевской за торцом остаётся полметра до высокого свода.
    const side=timir?3.6:4.25,high=timir?8.8:3.26
    for(const x of [-side,side])
      m.quad([x,0,s.bottom],[x,0,-edgeZ],[x,high,-edgeZ],[x,high,s.bottom],stone)
  }else m.box(0,0,end,2*r,9,.36,stone,'marble')
  if(!mendel)m.box(0,.012,end-1.1,5.6,.15,1.8,trim)
  if(mendel)mendeleevHall(m,l)
  else if(petro||timir)flowers(m,end-1,timir)
  else m.sign(0,2.22,end-.21,4.8,1.7,Math.PI,dmit?'★   1941   ★':'САВЁЛОВСКАЯ','#755143','#dfbd86')
  if(!mendel)for(const z of [s.bottom+8,3,end-12]){
    m.box(0,2.64,z,4.8,.94,.18,0x242b2c)
    m.box(0,3.58,z,.042,h+y-3.58,.04,trim)
    for(const k of [-1,1]){
      const a=k===1?0:Math.PI
      m.sign(0,3.28,z+k*.1,4.66,.47,a,k===1?'↑   ВЫХОД В ГОРОД':s.name.toUpperCase(),'#e8debe','#302a26')
      m.sign(0,2.85,z+k*.1,4.65,.34,a,k===1?'← Бульвар Дмитрия Донского     Алтуфьево →':'← Алтуфьево     Бульвар Дмитрия Донского →')
    }
  }
}
