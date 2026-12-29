import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

const url=address(process.argv[2])

await withBrowser(async open=>{
  for(const enabled of [true,false]){
    const page=await open(url,{viewport:{width:1024,height:640}},async p=>{
      await p.addInitScript(allowed=>{
        window.generated=[]
        if(!allowed){
          window.Worker=undefined
          return
        }
        const Base=window.Worker
        window.Worker=class extends Base{
          constructor(...args){
            super(...args)
            this.addEventListener('message',({data})=>{
              if(data?.model?.index)window.generated.push([data.id,data.model.index.length])
            })
          }
        }
      },enabled)
    })
    for(const name of ['ГУМ','Останкино','ГУМ']){
      await page.keyboard.press('m')
      const box=page.locator('#search')
      await box.fill(name)
      await box.press('Enter')
      await page.locator('#destination .history').waitFor({timeout:5000})
      await page.locator('[data-do=teleport]').click()
      await page.locator('#hud').waitFor({state:'visible'})
      await page.waitForTimeout(420)
      const state=await page.evaluate(()=>({
        jobs:window.generated,
        visible:window.preview?[...preview.stage.city.monuments.models].filter(([,m])=>m.visible).map(([id])=>id):null
      }))
      const id=name==='ГУМ'?'gum':'ostankino'
      if(enabled)assert.equal(state.jobs.filter(([n,count])=>n===id&&count>100).length,1,id+' должен собраться в фоне один раз')
      else assert.equal(state.jobs.length,0)
      if(state.visible)assert.ok(state.visible.includes(id),id)
      await page.screenshot({path:'.cache/worker-'+(enabled?'on':'off')+'-'+id+'.jpg',quality:90})
    }
    console.log(enabled?'Фоновые модели переданы по одному разу':'Загрузка без Worker прошла')
    await page.close()
  }
})
