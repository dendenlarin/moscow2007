import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

await withBrowser(async open=>{
  const page=await open(address(process.argv[2]),{viewport:{width:1280,height:800}})
  await page.keyboard.press('Escape')
  for(let n=0;n<2;n++)await page.locator('[data-do=traffic]').click()
  await page.keyboard.press('Escape')
  const routes=process.argv[3]==='bridges'?[
    ['kosygina',266584,241],['vernadskogo',100925,145],['luzhniki',31768,204],
    ['komsomol',100951,94],['garden',142211,96],['split',39051,85],['gagarin',31720,159]
  ]:[['quay',73034,129],['metrobridge',209341,215],['portal',192266,245],['exit',270906,363]]
  for(const [name,id,len] of routes){
    await page.evaluate(async ({id,len})=>{
      const {stage,move,roads,p,hero,world}=window.preview
      // Изгиб набережной проходит под обеими половинами моста.
      await move(roads.point(id,.02),-1,id===73034?roads.heading(73036):undefined)
      window.measure=[]
      const a=p.x,b=p.z
      const record=()=>{
        const car=stage.scene.children.find(g=>g.visible&&g.isGroup&&g.children[0]?.geometry?.attributes.axle)
        const above=p.y
        const d=Math.hypot(p.x-a,p.z-b)
        const deck=id===73034?roads.nearest(p,8,i=>roads.name(i)==='мост Лужники'):null
        window.measure.push([d,hero.speedKmh,hero.damage,above,world.readyAround(p),stage.camera.position.y,car?.position.y,deck?.y??0])
        if(d<len&&window.measure.length<1500)requestAnimationFrame(record)
      }
      record()
    },{id,len})
    await page.keyboard.down('w')
    await page.waitForFunction(()=>window.measure.at(-1)?.[0]>80)
    await page.screenshot({path:'.cache/levels-'+name+'-approach.jpg',quality:92})
    await page.waitForFunction(limit=>window.measure.at(-1)?.[0]>=limit,len)
    await page.keyboard.up('w')
    await page.screenshot({path:'.cache/levels-'+name+'-end.jpg',quality:92})
    const frames=await page.evaluate(()=>window.measure)
    const min=Math.min(...frames.map(f=>f[3])),max=Math.max(...frames.map(f=>f[3]))
    console.log(name,frames.length,'кадров',min.toFixed(2),max.toFixed(2),'м над землёй',frames.at(-1)[1],'км/ч')
    assert.ok(frames.every(f=>f[2]===0&&f[4]))
    assert.ok(frames.every((f,k)=>!k||Math.abs(f[5]-frames[k-1][5])<.9))
    if(name==='metrobridge')assert.ok(max>24 && min>2)
    if(name==='portal')assert.ok(min< -6 && max> -1)
    if(name==='exit')assert.ok(min< -12 && max>0)
    if(name==='kosygina'||name==='vernadskogo')assert.ok(min< -5.7&&max< -2)
    if(name==='luzhniki')assert.ok(min>5.6)
    if(name==='komsomol'||name==='split')assert.ok(min>0&&max<.2)
    if(name==='garden'||name==='gagarin')assert.ok(min< -5.6&&max> -1)
    if(name==='quay')assert.ok(min>0 && max<.2 && frames.some(f=>f[7]>23))
  }
})
