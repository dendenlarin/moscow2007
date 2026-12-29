import {Model, type Point} from './sights/geometry.ts'

/** Двухпалубный прогулочный теплоход семейства Р-51.
 * X к носу, Z к правому борту, ноль по высоте на ватерлинии. */
export function passengerShip(){
  const m=new Model()
  const enamel=0xe7e6de,roof=0xfffdf1,blue=0x1870a3,rim=0x2989be
  const porthole=0x324855,shaded=0x2a3641,dark=0x172b33
  // Шпангоуты от транца до форштевня. Ширина по верхней кромке
  // меняется плавно, борт над носовой частью слегка приподнят.
  const stations=[[-19.1,2.52,.62],[-17.9,3.15,.62],[-14.2,3.25,.62],
    [11.4,3.25,.72],[14.4,2.98,.85],[16.65,2.34,1],[18.1,1.39,1.16],[19.1,.08,1.28]]
  const vertex=(i:number,side:number,h:number):Point=>{
    const [x,z,r]=stations[i]
    return [x+Math.min(0,h)*Math.sign(x)*.87,r+h,side*(z*(1+Math.min(0,h)*.095))]
  }
  for(let i=1;i<stations.length;i++){
    m.face(0xc8cac4,vertex(i-1,1,0),vertex(i,1,0),vertex(i,-1,0),vertex(i-1,-1,0))
    for(const dir of [-1,1]){
      const a=dir===1?i-1:i,b=dir===1?i:i-1
      for(const [lo,hi,c] of [[-1.6,-.53,0x842f2a],[-.53,-.19,0xc0caca],[-.19,0,blue]]){
        m.face(c,vertex(a,dir,lo),vertex(b,dir,lo),vertex(b,dir,hi),vertex(a,dir,hi))
      }
      m.beam(vertex(i-1,dir,-.07),vertex(i,dir,-.07),.112,rim)
    }
  }
  m.face(enamel,vertex(0,-1,-1),vertex(0,1,-1),vertex(0,1,0),vertex(0,-1,0))
  m.box(5.3,.57,0,18,2.5,5.97,enamel)
  m.taper(15.15,.78,0,2.72,2.27,4.98,2.21,4.54,enamel)
  m.box(-10.2,.58,0,12.88,1.08,4.68,0xbbbdb6)
  m.box(-.61,2.94,0,30.77,.22,6.17,enamel,0xb4a897)
  m.box(15,3.01,0,3.06,.15,4.86,enamel,roof)
  m.box(-1.35,3.13,0,27.23,.84,6.12,enamel)
  m.box(11.13,3.42,0,4.63,1.68,5.67,enamel)
  m.box(11.3,4.1,0,4.38,1.12,5.36,dark)
  m.box(2,5.18,0,23.85,.13,6.06,blue,roof)
  m.box(11.1,5.39,0,.84,.21,.65,0xa5aaa2,roof)
  m.cyl(10.43,5.24,.15,.042,.56,enamel,6)
  m.cyl(10.43,5.68,.15,.097,.083,0xb1352a,8)
  m.beam([-17.24,2.88,0],[-17.92,4.78,0],.06,enamel)
  for(const [i,color] of [0xbb2c24,0x253d8b,roof].entries()){
    const y=4.31+i*.155
    for(const s of [-1,1])m.at(-18.41,y,0,s===1?0:Math.PI).panel(0,0,0,1.08,.16,color)
  }
  for(const side of [1,-1]){
    const f=m.at(0,0,0,side===1?0:Math.PI)
    for(let i=0;i<9;i++){
      const x=-2.51+i*1.94
      f.panel(side*x,1.235,2.991,1.69,1.42,0x718189)
      f.panel(side*x,1.31,2.995,1.58,1.263,i%4===0?0x5d7885:porthole)
      f.panel(side*x,2.41,2.998,1.58,.116,0x74939f)
    }
    f.panel(15.26*side,1.53,2.46,1.9,1.17,shaded)
    f.panel(11.25*side,4.12,2.696,3.88,1.02,0x213341)
    f.panel(11.18*side,4.12,2.706,.09,1.03,roof)
    f.panel(1.63*side,5.16,3.04,23.61,.12,rim)
    for(let k=0;k<8;k++){
      const x=-16.33+k*1.84
      f.box(x*side,1.3,2.81,.15,1.78,.24,enamel)
    }
    for(const y of [1.01,1.32,1.64])f.box(-11*side,y,3.01,15.29,.047,.046,blue)
    for(let i=0;i<7;i++)f.box((-17.95+i*2.35)*side,.65,3,.046,1.02,.051,enamel)
    for(let i=0;i<6;i++)f.box((-14.78+i*4.44)*side,3.91,2.81,.052,.53,.053,enamel)
    for(const h of [4.1,4.45])f.box(-3.64*side,h,2.85,22.72,.044,.045,0x9ca9aa)
    for(const x of [-7,-2.5,3.5,8])for(const d of [-1,1])
      f.beam([x*side,3.73,2.897],[x*side+d*.88,5.22,2.895],.12,blue)
    f.beam([-15*side,.68,2.83],[-12.6*side,3.12,2.83],.42,enamel)
    // Спасательные круги, скамьи и пассажиры под тентом.
    for(const x of [-14.14,10.96]){
      f.arc(side*x,3.74,3.08,.344,.209,0xd6442d,14,0,Math.PI*2)
      for(const dy of [-1,1])f.panel(side*x,3.74+dy*.265-.056,3.092,.109,.12,roof)
    }
    for(let k=0;k<7;k++){
      const x=-12+k*2.83
      f.box(x*side,3.16,1.72,.2,.9,1.22,0x677e93)
      f.box((x+.2)*side,3.49,1.72,.62,.1,1.22,0x946756)
      if((k+side)%3===0)continue
      f.box((x+.25)*side,3.6,1.94,.34,.49,.42,[0x485561,0xca9666,0xc7c8b7,0x963c28][k%4])
      f.cyl((x+.28)*side,4.08,1.94,.134,.24,0xa97b59,6)
      f.cyl((x+.28)*side,4.26,1.94,.141,.09,0x46362c,6)
    }
    for(const x of [1,3.8,6.6])f.box(side*x,5.3,1.95,1.88,.27,.54,0xe09572)
  }
  for(const dir of [1,-1]){
    const f=m.at(dir>0?13.5:9.1,4.17,0,dir*Math.PI/2)
    f.panel(0,0,0,5.28,.97,0x213341)
    for(let j=-2;j<=2;j++)f.panel(j*1.23,0,.017,.087,1.01,enamel)
  }
  return m.finish('Речной теплоход')
}
