import * as T from 'three'

// Один лист для двух составов. Положение рисунка в пикселях от левого верхнего угла.
// Отрицательный U помечает сменную надпись или одну из сторон створки.
export type Print=readonly [number,number,number,number]
export const print={
  side:[4,4,376,248],wall:[392,4,376,248],
  door:[-778,4,76,248],
  number:[-4,262,56,22],sign:[-5,295,352,48],route:[-366,295,56,48],
  notice:[868,295,148,48],
  desk:[4,356,432,148],bench:[448,356,264,114],
  vent:[448,482,264,20],lamp:[728,356,224,52],floor:[728,420,224,84]
} as const
export const leafStep=82,numberStep=64,signStep=432

export class StockPaint{
  readonly material:T.MeshBasicMaterial
  private ctx?:CanvasRenderingContext2D
  private destinations=['','']

  constructor(base:T.MeshBasicMaterial){
    this.material=base
    if(typeof document==='undefined')return
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=512
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    this.ctx=ctx
    decorate(ctx)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const m=this.material=base.clone()
    m.map=map
    // У одной и той же створки из салона виден следующий рисунок в ряду.
    // Номера вагонов не зависят от отсечения соседей. Один отсчёт текстуры.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float stockShift; varying vec2 reverseUv;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        if (uv.x < 0.) vMapUv.x = stockShift - uv.x;
        reverseUv = vMapUv;
        if (uv.x < 0. && uv.y > .5) reverseUv.x += ${leafStep/1024};
      `)
      shader.fragmentShader='varying vec2 reverseUv;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        diffuseColor *= texture2D(map, gl_FrontFacing ? vMapUv : reverseUv);
      `)
    }
    m.customProgramCacheKey=()=> 'metro-stock-print'
  }

  prepare(g:T.BufferGeometry,count:number){
    const shift=new T.InstancedBufferAttribute(new Float32Array(count),1)
    shift.setUsage(T.DynamicDrawUsage)
    g.setAttribute('stockShift',shift)
    const {uv,color}=g.attributes
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      // Белое поле оставляет обычным деталям их запечённый цвет вершин.
      if(Math.abs(u)<=1)uv.setXY(i,.97,.035)
      else{
        uv.setXY(i,u/1024,1-v/512)
        if(this.ctx)color.setXYZ(i,1,1,1)
      }
    }
  }

  destination(line:number,name:string){
    const c=this.ctx
    if(!c||this.destinations[line]===name)return
    this.destinations[line]=name
    const x=line*signStep
    c.fillStyle='#eee4c5';c.fillRect(x+1,291,360,56)
    c.fillStyle='#22211c';c.font='bold 34px Arial, sans-serif'
    c.fillText(name.toUpperCase(),x+181,321,336)
    this.material.map!.needsUpdate=true
  }
}

function decorate(c:CanvasRenderingContext2D){
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  const bevel=(x:number,y:number,w:number,h:number,colors:string[])=>{
    const f=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((s,i)=>f.addColorStop(i/(colors.length-1),s))
    c.fillStyle=f;c.fillRect(x,y,w,h)
  }
  const rim=(x:number,y:number,w:number,h:number,r:number,ink:string,width:number)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);c.strokeStyle=ink;c.lineWidth=width;c.stroke()
  }
  c.textAlign='center';c.textBaseline='middle'
  rect(0,0,1024,512,'#fff')
  // Снаружи три ребра до светлого молдинга, ещё четыре и две решётки ниже.
  bevel(0,0,384,256,['#1d556b','#35798b','#286779','#215769'])
  for(const y of [41,76,111,163,188,213,238])
    bevel(5,y,374,6,['#275c6a','#86b0b4','#2e6775','#173e51'])
  bevel(0,139,384,13,['#a4a99c','#fcfbec','#dedcd1','#595f5c'])
  for(const x of [126,242])for(let i=0;i<5;i++){
    rect(x,196+i*3,20,1.8,'#14303e')
    rect(x+10,196+i*3,1,1.8,'#407985')
  }
  // Светлый пластик, кромка подоконника и собственные условные объявления.
  bevel(388,0,384,256,['#b7ae94','#f4eeda','#e4dac0','#ccbd99'])
  for(let i=0;i<380;i+=3)rect(390+i,0,1,256,'rgba(118,81,35,0.038)')
  for(const x of [393,765])rect(x,0,2,256,'#878575')
  bevel(388,138,384,6,['#6d6c61','#e4e6d9','#948c76'])
  for(const x of [408,706]){
    rect(x-1,39,48,70,'#8f8974');rect(x,38,46,69,'#fbf8e9')
    rect(x,38,46,11,x===408?'#326085':'#ad4127')
    for(let i=0;i<5;i++)rect(x+5,57+4*i,i===4?18:35,1,'#615859')
    rect(x+4,81,38,20,x===408?'#e1ac55':'#5f8592')
  }
  // Окна занимают половину простенка. Уплотнители переходят в скругление.
  for(const x of [192,580]){
    rim(x-97,17,194,117,15,'#73786e',8)
    rim(x-97,17,194,117,15,'#172223',5)
  }
  // Последовательность наружная / внутренняя / наружная. При переносе
  // на другой борт меняется пара рисунков, смещение дверей остаётся прежним.
  for(let i=0;i<3;i++){
    const x=778+i*leafStep,inside=i===1
    bevel(x-3,0,82,256,inside?['#a1956f','#d3c592','#c4b686','#b6a36c']:
      ['#1e5266','#326f80','#276778','#1a4a5b'])
    if(!inside){
      c.fillStyle='#efeedd';c.beginPath()
      for(const [a,b] of [[76,136],[48,136],[3,214],[40,246],[67,246],[28,211]])c.lineTo(x+a,b)
      c.closePath();c.fill()
    }
    rect(x,2,4,252,'#192328')
    rect(x+4,3,1,249,'#75817f')
    rim(x+12,21,52,109,10,'#172428',6)
    rect(x+4,230,73,3,'#574d40');rect(x+4,230,73,1,'#d7cdb5')
  }
  // Набор игровых номеров из диапазонов ММЗ. Оба направления различимы.
  for(let i=0;i<16;i++){
    const j=i%8,x=i*numberStep,k=i<8?0:1
    const number=String(j===0||j===7?2602+k*2+(j===7?1:0):1310+k*6+j)
    rect(x,258,64,30,'#265f71')
    c.font='bold 21px Arial, sans-serif'
    c.fillStyle='#102c35';c.fillText(number,x+33,275,50)
    c.fillStyle='#e2e1cd';c.fillText(number,x+32,273,50)
  }
  for(const i of [0,1]){
    const x=i*signStep
    rect(x+362,291,64,56,'#131e22')
    c.fillStyle='#f0eddd';c.font='bold 37px monospace';c.fillText(i?'42':'17',x+394,321,50)
  }
  rect(864,291,156,56,'#9b3425')
  rim(871,298,142,42,1,'#e7d8b8',1.5)
  c.fillStyle='#fff9de';c.font='bold 15px Arial, sans-serif'
  c.fillText('КАБИНА',942,312,124);c.fillText('МАШИНИСТА',942,328,124)

  // Три щитка на синей раме. Слева амперметр, справа два манометра.
  const circle=(x:number,y:number,r:number,ink:string)=>{
    c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
  }
  // Отражатель, ободок и линза фары. Координаты центров использует headlight.
  for(const on of [true,false]){
    const y=on?383:445
    circle(990,y,30,'#0e161b');circle(990,y,27,'#66726f')
    circle(990,y+1,25,'#263033');circle(990,y,23,on?'#fee6aa':'#899699')
    circle(990,y,20,on?'#fffef2':'#39494d')
    circle(984,y-9,6,on?'#ffffff':'#708286')
  }
  rect(0,352,440,156,'#223947')
  for(const x of [7,150,293])for(const y of [358,430]){
    bevel(x,y,138,68,['#c5c6b7','#b8b39e','#908b7d'])
    rim(x+2,y+2,134,64,3,'#696b62',1.4)
    for(const u of [6,132])for(const v of [6,62])circle(x+u,y+v,1.8,'#565852')
  }
  for(const [x,a] of [[331,-.85],[390,.76]]){
    const y=393
    for(const [r,ink] of [[26,'#333b3d'],[23,'#878d86'],[21,'#eee8d7']] as const){
      circle(x,y,r,ink)
    }
    c.save();c.translate(x,y)
    for(let j=0;j<=16;j++){
      c.save();c.rotate((j-8)*.27)
      rect(-.8,-20,1.6,j%4?3:6,'#223437');c.restore()
    }
    c.rotate(a);rect(-1,-17,2,21,'#8a241e');c.restore()
    circle(x,y,2,'#293331')
  }
  circle(108,392,24,'#696c66');rect(92,380,32,20,'#273537')
  rect(94,381,28,12,'#e6e1d1');rect(111,383,1.6,14,'#413937')
  for(const x of [30,60]){
    rect(x-8,373,16,3,'#5d594b');circle(x,393,8,'#363d39')
    rect(x-1,382,3,13,'#c7c9bb')
  }
  rect(163,371,111,41,'#76796b');rect(164,372,109,39,'#bcb8a4')
  rect(170,380,26,17,'#193134')
  for(let i=0;i<5;i++){
    circle(205+i*14,388,4,i===3?'#6cbd66':'#343c39')
    rect(200+i*14,398,10,2,'#554e40')
  }
  for(let j=0;j<2;j++)for(let i=0;i<15;i++){
    const x=24+i*28,y=449+j*28
    rect(x-7,y-10,15,2,'#686354');circle(x,y,7,'#313b37')
    circle(x,y,4.8,i%6===0?'#a32e19':(i+j)%4===0?'#e1ddc2':'#212b2d')
  }
  bevel(444,352,272,122,['#53311f','#73503b','#795942','#835e46','#78573f','#593b2b'])
  rect(578,355,2,116,'#352621');rect(580,355,1,116,'#a47b5c')
  rect(444,478,272,30,'#8a918b')
  for(let j=0;j<4;j++)rect(444,482+j*5,272,3,'#313b38')
  bevel(724,352,232,60,['#a9a990','#fff8d8','#fffef6','#fff8d8','#a7a48a'])
  for(let j=0;j<36;j++)rect(730+j*6,354,1,56,'#ede6c6')
  bevel(724,416,232,92,['#645f54','#80786c','#80786c','#645f54'])
  rim(778,433,124,58,4,'#4c4a43',1.5)
  for(const x of [789,891])rect(x,461,4,3,'#393932')
}
