import {withBrowser,address} from './browser.mjs'
import assert from 'node:assert/strict'

// За один пересчёт качества допускается одна пара записей в буфер.
// Повторная установка тех же размеров тоже очищает буфер WebGL.
await withBrowser(async open=>{
  const page=await open(address(process.argv[2])+'?place=academy',{viewport:{width:1440,height:900},deviceScaleFactor:2})
  await page.evaluate(()=>{
    const {stage,pause}=window.preview
    pause(true)
    const canvas=stage.renderer.domElement
    let writes=0
    for(const prop of ['width','height']){
      const {get,set}=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,prop)
      Object.defineProperty(canvas,prop,{get,set(v){writes++;set.call(this,v)}})
    }
    window.writes=()=>{const n=writes;writes=0;return n}
  })
  let failures=0
  for(const [width,height] of [[1440,900],[412,850],[850,412],[1440,900]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>Math.abs(window.preview.stage.camera.aspect-innerWidth/innerHeight)<1e-6)
    const data=await page.evaluate(()=>{
      const {stage,draw}=window.preview
      const {renderer,camera}=stage,canvas=renderer.domElement,gl=renderer.getContext()
      const results=[]
      window.writes()
      for(const q of ['auto','low','high','high','auto']){
        const before=stage.pixelRatio
        const time=performance.now()
        stage.setQuality(q)
        const cost=performance.now()-time
        draw()
        const ratio=renderer.getPixelRatio()
        const ok=Math.floor(innerWidth*ratio)===canvas.width&&Math.floor(innerHeight*ratio)===canvas.height&&
          gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&stage.pixelRatio===ratio&&
          Math.abs(camera.aspect-innerWidth/innerHeight)<1e-6&&!gl.isContextLost()
        results.push({q,writes:window.writes(),changed:before!==ratio,ok,cost:+cost.toFixed(2)})
      }
      return results
    })
    for(const r of data)if(!r.ok||r.writes!==(r.changed?2:0))failures++
    console.log(width,height,'установок размера',data.map(r=>r.writes).join('/'),'затраты, мс',data.map(r=>r.cost).join('/'))
  }
  assert.equal(failures,0,'Число лишних пересчётов или несовпадений камеры и кадра')
})
