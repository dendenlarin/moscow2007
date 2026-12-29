import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

await withBrowser(async open=>{
  for(const [width,height] of [[390,844],[844,390]]){
    const p=await open(address(process.argv[2]),{viewport:{width,height},hasTouch:true,isMobile:true})
    const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('moskva-09.v1')))
    await p.locator('#gauge').tap()
    const shade=p.locator('[data-do=paint]:not(.current)').first()
    const color=Number(await shade.getAttribute('data-i'))
    await shade.tap()
    await p.locator('[data-do=buy]').tap()
    await p.waitForSelector('#hud:visible')
    const state=await save()
    assert.equal(state.car.color,color)
    assert.equal(state.cash,1050)
    await p.reload()
    await p.waitForFunction(()=>document.querySelector('#loading')?.hidden===true)
    await p.waitForSelector('#hud:visible')
    assert.deepEqual((await save()).car,state.car)
    const gas=p.locator('[data-key=KeyW]')
    await gas.waitFor({state:'visible'})
    const {x,y,width:w,height:h}=await gas.boundingBox()
    const client=await p.context().newCDPSession(p)
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+w/2,y:y+h/2}]})
    await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)>15,null,{timeout:3800})
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    console.log(width+'×'+height,'гараж, окраска, сохранение, перезагрузка, разгон касанием')
    await p.close()
  }
})
