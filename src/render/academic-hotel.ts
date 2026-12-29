import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,shell} from './architecture.ts'
import {Batch,BARE_BRICK,BRICK_WINDOWS,GRAIN,LIT,OFFICE} from './batch.ts'
import type {Address} from './plates.ts'

const clay=0xd9b57d,iron=0x5d5144,frame=0xede4d9,fascia=0x342e2a

// Бывшее общежитие РАН на углу проспекта и Дмитрия Ульянова.
// На снимке торец со стороны площади почти глухой. Наружные трубы,
// вертикаль лестницы и тёмная пристройка отличают его от длинной стены.
export function hotel(b:Batch,f:Feature,plates?:Address[]){
  const h=f.height,base=4.02,dy=(h-base-.82)/4
  shell(b,f,clay,iron,0x897d6a,BARE_BRICK)
  eachWall(b,f.p,(a,w,index)=>{
    const side=index/2,end=side===5||side===1,front=side>=2&&side<=5
    const n=end?1:Math.max(1,Math.round((w-.65)/3.41)),step=(w-1.08)/n
    const columns=side===4||side===3?1:n
    if(!plates){
      const width=columns===1?2.45:w-1
      a.panel(end?1.13:0,base,.04,width,h-base-.75,clay,BRICK_WINDOWS,columns,4)
    }else{
      if(end)a.panel(1.13,base,.064,1.56,h-base-.35,0x897664,GRAIN)
      for(let j=0;j<4;j++){
        const y=base+.64+j*dy
        if(!end)a.box(0,y-.33,.04,w+.03,.09,.19,iron)
        for(let i=0;i<columns;i++){
          const x=end?1.13:columns===1?-w/2+1.74:(i-(n-1)/2)*step
          const width=end?1.22:Math.min(step*.64,2.14),s=end?.094:.026
          a.panel(x,y,s,width+.21,2.01,frame)
          a.glass(x,y+.094,s+.022,width,1.82,1,1,0x494647,OFFICE)
          if(front){
            a.panel(x,y+.09,s+.039,.072,1.84,frame)
            a.box(x,y-.07,s+.045,width+.34,.102,.26,0xaca297)
          }
        }
      }
      if(side===5){
        for(const x of [-w/2+.63,-w/2+1.22]){
          a.box(x,base,.26,.43,h-base+.68,.51,0xb9b0a5)
          for(let j=1;j<=4;j++)a.box(x,base+j*dy,.26,.47,.093,.56,iron)
        }
        for(const x of [-.24,2.98])a.box(x,h,0,.063,2.1,.063,iron)
      }
      a.box(0,h-.19,.05,w+.12,.14,.31,0x6e6358)
    }
    const floor=ground(a.x,a.z)-b.level!
    if(!front){
      a.panel(0,floor+.7,.04,w-.7,2.18,clay,BRICK_WINDOWS,n,1)
      return
    }
    a.box(0,floor-1.1,.29,w+.14,base-floor+1.1,.71,fascia)
    a.box(0,base-.08,.46,w+.49,.18,1.03,0x514b43)
    if(!plates)return
    for(let i=0;i<5;i++)a.panel(0,base-.28-i*.16,.67,w+.08,.055,0x736257)
    const bays=Math.round(w/2.63),span=w/bays
    for(let i=0;i<bays;i++){
      const x=span*(i-(bays-1)/2)
      const [u,,v]=a.pt(x,0,.65),y=ground(u,v)-b.level!
      const door=side===5&&i===2||side===4&&i===1||side===2&&i%7===1
      if(door){
        a.glass(x,y+.05,.67,span-.21,base-y-1.03,2,1,0x3e4543,OFFICE)
        a.box(x,y,.81,span+.16,.13,.69,0xbcb2a4)
        for(const k of [-1,1])a.box(x+k*.14,y+1,.75,.054,.5,.068,0xc0ad8e)
      }else a.display(x,y+.23,.668,span-.14,base-y-1.24,side===5?8+2*(i%2):8+(i+side)%4)
    }
    if(side===5||side===4||side===2){
      const title=side===5?'Т А К Э':side===4?'КОФЕЙНЯ':'ДОМ МОЛОДЫХ УЧЁНЫХ'
      const x=side===2?w*.25:0,width=side===2?9.8:5.7
      a.sign(plates,x,base-.89,.71,width,.67,title,'#292929','#fff6db')
      a.panel(x,base-.96,.708,width,.036,0xe6ca8e,LIT)
    }
    if(side===5)a.tag(plates,w/2-1.6,base-.68,.71,f.house!.street+'|20',2.52,.38)
  })
}
