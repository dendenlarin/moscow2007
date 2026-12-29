import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

await withBrowser(async open=>{
  const page=await open(address(process.argv[2]),{viewport:{width:1216,height:736}})
  await page.keyboard.press('Escape')
  for(let n=0;n<2;n++)await page.locator('[data-do=traffic]').click()
  await page.keyboard.press('Escape')
  const pic=name=>page.screenshot({path:'.cache/portico-'+name+'.jpg',quality:92})
  for(const [prefix,street,x,z] of [
    ['','Леонтьевский переулок',-752.92,-1369.42],
    ['gnezdnik-','Большой Гнездниковский переулок',-872,-1543.85],
    ['georgiev-','Георгиевский переулок',-401.5,-914.95],
    ['savvin-','',-540.45,-1148.2]
  ]){
    for(const [which,sign] of [['out',1],['in',-1]]){
      const name=prefix+which
      const lamps=await page.evaluate(async ({street,x,z,sign})=>{
        const {stage,move,roads,p,hero}=window.preview
        const match=id=>street?roads.name(id)===street:[240726,249791,249792].includes(id)
        const origin=roads.nearest({x,z},9,match)
        const u=Math.sin(origin.heading),v=-Math.cos(origin.heading)
        const start={x:x-sign*22*u,z:z-sign*22*v}
        const a=roads.nearest(start,28,match)
        await move(a,-1,origin.heading+(sign===1?0:Math.PI))
        const measure=()=>sign*((p.x-x)*u+(p.z-z)*v)
        if(measure()>-12)throw new Error('В начале теста уже внутри арки')
        window.range=measure
        window.marks=[]
        const track=()=>{
          window.marks.push([measure(),hero.damage,stage.chase.length,p.speed])
          if(measure()<17&&window.marks.length<900)requestAnimationFrame(track)
        }
        requestAnimationFrame(track)
        return stage.city.lights.filter(o=>Math.hypot(o.x-x,o.z-z)<24).map(o=>[o.x,o.z])
      },{street,x,z,sign})
      console.log(name,lamps)
      await pic(name+'-start')
      await page.keyboard.down('w')
      await page.waitForFunction(()=>window.range()>-2.5)
      await page.evaluate(()=>window.preview.pause(true))
      await pic(name+'-inside')
      await page.evaluate(()=>window.preview.pause(false))
      await page.waitForFunction(()=>window.range()>17)
      await page.keyboard.up('w')
      await pic(name+'-end')
      const result=await page.evaluate(()=>[window.range(),window.preview.hero.damage,
        Math.min(...window.marks.map(v=>v[2])),window.preview.hero.speedKmh])
      console.log('Дистанция от центра, повреждения, расстояние до камеры, скорость',result)
      assert.ok(result[0]>17 && result[1]===0 && result[2]>5)
    }
  }
})
