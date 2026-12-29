import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameRate} from '../src/render/frame-rate'

function screen(scale:number,target=1.5){
  const rate=new FrameRate()
  const changes:number[]=[]
  return {rate,changes,draw(count:number,dt:number){
    for(let i=0;i<count;i++){
      const ratio=Math.min(target,rate.measure(dt,scale))
      if(Math.abs(ratio-scale)>.04){
        scale=ratio
        changes.push(scale)
        rate.changed()
      }
    }
    return scale
  }}
}

test('Автоматическое качество реагирует на длительную просадку, даже ниже четырёх кадров в секунду',()=>{
  const game=screen(1.5)
  assert.ok(game.draw(10,.12)<1.15)
  assert.ok(game.draw(10,.12)<.8)
  assert.equal(game.draw(25,.12),.64)
  assert.equal(game.changes.length,3)
  assert.equal(game.rate.fps,8)
  const slow=screen(1)
  assert.ok(slow.draw(8,.32)<.8)
  assert.equal(slow.rate.fps,3)
  const huge=screen(.52,.52)
  assert.equal(huge.draw(90,.15),.52)
  assert.equal(huge.changes.length,0)
})

test('Одиночная загрузка, возвращение на вкладку и стабильная частота не ухудшают разрешение',()=>{
  const game=screen(1.5)
  game.draw(180,1/60)
  game.draw(1,.54)
  game.draw(50,1/60)
  game.draw(12,1.001)
  game.draw(170,1/60)
  assert.equal(game.rate.fps,60)
  assert.equal(game.changes.length,0)
  assert.equal(game.draw(270,1/50),1.5)
  assert.equal(game.changes.length,0)
})

test('Восстановление после перегрузки постепенное, с ограничением размера буфера',()=>{
  const game=screen(.64,1)
  assert.equal(game.draw(150,1/60),.64)
  assert.equal(game.draw(33,1/60),.73)
  assert.ok(Math.abs(game.draw(810,1/60)-1)<1e-12)
  assert.equal(game.changes.length,4)
  assert.ok(game.draw(120,1/40)<1)
  assert.equal(game.changes.length,5)
})
