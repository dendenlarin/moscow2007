import {inside} from '../math.ts'
import {academic,foundation} from './landmarks.ts'

// Узел метро стоит у верхней ступени. Второй конец марша задаёт направление.
// В модели верхняя ступень находится на +5,26 м от центра выреза.
function entrance(seed:number,x:number,z:number,bottomX:number,bottomZ:number,side=0,depth=-5.26){
  const rotation=Math.atan2(x-bottomX,z-bottomZ),c=Math.cos(rotation),s=Math.sin(rotation)
  return {seed,node:{x,z},rotation,x:x+side*c+depth*s,z:z-side*s+depth*c}
}

// Чтобы мощение не выходило на дорогу, три марша смещены от оси на 35–80 см.
export const portals=[
  entrance(18820,-2884,6810,-2889.7,6819.4),
  entrance(203,-2900.3,6836.9,-2893,6825),
  entrance(18822,-2840.2,6830.1,-2846.2,6840),
  entrance(204,-2861.9,6866,-2854.9,6854.4,.35),
  entrance(18744,-2953.1,7015.7,-2958.3,7024.5,-.8),
  entrance(189,-2966.1,7037.9,-2961.7,7030.4,.6),
  // Спуски на западной стороне до появления навесов.
  entrance(36833,-2993.9,6989.1,-3000.5,7000.7),
  entrance(36835,-3011.2,7017.4,-3003.7,7004.8)
]
function opening(p:Float32Array){return [p[6],p[7],p[4],p[5],p[2],p[3],p[0],p[1]]}
export const academicCuts=portals.map(v=>{
  const p=foundation(v,0,0,5.92,10.46,0).p
  return opening(p)
})
// Первая чаша за Гримау, 14. Вторая во дворе домов 25 и 27.
// Третья обозначена точкой, её радиус восстановлен по дуге дорожки.
const northRim:number[]=[]
for(let i=0;i<32;i++){
  const t=i*Math.PI/16
  northRim.push(-2677.2+Math.cos(t)*8.55,6422.7+Math.sin(t)*8.55)
}
export const pools=[
  {x:-2709,z:6810,height:.62,p:new Float32Array([
    -2710.1,6799.3,-2713.3,6800.4,-2714,6802.8,-2720.7,6811.2,-2718.7,6817.1,
    -2713.3,6819.3,-2706.6,6819,-2702.3,6817.1,-2698.7,6812.6,-2697.9,6807.9,
    -2699.9,6804.5,-2702.8,6801.7,-2706,6800])},
  {x:-2729.2,z:6616.2,height:.44,p:new Float32Array([
    -2725.8,6613.4,-2732,6614.3,-2733,6617.6,-2730.9,6619.6,-2729.2,6619.2,-2724.8,6615.2])},
  {x:-2677.2,z:6422.7,height:.57,p:new Float32Array(northRim)}
]
export const courtyardMonument={x:-2702.8,z:6634.3,rotation:-1.367}
// Экспонат на площадке перед «Севастопольцем». Нужен также для коллизий,
// чтобы при въезде со стороны Большой Черёмушкинской машина его объезжала.
export const exhibition=foundation(academic.sevastopolets,-8.8,3.54,7.66,4.36,2.48)
export const academicBases=[
  exhibition,
  ...pools,foundation(courtyardMonument,0,0,1.56,1.5,4.35),
  ...portals.map(v=>foundation(v,0,0,6.42,10.97,1.08)),
  foundation({x:-2893.8,z:6798.7,rotation:1.036},0,0,4,2.4,3.1),
  foundation(academic.hochimin,0,.61,20,11.4,.91),
  foundation(academic.hochimin,0,0,7.2,.92,9.1)
]
export const apron=[-2874.3,6917.9,-2837.5,6940.2,-2816.7,6903.4,-2855.6,6882.1]
export const inSquare=(x:number,z:number)=>x>=-2875&&x<=-2816&&z>=6882&&z<=6941&&inside(x,z,apron)
const radius=8.4
const minX=Math.min(...portals.map(p=>p.x))-radius,maxX=Math.max(...portals.map(p=>p.x))+radius
const minZ=Math.min(...portals.map(p=>p.z))-radius,maxZ=Math.max(...portals.map(p=>p.z))+radius
export const nearExit=(x:number,z:number)=>x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ&&
  portals.some(p=>(x-p.x)**2+(z-p.z)**2<radius**2)
export const metroExit=(x:number,z:number,seed:number)=>
  portals.some(p=>p.seed===seed&&Math.abs(p.node.x-x)<.15&&Math.abs(p.node.z-z)<.15)
