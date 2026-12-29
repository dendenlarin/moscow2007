// Осмотр точек в собранной игре. Можно указать набор и URL уже работающего сайта.
import {preview} from 'vite'
import {withBrowser} from './browser.mjs'
import assert from 'node:assert/strict'

const tours={
  'prof-academic':{
    inion:'place=inion',library:'metro=profsoyuznaya&entrance=18073',
    northern:'metro=akademicheskaya&entrance=18820',das:'place=das',vavilova10:'address=Вавилова 10'
  },
  academic:{
    shvernika:'place=schoolLane',rink:'place=rinkCourt',home:'address=Новочерёмушкинская 23 к4',
    vavilova:'place=vavilovaCourt',hunter:'address=Профсоюзная 39',
    garibaldi:'metro=cheryomushki&entrance=20736',
    shabolovskaya:'metro=shabolovskaya',oktyabrskaya:'metro=oktyabrskaya'
  },
  petro:{doors:'address=Локомотивный проезд 5',campus:'address=Лиственничная аллея 16',shop:'address=Дмитровское шоссе 47'}
}
const [selection,site]=process.argv.slice(2)
const tour=Object.entries(tours).find(([name])=>selection===name||selection?.endsWith('-'+name))
assert.ok(tour,'Выбери участок '+Object.keys(tours).join(', '))
const server=site?undefined:await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const root=site??'http://127.0.0.1:'+server.httpServer.address().port+'/'
const options={viewport:{width:896,height:512}}
const init=page=>page.addInitScript(()=>localStorage.setItem('moskva-09.v1',JSON.stringify({
  settings:{quality:'low',station:0,hints:false,traffic:0}
})))
try{
  await withBrowser(async open=>{
    for(const [name,query] of Object.entries(tour[1])){
      const page=await open(root+'?'+new URLSearchParams(query),options,init)
      try{
        const road=await page.locator('#road').innerText()
        const toast=await page.locator('#toast').textContent()
        console.log(name,road,toast)
        assert.ok(road.length>0)
        if(query.startsWith('address='))assert.doesNotMatch(toast,/не удалось/i)
        if(query.startsWith('metro='))assert.match(await page.locator('#walking').innerText(),/В метро/i)
        await page.screenshot({path:'.cache/screen-tour-'+name+'.jpg',quality:90})
        if(query.startsWith('place=')){
          await page.keyboard.press('KeyM')
          await page.waitForFunction(()=>!!document.querySelector('#overlay canvas'))
          await page.screenshot({path:'.cache/screen-tour-'+name+'-map.jpg',quality:88})
        }
      }finally{await page.close()}
    }
  })
}finally{await server?.close()}
