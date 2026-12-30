import {HOUSE,type Feature} from './tiles.ts'

/** Храм Троицы в Старых Черёмушках, Шверника, 17 к1. Соседние корпуса с2 и с3 другие. */
export const isTemple=(f:Feature)=>f.seed===32944&&f.house?.street==='улица Шверника'&&f.house.no==='17 к1'

// Местные метры: s от западной стены трапезной на восток, w от оси храма на юг.
export const east=(s:number)=>-1631.8+s
export const south=(w:number)=>6519.3+w

/** Главный куб, приделы, апсиды. Запад и ширина взяты с карты, восток по снимкам. */
export const plan={trapeza:7.3,side:10.7,chapel:13.8,nave:[12.2,23.8],half:5.25,
  porch:-5.7,porchHalf:3.25,
  small:{s:14.9,w:8,r:2.7},wing:{s:25.2,w:3.4,r:1.85},apse:{s:26.3,w:0,r:3}} as const

/** На карте у куба одна короткая апсида. На снимках их три, средняя
 * выступает дальше, а у северной и южной стен стоят крытые лестницы. */
export function templeOutline(layers:(Feature|undefined)[][]){
  // Чуть внутрь от видимых стен, чтобы общий цоколь не совпадал с ними.
  const inset=.04,{small,wing,apse,half}=plan
  const east1=plan.nave[1]-inset,side=plan.side-inset,porch=plan.porchHalf-inset
  const arc=(c:{s:number;w:number;r:number},angles:number[])=>angles.map(a=>{
    const t=a*Math.PI/180
    return [c.s+(c.r-inset)*Math.sin(t),c.w+(c.r-inset)*Math.cos(t)]
  })
  const lower=[[plan.porch+inset,porch],[inset,porch],[inset,side],
    ...arc(small,[0,30,60,90]),[east1,small.w-inset],[east1,half],
    ...arc(wing,[0,40,75]),...arc(apse,[14,40,65])]
  const ring=[...lower,[apse.s+apse.r-inset,0],...lower.map(([s,w])=>[s,-w]).reverse()]
  for(const layer of layers)for(const f of layer){
    if(f?.kind!==HOUSE||!isTemple(f)||f.p.length!==66||Math.hypot(f.p[0]+1637.5,f.p[1]-6523.1)>.2)continue
    f.p=new Float32Array(ring.flatMap(([s,w])=>[east(s),south(w)]))
    f.minX=east(plan.porch)
    f.maxX=east(apse.s+apse.r)
    f.minZ=south(-plan.side)
    f.maxZ=south(plan.side)
  }
}
