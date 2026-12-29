import {Model,TAU,glazed,lit} from './geometry.ts'
import {belt} from './courts.ts'

export const chalk=0xf5ebd8, shade=0xbfae98, red=0x9d302c, brick=0xa04731,
  brown=0x713729, iron=0x302c30, zinc=0x666467, gold=0xc18a45, pitch=0x442f2b

// Контурная наборная гарнитура для световых коробов и накладных
// букв без общей опорной рейки. Сетка 6 × 8, отсчёт снизу.
const strokes:Record<string,string>={
  А:'003860 1353',Б:'6808005061635404',В:'00085867655404 5463615000',Г:'000868',
  Д:'0218586202 0200 6260',Е:'68080060 0454',
  Ж:'0807250100 6867456160 3830 2444',З:'17586755446351501001 2444',
  И:'08006860',Й:'08006860 193859',К:'0008 680460',Л:'00285860',М:'0008336860',
  Н:'0008 0464 6860',О:'105061675818070110',П:'00086860',Р:'00085867655303',
  С:'6758180701105061',Т:'0868 3830',У:'0833 6810',Ф:'3830 120306175766635212',
  Х:'0860 0068',Ц:'08026268 6260',Ш:'08006068 3830',Ы:'08004051534404 6860',
  Ь:'08005061635404',Я:'60681807051464 3400',7:'086820',6:'581803105061635404'
}

export function legend(f:Model,label:string,w:number,h:number,c:number){
  const dx=w/label.length,b=Math.min(h*.122,dx*.166),width=Math.min(dx*.707,h*.73)
  for(let k=0;k<label.length;k++){
    const char=label[k],x=(k+.5)*dx-w/2
    if(char==='.')f.panel(x,0,0,b,b,lit(c))
    for(const run of strokes[char]?.split(' ')??[]){
      const point=(i:number)=>[x+(Number(run[i])/6-.5)*width,Number(run[i+1])*h/8]
      for(let i=2;i<run.length;i+=2){
        const [u,v]=point(i-2),[s,t]=point(i),len=Math.hypot(s-u,t-v)
        if(!len)continue
        const a=(s-u)*b/(2*len),d=(t-v)*b/(2*len)
        f.face(lit(c),[u-a+d,v-d-a,0],[s+a+d,t+d-a,0],[s+a-d,t+d+a,0],[u-a-d,v-d+a,0])
      }
    }
  }
}

// Видна кладка загорского кирпича. Вдали швы не должны дробить весь
// силуэт, поэтому объединяем несколько рядов в одну полосу близкого тона.
export function courses(m:Model,w:number,base:number,end:number){
  for(let i=0,y=base+.12;y<end-.04;i++,y+=.24){
    m.panel(0,y,.014,w,.042,i%4===0?0x823928:0x903e2b)
    if(i%3===0){
      const x=w*(((i*19+3)%37)/37-.5)*.8
      m.panel(x,y+.051,.016,Math.min(w*.17,1.12),.128,i%2?0xa64c34:0x933d2e)
    }
  }
}

export function windowFrame(m:Model,x:number,y:number,w:number,h:number,i:number){
  const f=m.at(x,y,0), glass=[0x69757a,0x899093,0x596d79,0x7d8383][i%4]
  f.panel(0,-.165,.028,w+.36,h+.34,shade)
  f.panel(0,0,.052,w,h,glazed(glass))
  f.panel(0,.01,.067,w-.05,h*.64,glazed(i%3?0xb7afa2:0x859091))
  for(const s of [-1,1]){
    f.panel(s*(w*.5-.09),.02,.08,.115,h*.63,i%2?0xcfc2a9:0xada99f)
    f.box(s*(w*.5+.062),-.145,.095,.17,h+.295,.23,chalk)
  }
  for(let k=1;k<11;k++)f.panel(w*(k/11-.5),.016,.083,.012,h*.63,i%3?0xa9a197:0x758890)
  f.box(0,h+.053,.1,w+.37,.19,.26,chalk)
  f.box(0,-.123,.133,w+.38,.172,.31,chalk)
  f.panel(0,h*.65,.113,w,.086,chalk)
  if(w>1.46)f.panel(0,0,.12,.064,h*.65,chalk)
}

export function cornice(f:Model,w:number,y:number){
  belt(f,w,y-.73,.125,.095,shade)
  belt(f,w,y-.64,.195,.16,chalk)
  belt(f,w,y-.48,.26,.23,shade)
  for(let x=-w/2+.24;x<w/2;x+=.64)f.box(x,y-.425,.315,.24,.155,.14,chalk)
  belt(f,w,y-.255,.39,.2,chalk)
  belt(f,w,y-.055,.44,.085,zinc)
}

export function door(m:Model,x:number,y:number,w:number,dark=false){
  const f=m.at(x,y,0),wood=dark?0x55352e:0xab692f
  f.panel(0,-.07,.026,w+.1,2.93,iron)
  for(const s of [-1,1]){
    const a=f.at(s*w*.246,0,.052)
    a.panel(0,.027,0,w*.472,2.72,wood)
    a.panel(0,1.034,.022,w*.36,1.55,glazed(dark?0x483e36:0x615044))
    a.panel(0,.19,.027,w*.34,.69,dark?pitch:0x875024)
    a.panel(0,.245,.043,w*.29,.58,wood)
    a.panel(0,.032,.056,w*.45,.168,dark?zinc:gold)
    a.box(-s*w*.178,.9,.085,.044,.39,.11,gold)
  }
}

export function lamp(f:Model,x:number,y:number){
  const m=f.at(x,y,0)
  m.box(0,-.22,.076,.24,.45,.17,iron)
  m.beam([0,0,.12],[0,0,.62],.076,iron)
  m.lathe(0,.56,[[-.16,.025],[.1,.145],[.18,.18],[.72,.265],[.78,.28],[.91,.042],[1,.035]],
    6,(_,j)=>j===2?lit(0xffe6b5):iron)
  m.at(0,0,.56).around(6,.176,a=>a.beam([0,.17,0],[0,.73,.088],.037,iron))
}

// Собственные графические афиши. Цветные клинья, круг и силуэт маски
// читаются даже на тех щитах, где наборный текст был бы мельче пикселя.
export function poster(m:Model,x:number,y:number,w:number,h:number,i:number,title?:string){
  const f=m.at(x,y,0),bg=[0x732f35,0x223449,0xd1a764,0xf2e5c4,0x312a31][i%5],
    fg=i%5===2||i%5===3?0x30242b:chalk, accent=i%3?0xc84431:0xe9a455
  f.box(0,0,.059,w,h,.14,iron)
  f.panel(0,.044,.14,w-.088,h-.088,shade)
  f.panel(0,.08,.156,w-.16,h-.16,bg)
  const u=w-.18,v=h-.19
  const r=Math.min(u*.303,v*.193),cx=(i%2?.111:-.111)*u
  const a=f.at(cx,h*.477,.19)
  if(i%3===0){
    // Занавес и круг рампы, на его фоне голова и плечи.
    f.face(accent,[u*.5,v*.217,.168],[u*.467,h*.772,.168],[u*.221,h*.772,.168])
    f.face(accent,[-u*.5,v*.217,.168],[-u*.221,h*.772,.168],[-u*.467,h*.772,.168])
    a.arc(0,0,0,r,0,fg,20,0,TAU)
    a.arc(0,r*.268,.014,r*.387,0,bg,12,0,TAU)
    a.arc(0,-r*.899,.022,r*.856,0,bg,10)
  }else if(i%3===1){
    // Полумесяц и кулисы.
    a.arc(0,0,0,r,0,fg,20,0,TAU)
    a.arc(r*.382,r*.144,.017,r*.863,0,bg,18,0,TAU)
    for(let k=0;k<4;k++)f.panel(u*(-.425+k*.064),v*.246,.171,u*.038,v*(.216+k*.088),accent)
    a.star(.641*r,.339*r,.052,.245*r,accent)
  }else{
    // Наклонные лучи софитов пересекаются над сценой.
    f.face(accent,[-u*.46,v*.26,.17],[-u*.046,v*.26,.17],[u*.341,h*.747,.17])
    f.face(fg,[u*.074,v*.246,.18],[u*.43,v*.246,.18],[-u*.258,h*.733,.18])
    f.arc(0,h*.478,.203,r*.493,r*.327,fg,14,0,TAU)
  }
  if(title)legend(f.at(0,h*.789,.232),title,u*.884,v*.122,fg)
  else for(let j=0;j<2;j++)f.panel(0,h*(.78+j*.076),.204,u*(j?.597:.81),v*(j?.026:.059),fg)
  for(let k=0;k<3;k++)f.panel(0,.11+v*(.045+k*.046),.197,u*(k===1?.59:.84),v*.019,fg)
}

// Металлические фермы и чёрные репертуарные щиты над карнизом.
export function banners(m:Model,w:number,titles:[string,number][]){
  for(const y of [.13,1.32])m.box(0,y,-.28,w,.064,.063,iron)
  const count=Math.ceil(w/2.34),step=w/count
  for(let i=0;i<=count;i++){
    const x=-w/2+i*step
    m.box(x,0,-.28,.07,1.48,.065,iron)
    m.beam([x,1.38,-.29],[x,0,-1.58],.061,iron)
    if(i<count)m.beam([x,.08,-.28],[x+step,1.31,-.28],.059,iron)
  }
  let l=-w*.5
  for(const [text,width] of titles){
    const a=m.at(l+width*.5,.42,0)
    a.box(0,0,-.108,width-.05,1.19,.224,0x211f25)
    legend(a.at(0,.22,.043),text,width-.38,.7,chalk)
    a.box(0,-.072,.09,.38,.081,.21,iron)
    a.panel(0,-.054,.208,.31,.043,lit(chalk))
    l+=width
  }
}

/** Набор из отдельных коробов на углу. Верхний куб подвешен
 * к вынесенной от стены чёрной ферме. */
export function blade(m:Model){
  for(const x of [-.38,.38]){
    m.box(x,2.4,-.48,.06,9.81,.06,iron)
    m.beam([x,9.71,-3],[x,12.12,-.49],.073,iron)
    m.beam([x,2.5,-.51],[x,3.8,.47],.085,iron)
    m.box(x,12.1,-.82,.095,.105,3.64,iron)
    m.beam([x,12.1,-.46],[x*8,10.52,-2.46],.064,iron)
    m.beam([x,10.07,-.46],[x*8,10.52,-2.46],.068,iron)
    m.beam([x*4,11.418,-1.318],[x*4,10.12,-1.318],.056,iron)
    m.beam([x*4,10.12,-1.318],[x*6.4,10.847,-2.008],.051,iron)
  }
  m.box(0,4,.09,.797,8.225,.94,iron)
  m.box(0,12.12,.131,.142,.89,.174,iron)
  const label=' НА  ТАГАНКЕ '
  for(let i=0;i<label.length;i++){
    const a=m.at(0,11.58-i*.624,.09)
    a.box(0,0,0,.83,.587,.988,lit(0xfaf0df))
    for(const s of [-1,0,1]){
      if(label[i]===' ')continue
      const b=a.at(0,0,0,s*Math.PI/2)
      legend(b.at(0,.088,s?.439:.517),label[i],.58,.425,0xc3362c)
    }
  }
  m.box(0,12.96,.14,1.32,1.31,1.32,iron)
  m.at(0,0,.14).walls(1.32,1.32,a=>{
    a.panel(0,13,.022,1.23,1.23,lit(chalk))
    a.panel(0,13.23,.047,.79,.79,lit(0xb72d27))
  })
  for(const s of [-1,1]){
    m.beam([0,12.18,.2],[s*1.14,12.91,.3],.056,iron)
    m.box(s*1.14,12.86,.3,.22,.16,.24,iron)
  }
}
