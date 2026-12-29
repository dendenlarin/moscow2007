import {ground} from '../world/relief.ts'
import {CURRENT} from '../world/houses.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,LIT,SLABS,tint} from './batch.ts'
import type {Address} from './plates.ts'

// В атласе 0–15 — витрины, 16–23 — прилавки, входы и соседние отделы.
const dining=[8,9,10,11] as const
const styles={
  books:['ДОМ КНИГИ',0x783c31,'#862e29',[4]],
  pharmacy:['АПТЕКА',0x307562,'#186348',[16,17,16,16]],
  bank:['БАНК',0x344c65,'#203c60',[12,23]],
  sber:['СБЕРБАНК',0x327552,'#1b6541',[23,12]],
  food:['ПРОДУКТЫ',0x85352e,'#902f2a',[14,21]],
  market:['УНИВЕРСАМ',0xbb4533,'#b23325',[21,14,21]],
  frost:['МОРОЗКО',0x304f99,'#304f99',[14,null,14]],
  mall:['ТОРГОВЫЙ ЦЕНТР',0x286080,'#235b80',[0,1,2,3,...dining]],
  goods:['МАГАЗИН',0x244762,'#213d5c',[0,7,1,3]],
  auto:['АВТОМАРКЕТ',0x85352e,'#902f2a',[22,null]],
  computer:['POLARIS',0x244474,'#193b73',[13]],
  cafe:['КАФЕ',0x733e34,'#7f3023',dining],
  coffee:['КОФЕ ХАУЗ',0x663827,'#512919',dining],
  tavern:['КОРЧМА',0x9b442e,'#85361f',dining],
  club:['СТАРАЯ ЕВРОПА',0x652639,'#591e31',dining],
  berry:['КРЫЖОВНИК',0x557430,'#496425',dining],
  post:['ПОЧТА   117449',0x275286,'#153e79',[null]],
  studio:['ЛОТОС',0x773c5d,'#803959',[null]],
  plaque:['ОДЕОН',0x773c5d,'#803959',[null]]
} as const

// Окраска фризов приблизительная, название и адрес сверены отдельно.
const pharmacyPaint:Record<number,readonly [number,string]>={
  17977:[0x366581,'#275570'], 6529:[0x2d6457,'#2d6457'],
  39133:[0x258665,'#198565'], 30008:[0x136888,'#106287'],
  44457:[0x435f83,'#344f79'], 58341:[0x458456,'#347747'],
  16264:[0x277473,'#196866'], 54417:[0x21708e,'#1d6b8b'],
  1848:[0x328639,'#288537'], 7366:[0x903735,'#972b2e']
}

// Адреса 2005–2012 годов. Центры и углы рассчитаны по наружным стенам
// первого этажа современной карты. Места дверей и оформление условны.
// Ключ дома, центр витрины, поворот, ширина, длина подхода, тип, надпись.
function shop(seed:number,x:number,z:number,r:number,w:number,path:number,
              kind:keyof typeof styles,name?:string){
  const [label,paint,back,slots]=styles[kind]
  const [color,bg]=kind==='pharmacy'&&pharmacyPaint[seed]||[paint,back]
  return {seed,x,z,r,w,path,kind,color,bg,slots,title:name??label,c:Math.cos(r),s:Math.sin(r)}
}
type Store=ReturnType<typeof shop>
export const shops=[
  shop(7365,-3129.39,7333.61,-2.12499,17,15,'books'),
  shop(7365,-3137.76,7347.13,-2.12499,10,18,'bank'),
  shop(7365,-3179.46,7414.53,-2.12299,10,14,'pharmacy','АПТЕКА ТАМАРА ФАРМ'),
  shop(7366,-3104.49,7285.84,-2.12468,11,12,'bank','МКБ'),
  shop(7366,-3063.31,7219.22,-2.12585,13,13,'pharmacy','ПЕРВАЯ ПОМОЩЬ'),
  shop(7368,-3377.25,7605.03,1.03112,13,14,'sber'),
  shop(7369,-3315.65,7636.65,-2.10364,14,16,'bank'),
  shop(54417,-3451.49,7856.21,-2.11071,10,15,'pharmacy','РИГЛА'),
  shop(54527,-2449.69,7260.98,2.59831,12,4,'food'),
  shop(54527,-2429.61,7273.11,2.59831,10,4,'pharmacy','АВЕСТА-МЕДИКА'),
  shop(17977,-3599.24,6438.06,-2.36695,19,5,'books','АКАДЕМКНИГА'),
  shop(17977,-3581.2,6420.41,-2.36695,12,5,'pharmacy','АПТЕКА № 5'),
  shop(7771,-2762.95,6594.59,-1.76439,13,25,'pharmacy','СЕМЕЙНАЯ АПТЕКА'),
  shop(6529,-2874.2,6083.8,.77351,11,9,'pharmacy','СТОЛИЧНЫЕ АПТЕКИ'),
  shop(39133,-2552.62,7198.64,2.59989,11,5,'pharmacy','МЕДБИОЛАЙН'),
  shop(30008,-3566.34,7914.68,1.01305,11,15,'pharmacy','АПТЕКА  36,6'),
  shop(38753,-2640.3,8116.45,2.5941,16,6,'club'),
  shop(54219,-2994.02,7892.44,2.59757,12,5,'pharmacy','ФАРМ-СЕРВИС   24 ч'),
  shop(1848,-1954.59,6495.49,-.53548,13,20,'pharmacy','ФАРМА ЛАКС'),
  shop(58341,-3423.42,7935.19,-2.12245,12,8,'pharmacy','ДИАСФАРМ'),
  shop(16264,-2015.2,7535.75,2.5572,10,15,'pharmacy','АПТЕКА № 258'),
  shop(17487,-3268.6,6148.15,-2.34364,12,8,'cafe','БОТИК ПЕТРА'),
  // Вавилова, 23 с1. Уличная стена нового составного контура.
  shop(43334,-2927.83,5766.29,-2.34302,13,7,'sber'),
  shop(6530,-3053.02,6264.18,.7875,17,11,'auto'),
  shop(6530,-3021.29,6232.31,.7875,11,11,'food'),
  shop(17470,-2794.7,6700.52,-1.7641,14,13,'goods','FiNN FLARE'),
  shop(17466,-2748.41,6476.7,-1.77741,16,16,'cafe','МОНТЕ-КРИСТО'),
  shop(31935,-2299.91,7750.59,.5257,10,4,'food'),
  shop(38748,-2691.28,8097.76,2.59509,12,21,'food'),
  shop(1253,-2622.81,8075.13,-.56076,7,5,'food'),
  shop(16251,-2007.41,7609.98,1.06067,10,20,'pharmacy'),
  // Новочерёмушкинская, 20/23. Точка аптеки спроецирована на стену нижней секции.
  shop(44804,-2601.79,7575.55,1.01938,10,8,'pharmacy','ФАРМАДЕНТ'),
  shop(44457,-3379.31,8109.72,-.55393,11,11,'pharmacy','МЕДЛАБОР'),
  shop(44457,-3427.38,8072.41,-2.09382,11,7,'computer'),
  shop(57906,-2485.145,6539.465,-2.087032,10,4.35,'bank','ВЛАДИМИРСКИЙ ПРОМЫШЛЕННЫЙ БАНК'),
  shop(4716,-2969,8354.48,-.53428,17,11,'food','БИЛЛА'),

  // Шверника, Винокурова и Большая Черёмушкинская.
  shop(7808,-2218.557,6392.845,2.603045,14,11,'food'),
  shop(1848,-1940.548,6503.816,-.535472,15.8,18,'cafe','АРГО'),
  shop(1848,-1968.162,6487.433,-.535472,13.2,18,'post'),
  // У длинной стены проходит кольцо. Вход с восточного торца.
  shop(43178,-2311.9,6787.15,1.02895,10,7,'market','НЯМ-НЯМ'),
  shop(42527,-2048.167,6857.766,-.553224,13.2,19,'food'),
  // Слева от остановочного павильона на Винокурова.
  shop(42532,-1708.4684,7070.8213,-.553224,10.5,15,'goods'),
  shop(42517,-1460.83,6530.73,-1.14873,11.4,10,'food'),
  shop(42544,-1486.806,6357.699,-.96801,9.5,7,'pharmacy','АПТЕЧНЫЙ ПУНКТ'),

  // Кедрова, Кржижановского, Новочерёмушкинская и Профсоюзная.
  shop(54514,-3233.865,7199.585,-.559569,30.5,21,'frost'),
  shop(55554,-3008.583,7398.723,2.605982,13.4,7,'studio'),
  shop(54498,-2970.97,7362.741,2.602449,2.2,3.8,'plaque'),
  shop(39211,-2919.422,7889.124,-.547209,17.4,8,'berry'),
  shop(39046,-2819.286,7801.459,-.539869,20.2,5,'food'),
  shop(54515,-3129.85,7189.1,1.036133,26,15,'mall'),
  shop(7364,-3197.309,7305.836,1.031977,17.3,12,'coffee'),
  shop(7364,-3197.167,7285.287,2.606717,18,10,'tavern','КОРЧМА   ТАРАС БУЛЬБА'),
  shop(54096,-3362.494,7705.502,-2.124044,16,12,'tavern','ДА ЧИККО'),
  shop(54417,-3435.649,7829.777,-2.110712,13,13,'cafe','НИ-ШАЛИ'),
  shop(4842,-3350.658,7234.081,-2.122451,13.7,4.2,'tavern','ЗАПОРОЖСКАЯ СЕЧЬ'),
  shop(7347,-3697.491,7418.312,-.549398,12,4.5,'food'),
  shop(39037,-2776.707,7869.682,1.036866,14,5,'cafe','ГАНС И МАРТА'),
  shop(38747,-2735.5,8057.95,2.597218,23,9,'food','УНИВЕРСАМ  ОСТРОВ'),

  // Проспект 60-летия Октября, Губкина, Ивана Бабушкина и угол Львова.
  shop(43984,-2651,5497.95,-1.768996,20,14,'cafe','ЧЕРНОМОРСКАЯ РИВЬЕРА'),
  shop(55352,-2538.1,5703.35,-1.79197,11,5,'cafe','БАГЕТ'),
  shop(18027,-2853.3,6298.9,1.930302,16,4,'market','РЫНОК'),
  shop(32935,-3279.836,6304.48,2.37674,10,6,'sber'),
  shop(40320,-3539.4,6993.6,-2.133294,8.5,10,'food'),
  shop(4845,-3719.668,7289.927,-2.13279,14,8,'tavern','КАРЛ БАЛЛИНГ'),
  shop(54547,-3230.418,6999.973,1.029489,10,3.2,'bank','БАНК СЛАВИЯ')
]
const rows=new Map<number,Store[]>()
for(const item of shops){
  const list=rows.get(item.seed)??[]
  list.push(item)
  rows.set(item.seed,list)
}

// На карте встречаются разные контуры с одинаковыми младшими битами ID.
export function frontage(f:Feature){
  const row=rows.get(f.seed)
  if(!row||!f.house||!(f.house.flags&CURRENT))return
  const {x,z}=row[0]
  if(x>=f.minX-.2&&x<=f.maxX+.2&&z>=f.minZ-.2&&z<=f.maxZ+.2)return row
}

export function approach(x:number,z:number,parkingHeading?:number){
  if(x< -3800||x> -1350||z<5450||z>8400)return false
  // Перед входом в «Салют» вид с проезда на афиши остаётся открытым.
  if(Math.abs(x+3065)<12&&Math.abs(z-7490)<13){
    const u=x+3061.59,v=z-7484.99,d=v*.86-u*.51
    if(d>0&&d<12&&Math.abs(u*.86+v*.51)<5.4)return true
  }
  for(const a of shops){
    const u=x-a.x,v=z-a.z
    if(Math.abs(u)>30||Math.abs(v)>30)continue
    const d=u*a.s+v*a.c,side=Math.abs(u*a.c-v*a.s)
    if(d< -3.4||d>a.path+4.3||side>a.w*.5+3.9)continue
    let hw=0,hd=0
    if(parkingHeading!==undefined){
      // Проецируем парковочное место на оси дорожки. Поперёк прохода
      // может стоять только нос или багажник, а центр останется снаружи.
      const c=Math.abs(Math.cos(parkingHeading+a.r)),s=Math.abs(Math.sin(parkingHeading+a.r))
      hw=1.1*c+2.7*s
      hd=2.7*c+1.1*s
    }
    if(d>-.25-hd&&d<a.path+1.15+hd&&side<hw+(d<4.2+hd?a.w*.5+.67:2.55))return true
  }
  return false
}

// Штендеры отделов на Профсоюзной, 12. Плитка здесь идёт по склону,
// поэтому опоры ставим относительно тротуара, а не пола магазина.
function pavementBoard(a:Elevation,plates:Address[],title:string,ink:string,frame:number,pharmacy=false){
  const y=ground(a.x,a.z)-a.b.level!
  for(const s of [-1,1])for(const side of [-1,1])
    a.beam(s*.357,y+.015,side*.28,s*.357,y+1.12,0,.048,frame)
  a.box(0,y+1.09,0,.76,.063,.071,frame)
  for(const s of [-1,1]){
    const face=s===1?a:a.at(0,0,Math.PI)
    const p=(u:number,h:number)=>face.pt(u,y+h,(1.13-h)*.25)
    a.b.quad(p(-.35,.17),p(.35,.17),p(.35,1.08),p(-.35,1.08),0xf3ebd0)
    face.box(0,y+.34,.195,.7,.033,.08,frame)
    face.sign(plates,0,y+.375,.2,.685,.18,title,ink,'#fff7da')
    if(pharmacy){
      face.panel(0,y+.755,.105,.36,.115,frame)
      face.panel(0,y+.636,.134,.116,.35,frame)
      face.sign(plates,0,y+.2,.245,.66,.1,'МЕДТЕХНИКА','#f6edda',ink)
    }else{
      face.disk(0,y+.79,.155,.171,frame,.167,9)
      face.disk(0,y+.79,.161,.127,0xe3b56f,.119,9)
    }
  }
}

function books(a:Elevation,x:number,y:number,w:number,k:number){
  const colors=[0xc09248,0x806956,0xbb5b40,0x606f6b,0xd3c0a3,0x846956,0x515749]
  for(let j=0;j<3;j++){
    const shelf=y+j*.46
    a.panel(x,shelf,.383,w,.052,0xb58a5d)
    const n=Math.max(2,Math.floor(w/.29))
    for(let i=0;i<n;i++){
      const id=(i*17+j*4+k)%colors.length
      a.panel(x+w*((i+.5)/n-.5),shelf+.055,.374,w/n-.036,.25+.026*(id%5),colors[id])
    }
  }
}

// За соседними витринами встречались и отделы оптики, и ночные окошки.
// Конкретные следы краски, положение букв и цвет рам восстановлены условно.
function pharmacyWindow(a:Elevation,p:Store,plates:Address[],x:number,y:number,w:number,h:number,i:number){
  const upper=y+h
  if(p.seed===6529){
    // Ферсмана, 3 к1. В описании 2007 года видны только тыльные стенки шкафов.
    a.glass(x,y+.06,.381,w-.13,h-.14,1,1,0x82968a)
    for(const s of [-1,1]){
      const u=x+s*(w-.2)*.25
      a.panel(u,y+.1,.398,(w-.24)*.5,h-.64,0xb7b9a2,GRAIN)
      a.panel(u,y+.13,.401,(w-.46)*.5,.04,s>0?0xcecfba:0xa9ad99)
    }
    a.panel(x,y+.14,.41,w-.05,.14,0xe7e6d9,GRAIN)
  }else if(p.seed===17977&&i<2){
    if(i===0){
      const v=upper-.86
      for(const s of [-1,1])a.arc(x+s*.29,v,.409,.225,.043,0xf5ebca,.154,0,Math.PI*2,12)
      a.arc(x,v-.019,.414,.061,.037,0xf5ebca,.067,0,Math.PI,5)
    }else a.sign(plates,x,upper-.39,.422,w-.08,.31,'ОПТИКА   СВЕТОЧИ',p.bg,'#fdf6cf')
  }else if(p.seed===30008){
    a.panel(x,y+.12,.394,w-.1,.28,0x73a639)
    a.panel(x,y+.42,.394,w-.1,.087,p.color)
    if(i===0)a.sign(plates,x,upper-.4,.421,w-.16,.29,'8 – 22     сб, вс  10 – 20',p.bg,'#fffef1')
  }else{
    a.panel(x,y+.14,.393,w-.11,.078,p.color)
    if(p.seed===54527&&i===0){
      a.panel(x,y+.45,.405,.91,.72,0xe4e1d4)
      a.glass(x,y+.508,.419,.8,.58,1,1,0x344c51)
      a.ledge(x,y+.413,.552,1.08,.085,.36,0xafa998)
    }
  }
  if(i===0&&(p.seed===17977||p.seed===54527||p.seed===39133))
    a.sign(plates,x,upper-.395,.421,Math.min(w-.11,1.91),.32,'24 ЧАСА','#f2ecd8','#b52f24')
}

export function storefronts(b:Batch,row:Store[],plates:Address[]){
  for(const p of row){
    const {w,x,z,r,color,path,kind}=p
    const a=new Elevation(b,x,z,r)
    const family=p.seed===7771
    const bank=kind==='bank'||kind==='sber'
    const farmMarket=p.seed===7366&&kind==='pharmacy'
    const rise=farmMarket?.81:p.seed===44804?.65:.23
    const base=b.level!
    const street=(u:number)=>ground(x+u*p.c+.92*p.s,z-u*p.s+.92*p.c)-base
    const y=street(0),top=y+rise+2.86
    // У магазина-склада «Одеон» упомянут домофон у подъезда.
    if(kind==='plaque'){
      a.box(0,top,.04,w,.51,.12,color)
      a.sign(plates,0,top+.035,.11,w-.1,.44,p.title,p.bg,'#fff6dc')
      continue
    }
    b.level=null
    const paving=(w:number,start:number,end:number,y:number)=>{
      const [u,,v]=a.pt(0,0,start),[t,,s]=a.pt(0,0,end)
      b.strip(u,v,t,s,y,y,w,family?0xbb7053:0xe3d6c3,SLABS,w/10,(end-start)/10)
    }
    paving(w+.45,-.18,Math.min(path,3.8),-.015)
    if(path>3.8)paving(3.9,3.8,path,-.014)
    b.level=base
    const bottom=Math.min(y,street(w/2),street(-w/2))-.43
    const restaurant=kind==='cafe'||kind==='coffee'||kind==='tavern'||kind==='berry'||kind==='club'
    const stone=bank?0x99978f:restaurant?0x73503b:0xc2b7a3
    a.box(0,bottom,.084,w,top-bottom+.74,.46,stone)
    a.masonry(0,bottom,.318,w,top-bottom+.06,stone)
    const count=Math.max(1,Math.floor(w/6))*2+1,bay=(w-.5)/count
    for(let i=0;i<count;i++){
      const u=(i-(count-1)*.5)*bay,door=Math.abs(u)<.01
      const pane=bay-.34,level=door?y+rise:Math.max(y+rise+.37,street(u)+.42)
      const height=top-level-.13
      a.panel(u,level-.1,.327,pane+.2,height+.2,0xe6dcc9,GRAIN)
      a.panel(u,level,.345,pane,height,0x384043)
      if(door){
        a.display(u,level+.04,.363,pane-.12,height-.12,restaurant?19:18)
        if(!restaurant&&pane>2.65){
          for(const s of [-1,1])a.box(s*pane*.33,level,.397,.056,height,.061,0xdad7ca)
        }
      }else{
        // Считаем только окна, чтобы дверь не пропускала кадр атласа.
        const index=i-(u>0?1:0)+(restaurant?p.seed:0)
        const optics=p.seed===17977&&kind==='pharmacy'&&i<2
        const slot=optics?20:p.slots[index%p.slots.length]
        if(slot===null||bank&&i===0)a.glass(u,level+.07,.364,pane-.14,height-.15,2,1,0x354849)
        else a.display(u,level+.07,.364,pane-.14,height-.15,slot)
        if(bank&&i===0){
          a.box(u,level-.72,.52,1.27,2.31,.51,color)
          a.panel(u,level+.15,.791,1.08,1.22,0x9ca6a6)
          a.panel(u,level+.62,.81,.62,.49,0x223342)
          a.panel(u,level+.28,.81,.58,.066,0x232627)
          a.panel(u,level+1.48,.8,.93,.051,0xcdedd9,LIT)
        }
        if(kind==='books'&&i===0)books(a,u,level+.08,pane-.18,p.seed)
        if(kind==='pharmacy')pharmacyWindow(a,p,plates,u,level,pane,height,i)
        if(restaurant)a.panel(u,level,.391,.062,height,0x513627)
        if(p.seed===1848&&restaurant){
          // Цветные фрамуги в тёмных рамах «Арго».
          const glass=[0x9b5135,0xc7994a,0x487676]
          for(let j=0;j<3;j++)a.panel(u+(j-1)*pane/3,top-.49,.388,pane/3-.08,.27,glass[(i+j)%3])
        }
        a.panel(u,top-.58,.401,pane,.073,restaurant?0x513627:0xc0bba9)
        a.ledge(u,level-.11,.33,pane+.22,.13,.43,0x8c8278)
      }
    }
    const step=Math.min(bay+.52,3.67)
    const n=Math.ceil(rise/.16)
    for(let i=0;i<n;i++){
      const d=1.28+.32*(n-i-1)
      a.box(0,y-.41,.19+d*.5,step+.06*(n-i),.41+rise*(i+1)/n,d,0x797470,0xb9b4a8)
    }
    if(n>2)for(const s of [-1,1]){
      const u=s*(step/2-.06)
      const end=1.43+.32*(n-1)
      for(const [d,h] of [[end,0],[1.43,rise]])a.box(u,y+h,d,.065,.98,.065,0x686966)
      a.beam(u,y+.96,end,u,y+rise+.96,1.43,.068,0x4c5352)
    }
    a.ledge(0,top-.131,.82,step+.36,.13,1.39,tint(color,.73))
    a.box(0,top,.26,w+.12,.83,.44,color)
    a.sign(plates,0,top+.036,.497,Math.min(w-.28,2.6+p.title.length*.52,5.75+p.title.length*.28),.74,
      p.title,p.bg,kind==='club'?'#ffde99':'#fff6dc',kind==='books'||kind==='club'?'bold 30px Georgia':'bold 31px Arial')
    a.ledge(0,top+.83,.28,w+.21,.09,.63,0xe6e1d3)
    a.panel(0,top-.104,1.522,step+.12,.045,0xffdda1,LIT)
    if(kind==='club'){
      a.sign(plates,0,top-.475,.43,3.06,.23,'КЛУБ   •   РЕСТОРАН',p.bg,'#ffdea2')
      for(const u of [-bay,bay]){
        a.box(u,top-2.15,.428,.97,1.41,.138,0xba8d45)
        a.panel(u,top-2.08,.504,.86,1.27,0x402034)
        a.arc(u,top-1.29,.519,.23,.043,0xf6d594,.251,0,Math.PI*2,12)
        a.sign(plates,u,top-1.947,.524,.805,.17,'АФИША','#472433','#ffdea2')
      }
      for(let j=-5;j<=5;j++)a.panel(j*.338,top-.102,1.53,.115,.068,0xffd388,LIT)
    }
    if(farmMarket)a.sign(plates,0,top-.383,.423,3.55,.24,'ФАРММАРКЕТ',p.bg,'#f8f2cd')
    // Отделы и кофейня при ресторане пользуются общим входом в модели.
    if(kind==='mall'){
      pavementBoard(a.at(3.21,3.04,-.43),plates,'НОЛЬ ТРИ','#176446',0x207653,true)
      pavementBoard(a.at(-3.39,2.77,.57),plates,'БЛИНЫ','#852e20',0x963c28)
      a.sign(plates,9.3,top+.12,.51,5.7,.58,'АПТЕКА','#1d7147','#f7ffec')
      a.panel(5.96,top+.33,.51,.65,.17,0x7aff96,LIT)
      a.panel(5.96,top+.09,.51,.17,.65,0x7aff96,LIT)
      a.sign(plates,-bay,top-.54,.42,bay-.44,.32,'PARISIENNE OUTLET','#443744','#fff6dc')
      a.sign(plates,bay,top-.54,.42,bay-.44,.32,'КРЕПЕРИ ДЕ ПАРИ','#7f3023','#fff6dc')
    }
    if(p.seed===43178)a.sign(plates,bay,top-.54,.42,bay-.44,.32,'АПТЕКА   24 ч','#1d7147','#f7ffec')
    if(p.seed===17466)a.sign(plates,-bay,top-.54,.42,bay-.44,.32,'АЛЕКСАНДР ДЮМА','#512919','#fff6dc')
    if(kind==='post'){
      a.box(-2.03,y+.59,.69,.8,.93,.49,0x17498d,0x2965a2)
      a.panel(-2.03,y+1.295,.945,.58,.066,0x181b24)
      a.panel(-2.03,y+.81,.948,.47,.25,0xe7e9d8)
    }
    if(family){
      const dots=[[0,.38],[.55,.38],[.77,.57],[1.01,.14],[1.23,.73],[1.47,.38],[2.32,.38]]
      for(let j=1;j<dots.length;j++){
        const [u,v]=dots[j-1],[t,h]=dots[j]
        a.beam(u-w/2+.24,top+v,.53,t-w/2+.24,top+h,.53,.056,0xffd982)
      }
    }
    if(kind==='pharmacy'&&![6529,30008,44457].includes(p.seed)){
      // Зелёный крест виден вдоль улицы по обе стороны консоли.
      const k=w/2-.41
      a.box(k,top+.28,.97,.16,.29,1.38,0x175c37)
      a.box(k,top-.07,1.16,.16,1,.29,0x175c37)
      for(const s of [-1,1]){
        const face=a.at(k,1.16,s*Math.PI/2)
        face.panel(0,top+.31,.085,.93,.22,0x5eb973,LIT)
        face.panel(0,top-.05,.091,.22,.93,0x5eb973,LIT)
      }
    }
  }
}
