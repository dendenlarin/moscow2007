import test from 'node:test'
import assert from 'node:assert/strict'
import {city,places,roads} from './fixture'
import {distance,segmentDistance2} from '../src/math'
import {HOUSE} from '../src/world/tiles'
import {CURRENT,inFeature} from '../src/world/houses'
import {drivable} from '../src/world/roads'
import {ground} from '../src/world/relief'
import {Router} from '../src/world/route'
import {Batch} from '../src/render/batch'
import {building} from '../src/render/buildings'
import type {Address} from '../src/render/plates'
import {approach,frontage,shops} from '../src/render/storefronts'

// Одного seed недостаточно. Например, 58341 встречается ещё и на Дмитрия Ульянова.
const addresses=new Map<number,string>()
for(const [street,houses] of Object.entries({
  'Профсоюзная улица':{7366:'5/9',7365:'7/12',7369:'11/11',54515:'12',54096:'13/12',
    54417:'15',7364:'16/10',58341:'17 к1',7368:'20/9',30008:'26/44'},
  'улица Дмитрия Ульянова':{39133:'28',54527:'32'},
  'улица Вавилова':{43334:'23 с1',17487:'39',17977:'55/7'},
  'проспект 60-летия Октября':{43984:'8А',55352:'9 с2',18027:'10',17466:'23',7771:'25 к1',17470:'27'},
  'улица Ферсмана':{6529:'3 к1',6530:'9'},
  'улица Кржижановского':{7347:'3',39211:'17 к1',54219:'20/30 к1',
    38747:'24/35 к1',38748:'24/35 к2',38753:'24/35 к3',1253:'25'},
  'улица Шверника':{7808:'8/1 к1',1848:'13 к1'},
  'Большая Черёмушкинская улица':{42517:'2 к1',42544:'2 к6',16264:'20 к1',16251:'22',31935:'30 к2'},
  'Новочерёмушкинская улица':{44804:'20/23',39037:'26',39046:'26 к1'},
  'Нахимовский проспект':{4716:'30/43',44457:'40'},
  'улица Гримау':{57906:'6'},
  'улица Винокурова':{43178:'4 к1',42527:'7/5 к1',42532:'15 к1'},
  'улица Кедрова':{54547:'5А',54514:'7А',4842:'8 к2',54498:'13 к1',55554:'14 к1'},
  'улица Губкина':{32935:'14'},
  'улица Ивана Бабушкина':{40320:'9',4845:'17 к1'}
}))for(const [seed,no] of Object.entries(houses))addresses.set(Number(seed),street+' '+no)

test('Адреса и соседние вывески Академического района',()=>{
  assert.ok(shops.length>=65)
  assert.deepEqual(new Set(shops.map(p=>p.seed)),new Set(addresses.keys()))
  const titles=(seed:number)=>shops.filter(p=>p.seed===seed).map(p=>p.title).sort()
  assert.deepEqual(titles(57906),['ВЛАДИМИРСКИЙ ПРОМЫШЛЕННЫЙ БАНК'])
  assert.deepEqual(titles(7366),['МКБ','ПЕРВАЯ ПОМОЩЬ'])
  assert.deepEqual(titles(7365),['АПТЕКА ТАМАРА ФАРМ','БАНК','ДОМ КНИГИ'])
  assert.deepEqual(titles(7369),['БАНК'])
  assert.deepEqual(titles(17470),['FiNN FLARE'])
  assert.equal(shops.find(s=>s.seed===17470)?.kind,'goods')
  assert.deepEqual(titles(54417),['НИ-ШАЛИ','РИГЛА'])
  assert.deepEqual(titles(44804),['ФАРМАДЕНТ'])
  assert.deepEqual(titles(1848),['АРГО','ПОЧТА   117449','ФАРМА ЛАКС'])
  assert.deepEqual(titles(38753),['СТАРАЯ ЕВРОПА'])
  assert.deepEqual(titles(54527),['АВЕСТА-МЕДИКА','ПРОДУКТЫ'])
  assert.deepEqual(titles(58341),['ДИАСФАРМ'])
  assert.deepEqual(titles(39133),['МЕДБИОЛАЙН'])
  assert.deepEqual(titles(7364),['КОРЧМА   ТАРАС БУЛЬБА','КОФЕ ХАУЗ'])
})

test('Торговые фасады совпадают с контурами домов, ступени стоят на доступной стороне',async()=>{
  const w=city()
  for(const p of shops){
    const {x,z,s,c,title}=p
    await w.load(p,230)
    const label=title+' / '+p.seed
    const houses=w.at(x,z).filter(f=>f.kind===HOUSE&&frontage(f)?.includes(p))
    assert.equal(houses.length,1,label)
    const [f]=houses
    assert.ok(f.house&&(f.house.flags&CURRENT),label)
    assert.equal(f.house.street+' '+f.house.no,addresses.get(p.seed),label)
    // Оба края и центр должны лежать на одном отрезке, в том числе у составных домов.
    const fits=(ring:Float32Array,tolerance:number)=>{
      for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
        if([-1,0,1].every(dir=>segmentDistance2(x+dir*c*p.w/2,z-dir*s*p.w/2,
          ring[i],ring[i+1],ring[j],ring[j+1])<tolerance**2))return true
      }
      return false
    }
    assert.ok(fits(f.p,.04),label+' отошла от контура')
    const walls=f.volumes?.filter(v=>v.bottom===0)??[f]
    assert.ok(walls.some(v=>fits(v.p,.01)),label+' нет стены первого этажа')
    // У арки линия контура непрерывна, а стены под витриной может не быть.
    const n=Math.ceil(p.w)
    for(let i=-n;i<=n;i++){
      const side=i*p.w/(2*n)
      const u=x+c*side,v=z-s*side
      assert.ok(inFeature(f,u-.25*s,v-.25*c)&&!inFeature(f,u+.25*s,v+.25*c),label+' стена на '+side)
    }
    const b=new Batch(),plates:Address[]=[]
    building(b,f,roads,plates)
    assert.ok(b.pos.every(Number.isFinite)&&b.level===null,label)
    // Синий щит «Морозко» висит над правой витриной. Проход ведёт к двери.
    const frost=p.kind==='frost',side=frost?8.12:0
    const above={x:x+side*c,z:z-side*s}
    const signs=plates.filter(a=>a.name.split('|')[3]===title&&distance(above,a)<1)
    assert.equal(signs.length,1,label)
    const [sign]=signs
    const offset=p.kind==='plaque'?.11:.497
    assert.ok(distance(sign,{x:above.x+offset*s,z:above.z+offset*c})<.01,label+' смещение вывески')
    if(p.kind==='mall'){
      for(const text of ['АПТЕКА','PARISIENNE OUTLET','КРЕПЕРИ ДЕ ПАРИ'])
        assert.ok(plates.some(t=>t.name.split('|')[3]===text))
      for(const title of ['НОЛЬ ТРИ','БЛИНЫ']){
        const board=plates.filter(t=>t.name.split('|')[3]===title)
        assert.equal(board.length,2)
        for(const t of board){
          const u=(t.x-x)*c-(t.z-z)*s,d=(t.x-x)*s+(t.z-z)*c
          assert.ok(Math.abs(u)>2.8&&d>2.2&&d<3.6,'щит сбоку от лестницы на мощении')
          assert.ok(Math.abs(t.y-ground(t.x,t.z)-.375)<.06)
        }
      }
    }
    const h=sign.y-ground(x+.92*s,z+.92*c)
    assert.ok(frost?h>4&&h<4.9:h>3&&h<4,label+' над тротуаром '+h)
    // Включаем дальние углы мощения на глубине 3,8 м и сам конец подхода.
    for(let i=8;i<p.path*5+1;i++)for(const dir of [-1,-.5,0,.5,1]){
      const depth=Math.min(i/5,p.path),side=dir*(depth<=3.8?p.w/2+.225:1.95)
      const u=x+s*depth+c*side,v=z+c*depth-s*side
      assert.ok(!w.blocked(u,v,.45)&&approach(u,v),label+' проход '+depth)
      const road=roads.nearest({x:u,z:v},18,drivable)
      assert.ok(!road||road.distance>roads.width[road.id]/2,label+' подход на дороге')
      assert.ok(!w.onPath(u,v,0,true)&&!w.onTrack(u,v),label+' подход на проезде или путях')
    }
  }
})

test('На доме по адресу Кедрова, 14 к3 одна вывеска «Салюта» рядом с остановкой',async()=>{
  const w=city()
  const {target,view}=places.salut
  assert.ok(view&&distance(view,target)<21)
  await w.load(target,240)
  const house=w.at(view.x,view.z).find(f=>f.kind===HOUSE&&f.house?.street==='улица Кедрова'&&f.house.no==='14 к3')
  assert.ok(house?.house&&(house.house.flags&CURRENT))
  const plates:Address[]=[]
  building(new Batch(),house,roads,plates)
  const signs=plates.filter(p=>p.name.includes('|Салют|'))
  assert.equal(signs.length,1,'Вывеска «Салюта» на корпусе '+house.seed)
  assert.ok(distance(target,signs[0])<25)
})

test('У «Салюта» во дворе сохраняются старт, остановка для встречи и выезд на Кедрова',async()=>{
  const w=city(),r=new Router(roads)
  const {target}=places.salut
  await w.load(target,240)
  assert.notEqual(target.court,undefined)
  assert.ok(w.onPath(target.x,target.z,0,true))
  const stop=roads.stop(target,180,target.y)
  assert.ok(stop&&distance(stop,target)<.1)
  assert.equal(stop.id,target.id)
  assert.equal(stop.court,target.court)
  for(const place of [places.knigi,places.academy]){
    const back=r.navigate(place.target,target),there=r.navigate(target,place.target)
    assert.ok(back&&there)
    // Для двора edge обозначает выбранный выезд, а id остановки — ближайший.
    const exits=roads.courts!.routes(target,place.target).exits
    for(const end of [back.points.at(-1),there.points[0]]){
      assert.ok(end?.court&&distance(end,target)<.1)
      assert.equal(roads.stop(end,3)?.court,target.court)
      assert.ok(exits.some(e=>e.gate.id===end.edge))
    }
    assert.ok(back.points.some(p=>roads.name(p.edge)==='улица Кедрова'))
    for(const rt of [back,there]){
      for(const p of rt.points)if(distance(p,target)<120)assert.ok(!w.blocked(p.x,p.z,1.08),'свободный проезд '+p.edge)
    }
  }
})

test('К проходу от Вавилова к «Ботику Петра» примыкает торец машины, середина места в стороне',()=>{
  const x=-3275.95,z=6145.2,h=3.94
  assert.ok(!approach(x,z))
  assert.ok(approach(x,z,h))
  assert.ok(approach(x,z,h+Math.PI))
  const a=shops.find(p=>p.seed===17487)!
  // Соседнее место того же ряда остаётся доступным.
  assert.ok(!approach(x+4*a.c,z-4*a.s,h))
})
