import type {Model} from './geometry.ts'

// Узкие прямые штрихи для разрядки над входами. На крыше видны также
// тыльная сторона букв и боковые грани металлических коробов.
const paths:Record<string,string>={
  А:'002640 1232',В:'00063645443303 3342413000',Г:'000646',
  Д:'0116364101 0100 4140',Е:'46060040 0333',Ж:'062300 2620 462340',
  И:'06004640',Й:'06004640 172637',К:'0006 460340',Л:'00163640',М:'0006234640',
  Н:'0006 0343 4046',О:'103041453616050110',П:'00064640',Р:'00063645443303',
  С:'4536160501103041',Т:'0646 2620',У:'0623 461000',Ф:'2026 051535454232120205',
  Х:'0046 0640',Ц:'06014146 4140',Ш:'06004046 2026',Ы:'06003342413303 4640',
  Ь:'06003041423303',Я:'40461605041343 2300',1:'042620 1030',5:'460603334241301001',
  9:'41301001 4145361605041343',0:'103041453616050110',2:'0516364544030040',
}

export function inscription(m:Model,text:string,w:number,h:number,c:number,depth=0){
  const step=w/text.length,unit=Math.min(step/5.65,h/6),r=unit*(depth?.61:.48)
  for(let i=0;i<text.length;i++){
    const strokes=paths[text[i]]
    if(!strokes)continue
    const x=(i+.5)*step-w/2-2*unit
    for(const run of strokes.split(' '))for(let k=2;k<run.length;k+=2){
      const a=x+Number(run[k-2])*unit,b=Number(run[k-1])*h/6
      const u=x+Number(run[k])*unit,v=Number(run[k+1])*h/6
      const f=r/Math.hypot(u-a,v-b),dx=(u-a)*f,dy=(v-b)*f
      if(depth)m.beam([a-.46*dx,b-.46*dy,0],[u+.46*dx,v+.46*dy,0],2*r,c,depth)
      else m.face(c,[a-dx+dy,b-dy-dx,0],[u+dx+dy,v+dy-dx,0],
        [u+dx-dy,v+dy+dx,0],[a-dx-dy,b-dy+dx,0])
    }
  }
}
