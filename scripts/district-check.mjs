// Осмотр точек в собранной игре. Можно указать набор и URL уже работающего сайта.
import {preview} from 'vite'
import {withBrowser} from './browser.mjs'
import assert from 'node:assert/strict'

async function transport(page,phone){
  const tap=target=>phone?target.tap():target.click()
  const capture=name=>page.screenshot({path:'.cache/screen-tour-'+name+'.jpg',quality:90})
  const layer=page.locator('#transit'),search=page.locator('#search'),list=page.locator('#map-list button')
  await tap(layer)
  await page.waitForSelector('#line-picker:visible')
  assert.equal(await layer.getAttribute('aria-pressed'),'true')
  assert.ok(await list.count()>=81)
  for(const [number,count] of [['26',51],['196',12],['329м',8]]){
    await tap(page.locator('#line-picker').getByText(number,{exact:true}))
    assert.equal(await list.count(),count)
  }
  await tap(page.locator('#line-picker').getByText('Все',{exact:true}))
  await capture(phone?'transport-mobile':'transport')
  await tap(search)
  await search.fill(phone?'196':'Коньково')
  assert.equal(await list.count(),phone?12:1)
  await tap(list.first())
  await page.waitForSelector('#destination:visible')
  assert.match(await page.locator('#destination h3').innerText(),phone?/196/:/Коньково/)
  await capture(phone?'stop-mobile':'station')
  if(!phone){
    await tap(page.locator('#relief'))
    assert.equal(await layer.getAttribute('aria-pressed'),'false')
    await page.waitForSelector('#legend:visible')
    await tap(layer)
    assert.equal(await page.locator('#legend').isVisible(),false)
    await tap(search)
    await search.fill('Ферсмана')
    await tap(list.first())
  }
  await tap(page.locator('#destination [data-do=route]'))
  await page.waitForSelector('#big-map',{state:'detached'})
  assert.doesNotMatch(await page.locator('#toast').textContent(),/Связного пути нет/)
  console.log('Карта рейсов и маршрут до остановки',phone?'на телефоне':'на компьютере')
}

const tours={
  'dubrovka-academic':{
    salon:'address=1-я Дубровская 3',sim8:'address=Симоновский Вал 8',
    sim10:'address=Симоновский Вал 10',sim12:'address=Симоновский Вал 12',
    sim14:'address=Симоновский Вал 14',phone:'address=1-я Дубровская 3'
  },
  'trees-academic':{
    library:'metro=profsoyuznaya&entrance=18073',academy:'metro=akademicheskaya&entrance=36833',
    steps:'metro=cheryomushki&entrance=86272',warm:'metro=teplystan&entrance=17230',
    phone:'metro=profsoyuznaya&entrance=18073',bitza:'metro=novoyasenevskaya&entrance=11380'
  },
  'south-academic':{
    gar27:'address=Гарибальди 27 к1',salon:'address=Гарибальди 31 с1',
    terrace:'address=Гарибальди 36',school:'address=Новочерёмушкинская 56 к2',
    office:'address=Новочерёмушкинская 56 к3',phone:'address=Новочерёмушкинская 58'
  },
  'transport-academic':{lines:'place=academy',phone:'place=academy'},
  'east-academic':{
    ii32:'address=Дмитрия Ульянова 45 к1',panel:'address=Дмитрия Ульянова 47 к2',
    corner:'address=Дмитрия Ульянова 51',sevastopol:'address=Севастопольский проспект 22',
    vin:'address=Винокурова 26 к2',phone:'address=Дмитрия Ульянова 51'
  },
  'prof-academic':{
    inion:'place=inion',library:'metro=profsoyuznaya&entrance=18073',
    northern:'metro=akademicheskaya&entrance=18820',das:'place=das',vavilova10:'address=Вавилова 10'
  },
  'west-academic':{
    ul:'address=Дмитрия Ульянова 16 к2',v37:'address=Вавилова 37',
    v39:'address=Вавилова 39',v41:'address=Вавилова 41/5',
    store:'address=Ленинский проспект 54',phone:'address=Ленинский проспект 54'
  },
  'evidence-academic':{
    north:'place=academy',transport:'place=tram',
    central:'place=pushkin',hill:'place=hill',
    phone:'place=academy'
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
      const phone=name==='phone'
      const view=phone?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:options
      const page=await open(root+'?'+new URLSearchParams(query),view,init)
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
          if(tour[0]==='transport-academic')await transport(page,phone)
          else await page.screenshot({path:'.cache/screen-tour-'+name+'-map.jpg',quality:88})
        }
      }finally{await page.close()}
    }
  })
}finally{await server?.close()}
