import test from 'node:test'
import assert from 'node:assert/strict'

// Файл подставляет сборка сайта. В тесте нет аудиоданных и сетевых запросов.
test('В эфире только запись владельца. Старые уровни и выбор станции переходят на два канала',async t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const settings:Record<string,number|boolean>={}
  Object.defineProperties(globalThis,{
    window:{value:{},configurable:true},
    __MSK_RADIO__:{value:'/music/live.mp3',configurable:true},
    localStorage:{value:{getItem:()=>JSON.stringify({settings})},configurable:true}
  })
  t.after(()=>{
    for(const key of ['window','__MSK_RADIO__','localStorage'])Reflect.deleteProperty(globalThis,key)
    if(before)Object.defineProperty(globalThis,'localStorage',before)
  })
  const {Save}=await import('../src/game/save.ts')
  const {stations,tune}=await import('../src/game/radio.ts')
  assert.deepEqual(stations,['Радио выкл.','Радио 2007'])
  assert.equal(tune(),'/music/live.mp3')
  const levels=()=>{
    const {volume,radioVolume,station,muted}=new Save().settings
    return [volume,radioVolume,station,muted]
  }
  assert.deepEqual(levels(),[.45,.75,1,false])
  for(const station of [1,2,3]){
    Object.assign(settings,{station,volume:.6})
    assert.deepEqual(levels(),[.45,.75,1,false])
  }
  Object.assign(settings,{station:0,volume:0,muted:true})
  assert.deepEqual(levels(),[0,0,0,true])
  Object.assign(settings,{station:3,volume:.29,muted:false})
  assert.deepEqual(levels(),[.29,.29,1,false])
  Object.assign(settings,{radioVolume:.84,volume:0})
  assert.deepEqual(levels(),[0,.84,1,false])
  Object.assign(settings,{radioVolume:0,volume:.6})
  assert.deepEqual(levels(),[.6,0,1,false])
  Object.assign(settings,{radioVolume:-.6,volume:2})
  assert.deepEqual(levels(),[1,0,1,false])
})
