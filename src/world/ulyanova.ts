import {area} from '../math.ts'
import {HOUSE,PATH,decodeFeature,type Feature} from './tiles.ts'

// Чётная сторона после площади. Номера стен и дециметры отсчитываются
// в исходном контуре. У 16 и 14 количество подъездов из паспортов домов,
// их места остаются расчётными, в справку об обмеренных входах не попадают.
const homes=[
  {index:803,way:189109235,no:'12 к2',year:1950,streetWall:0,doors:[3,8,3,215],
    p:[-3277,6790.5,-3283.5,6800.9,-3289.5,6797.3,-3308.5,6785.6,-3313.4,6782.6,-3307,6772.1]},
  {index:581,way:35575108,no:'10/1 к2',year:1950,streetWall:5,doors:[2,8,2,192],
    p:[-3351,6759.6,-3346.2,6762.6,-3329.2,6773,-3321.8,6777.5,-3315.4,6767,-3344.6,6749.2]},
  {index:583,way:35575130,no:'10/1 к1',year:1951,streetWall:1,doors:[3,120,4,114,8,8,9,145,10,133],
    p:[-3365.1,6704.3,-3321.4,6731,-3327.7,6741.2,-3338.6,6734.5,-3349,6728.2,-3356,6723.9,
      -3354.6,6721.8,-3356.5,6720.7,-3358.7,6719.3,-3366.8,6732.3,-3374.1,6744.3,-3379,6752.3,-3390.3,6745.4]},
  {index:768,way:107575336,no:'18 к1',streetWall:8,doors:[2,8,2,134,5,114],
    p:[-3123.1,6889.8,-3118.8,6882.8,-3111.5,6870.7,-3107.5,6873.2,-3108.8,6875.3,
      -3098.4,6881.6,-3094.6,6884,-3088.2,6873.5,-3117.3,6855.8,-3134.1,6883.1]},
  {index:578,way:35575088,no:'16 к1',streetWall:1,old:[2,120,2,361],
    doors:[2,120,2,361,7,84,7,251,5,18],
    p:[-3180.1,6817.4,-3137.4,6843.5,-3162.5,6884.5,-3173.9,6877.5,
      -3154.2,6845.4,-3157.2,6843.5,-3158.8,6846.1,-3187.1,6828.8]},
  {index:579,way:35575091,no:'14 к1',streetWall:3,old:[1,162],doors:[1,81,1,233],
    p:[-3232.3,6801,-3204.7,6817.8,-3197.8,6806.5,-3225.4,6789.7]},
  {index:580,way:35575103,no:'12 к1',streetWall:5,doors:[2,8,2,158],
    p:[-3277.1,6773.6,-3269.7,6778.1,-3255.5,6786.7,-3248.7,6790.9,-3241.8,6779.7,-3270.2,6762.3]}
]
const same=(a:ArrayLike<number>|undefined,b:number[])=>!!a&&a.length===b.length&&b.every((v,i)=>Math.abs(a[i]-v)<.04)

export function ulyanovaHome(f:Feature,original=false){
  const h=f.house
  if(h?.street!=='улица Дмитрия Ульянова'||f.kind!==HOUSE||f.style!==1||h.roof||h.design||
     f.volumes||f.arcade||f.holes)return
  const site=homes.find(o=>o.no===h.no&&f.seed===(o.way&65535))
  if(!site||!same(f.p,site.p)||Math.hypot(f.x-(f.minX+f.maxX)/2,f.z-(f.minZ+f.maxZ)/2)>.05)return
  const low=site.no==='18 к1'
  if(h.year!==(site.year??(low?1951:1952))||h.levels!==(low?3:4)||Math.abs(f.height-(low?11.5:15))>.05)return
  if(site.old?!f.entrances&&same(f.estimatedDoors,original?site.old:site.doors):
     !f.estimatedDoors&&same(f.entrances,site.doors))return site
}

type Layer=(Feature|undefined)[]
// За домами проходит одна ось 37905. Доводим дорожки до неё, чтобы
// карта, посадки и стоянка у второго крыльца 14 к1 видели тот же проход.
export function ulyanovaWalks(houses:Layer,grounds?:Layer){
  const lane=grounds?.[1174]
  if(grounds&&(lane?.kind!==PATH||lane.style!==2||lane.seed!==37905||
    !same(lane.p,[-3273.2,6783.9,-3259.9,6792,-3259,6792.5,-3211.4,6821.4,-3163.8,6850.3])))return
  for(const site of homes){
    const f=houses[site.index]
    if(!site.old||!f||ulyanovaHome(f,true)!==site)continue
    const twin=site.no==='14 к1',old=grounds?.[1192]
    if(twin&&grounds&&(old?.kind!==PATH||old.seed!==f.seed||old.style!==4||
        !same(old.p,[-3219.2,6810.6,-3221.9,6815])))continue
    f.estimatedDoors=site.doors.slice()
    if(!grounds)continue
    // Два подхода на боковом фасаде 16 к1 уже есть. В нише идём
    // прямо до выхода из внутреннего угла, затем к концу проезда.
    const p=f.p,d=Math.sign(area(p))
    for(let k=twin?0:4;k<site.doors.length;k+=2){
      const j=site.doors[k]*2,i=j-2,offset=site.doors[k+1]/10
      const dx=p[j]-p[i],dz=p[j+1]-p[i+1],w=Math.hypot(dx,dz)
      const points:number[]=[]
      let x=0,z=0
      const add=(u:number,v:number)=>{
        const a=Math.round(10*u),b=Math.round(10*v)
        points.push(a-x,b-z)
        x=a;z=b
      }
      const out=(r:number)=>add(p[i]+(offset*dx+d*r*dz)/w,p[i+1]+(offset*dz-d*r*dx)/w)
      out(1.35)
      if(j===10){out(4.35);add(-3163.8,6850.3)}
      else out(twin?6.56:6.2)
      const path=decodeFeature([PATH,4,0,f.seed,...points],0,0)
      if(twin&&k===0)grounds[1192]=path
      else grounds.push(path)
    }
  }
}
