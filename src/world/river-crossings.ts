/** Оси пешеходных и железнодорожных переходов на фрагменте 30.12.2009.
 * Центр пролёта смещён от середины пути к середине русла. */
export const spans=[
  {id:'khmelnitsky',ref:11269264,name:'Мост Богдана Хмельницкого',
    x:-3085.45,z:962.1,rotation:2.307086,c:4.2,length:235,crown:14.7},
  {id:'luzhRail',ref:23584517,name:'Лужнецкий железнодорожный мост',
    x:-4534.9,z:2452.5,rotation:-1.072902,c:-17.4,length:318.7,crown:15.9},
  {id:'andreevRail',ref:26277475,name:'Новоандреевский железнодорожный мост',
    x:-2661.35,z:4002.5,rotation:-.9015,c:-10.2,length:324.1,crown:15.4},
  {id:'andreev',ref:15025875,name:'Андреевский пешеходный мост',
    x:-1779.3,z:2812.5,rotation:-.617617,c:-4.3,length:370.9,crown:14.2},
  {id:'patriarch',ref:19028223,name:'Патриарший мост',
    x:-738,z:725.65,rotation:-.597306,c:25,length:203,crown:14.2},
] as const
export type Crossing=typeof spans[number]

const replaced=[...spans,{ref:24456533,x:1184.85,z:308.1}]
export function bridgeWay(seed:number,x:number,z:number){
  return replaced.some(p=>seed===(p.ref&65535)&&Math.abs(x-p.x)<300&&Math.abs(z-p.z)<300)
}

// Точка оси на середине русла, единичный вектор, половина длины
// пролёта и тип конструкции. Метромост — имя из автомобильного графа.
export const mainSpans=[
  {name:'Бережковский мост',x:-4577.36,z:2456.43,u:.4751,v:.8799,half:67,kind:'box'},
  {name:'мост Лужники',x:-3816.64,z:4419.41,u:.6022,v:-.7984,half:50,kind:'metro'},
  {name:'Лужнецкий мост',x:-2689.06,z:4010.54,u:.6074,v:.7944,half:68,kind:'box'},
  {name:'Большой Каменный мост',x:-484.79,z:361.55,u:.4301,v:.9028,half:52.5,kind:'steel'},
  {name:'Большой Москворецкий мост',x:284.23,z:109.47,u:.0588,v:.9983,half:46,kind:'stone'},
  {name:'Большой Устьинский мост',x:1170.45,z:333.4,u:.633,v:-.7742,half:65,kind:'tram'},
  {name:'Большой Краснохолмский мост',x:1703,z:1474.75,u:.6158,v:-.7879,half:81,kind:'steel'},
  {name:'Новоспасский мост',x:2156.89,z:2356.4,u:.8119,v:-.5839,half:46,kind:'steel'}
] as const
export type MainSpan=typeof mainSpans[number]

export function sharedDeck(name:string,x:number,z:number){
  // На схеме один из двух путей Новоспасского моста без имени.
  return mainSpans.find(p=>(p.name===name||!name&&p.name==='Новоспасский мост')
    &&Math.abs(p.x-x)<360&&Math.abs(p.z-z)<360)
}

// Малое кольцо между Лужнецким и Новоандреевским мостами.
// Линии 23584509, 46277364, 46277365, 28632702, 28632703 среза 2009 г.
const luzhnikiTracks=new Set([57085,8948,8949,59006,59007])
export function luzhnikiRail(seed:number,x:number,z:number){
  return x> -4480&&x< -2740&&z>2580&&z<3885&&luzhnikiTracks.has(seed)
}
