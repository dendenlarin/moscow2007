import test from 'node:test'
import assert from 'node:assert/strict'
import {RoomPulse} from '../src/net/client.ts'

test('После 15 секунд без кадра сокет сначала получает шанс ответить',()=>{
  const pulse=new RoomPulse()
  pulse.heard(100)
  assert.equal(pulse.tick(115,false),'ping')
  assert.equal(pulse.tick(15115,false),'ping')
  assert.equal(pulse.tick(15134,false),undefined)
  pulse.heard(15179)
  assert.equal(pulse.tick(18120,false),undefined)
  pulse.heard(18130)
  assert.equal(pulse.tick(18315,false),'ping')
})

test('Нет ответа даже на проверку. При непрерывных кадрах остаётся восьмисекундный предел',()=>{
  const pulse=new RoomPulse()
  pulse.heard(100)
  assert.equal(pulse.tick(100,false),'ping')
  assert.equal(pulse.tick(3300,false),'ping')
  assert.equal(pulse.tick(5100,false),'ping')
  assert.equal(pulse.tick(8099,false),undefined)
  assert.equal(pulse.tick(8100,false),'close')
})

test('В скрытой вкладке не обрываем соединение. После возврата проверяем его заново',()=>{
  const pulse=new RoomPulse()
  pulse.heard(100)
  assert.equal(pulse.tick(5200,false),'ping')
  assert.notEqual(pulse.tick(40000,true),'close')
  assert.equal(pulse.tick(41000,false),'ping')
  pulse.heard(41010)
  assert.notEqual(pulse.tick(44010,false),'close')
})
