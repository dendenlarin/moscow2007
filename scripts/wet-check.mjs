import assert from 'node:assert/strict'
import {address,withBrowser} from './browser.mjs'

// Полоса справа от машины на старте у Савёловского вокзала и асфальт рядом с ней.
const paint=[996,733],road=[1130,733]

await withBrowser(async open=>{
  const url=new URL(address(process.argv[2]))
  url.searchParams.set('place','savel')
  const page=await open(url.href)
  await page.keyboard.press('u')
  const results=[]
  for(const quality of ['high','low'])for(const [id,t,rain] of
    [['день',870,0],['день, дождь',870,1],['сумерки, дождь',1175,1],['ночь',1365,0],['ночь, дождь',1365,1]]){
    const [line,asphalt]=await page.evaluate(({quality,t,rain,points})=>{
      const {save,stage,draw,traffic,pause}=window.preview
      pause(true)
      traffic.cars.length=0
      Object.assign(save.settings,{automatic:false,minutes:t,rain:!!rain})
      if(stage.quality!==quality)stage.setQuality(quality)
      stage.rain=rain
      stage.daytime(t)
      stage.shadowDirty=true
      draw(0,true)
      // Читаем в той же задаче, пока браузер не очистил буфер кадра.
      const game=document.querySelector('#game'),copy=document.createElement('canvas')
      copy.width=innerWidth
      copy.height=innerHeight
      const c=copy.getContext('2d')
      c.drawImage(game,0,0,copy.width,copy.height)
      const linear=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4
      return points.map(([x,y])=>{
        const {data}=c.getImageData(x-3,y-3,7,7)
        let sum=0
        for(let i=0;i<data.length;i+=4)sum+=.2126*linear(data[i])+.7152*linear(data[i+1])+.0722*linear(data[i+2])
        return sum/(data.length/4)
      })
    },{quality,t,rain,points:[paint,road]})
    results.push({качество:quality,условия:id,краска:+line.toFixed(3),асфальт:+asphalt.toFixed(3),контраст:+((line+.05)/(asphalt+.05)).toFixed(2)})
  }
  console.table(results)
  for(const r of results)assert.ok(r.краска>r.асфальт&&r.контраст>1.8,`Разметка сливается с дорогой. ${r.качество}, ${r.условия}, контраст ${r.контраст}`)
})
