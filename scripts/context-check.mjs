import assert from 'node:assert/strict'
import {address,withBrowser} from './browser.mjs'

// Проверяем тот же canvas после восстановления. Смена качества пересоздаёт
// карту теней и выявляет попытку удалить буфер из предыдущего контекста.
await withBrowser(async open=>{
  const url=new URL(address(process.argv[2]))
  if(!url.search)url.searchParams.set('place','ustye')
  const p=await open(url.href,{viewport:{width:1120,height:700}},page=>
    page.addInitScript(()=>localStorage.setItem('moskva-09.v1',JSON.stringify({
      settings:{quality:'high',automatic:false,traffic:0,muted:true}
    }))))
  const canvas=await p.locator('#game').elementHandle()
  const warnings=[]
  p.on('console',m=>{
    if(m.type()==='warning'&&/WebGL.*INVALID_/.test(m.text()))warnings.push(m.text())
  })
  const check=async label=>{
    const result=await canvas.evaluate(c=>{
      const gl=c.getContext('webgl2')
      return {same:c===document.querySelector('#game'),lost:gl.isContextLost(),error:gl.getError(),
        size:gl.drawingBufferWidth===c.width&&gl.drawingBufferHeight===c.height&&c.width>0&&c.height>0}
    })
    assert.deepEqual(result,{same:true,lost:false,error:0,size:true},label)
  }
  await check('Старт')
  for(const garage of [false,true]){
    if(garage){
      await p.keyboard.press('g')
      await p.locator('.garage-view:visible').waitFor()
    }
    const ext=await canvas.evaluateHandle(c=>{
      const ext=c.getContext('webgl2').getExtension('WEBGL_lose_context')
      if(!ext)throw Error('Недоступно расширение WEBGL_lose_context')
      ext.loseContext()
      return ext
    })
    await p.locator('#reload:visible').waitFor()
    if(garage)await p.setViewportSize({width:390,height:844})
    await ext.evaluate(handle=>handle.restoreContext())
    await ext.dispose()
    await p.locator('#loading').waitFor({state:'hidden'})
    const quality=p.locator('[data-do=quality]:visible').first()
    await quality.waitFor()
    await check('Восстановление')
    for(let i=0;i<3;i++){
      await quality.click()
      await check('Переключение качества '+(i+1))
    }
    await p.locator('[data-do=resume]:visible').first().click()
    await p.locator('#hud:visible').waitFor()
    await check('Возврат на улицу')
  }
  // Гарантированно выгружаем ближние кварталы после восстановления.
  await p.setViewportSize({width:1120,height:700})
  await p.keyboard.press('m')
  await p.locator('#search').fill('Останкино')
  await p.locator('#search').press('Enter')
  await p.locator('[data-do=teleport]').click()
  await p.locator('#hud:visible').waitFor()
  await p.locator('#loading').waitFor({state:'hidden'})
  await check('Дальний переезд')
  await p.keyboard.down('w')
  await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)>10)
  await p.keyboard.up('w')
  assert.deepEqual(warnings,[])
  console.log('Две потери контекста, гараж, поворот экрана, смена качества, переезд и разгон')
})
