import test from 'node:test'
import assert from 'node:assert/strict'
import type {Player} from '../src/game/player.ts'
import type {Settings} from '../src/game/save.ts'
import type {Traffic} from '../src/game/traffic.ts'

test('Теплоход слышен только рядом, затихает с расстоянием и не держит источники',async t=>{
  const active=new Set<object>()
  const param=()=>({value:0,setTargetAtTime(v:number){this.value=v},setValueAtTime(){},
    linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}})
  const node=()=>({connect:(o:object)=>o,disconnect(){},gain:param(),frequency:param(),Q:param(),pan:param(),
    playbackRate:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})
  const source=()=>{
    const o={...node(),start(){active.add(o)},stop(){active.delete(o)}}
    return o
  }
  class Context{
    currentTime=0;state='running';sampleRate=100;destination=node()
    createBuffer(){return {getChannelData:()=>new Float32Array(200)}}
    async suspend(){this.state='suspended'}
    async resume(){this.state='running'}
  }
  for(const name of ['Gain','BiquadFilter','StereoPanner','DynamicsCompressor','MediaElementSource'])
    Object.assign(Context.prototype,{['create'+name]:node})
  for(const name of ['BufferSource','Oscillator'])Object.assign(Context.prototype,{['create'+name]:source})
  class Media{addEventListener(){}setAttribute(){}hasAttribute(){return false}pause(){}}
  const names={window:{AudioContext:Context},AudioContext:Context,Audio:Media,__MSK_RADIO__:'',
    fetch:()=>Promise.reject(Error('нет сети'))}
  const before=Object.keys(names).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)] as const)
  for(const [k,value] of Object.entries(names))Object.defineProperty(globalThis,k,{value,configurable:true,writable:true})
  t.mock.method(console,'warn',()=>{})
  t.after(()=>{for(const [k,d] of before)if(d)Object.defineProperty(globalThis,k,d);else Reflect.deleteProperty(globalThis,k)})

  const {Sound}=await import('../src/game/sound.ts')
  const settings={volume:.5,radioVolume:0,station:0,muted:false} as Settings
  const sound=new Sound(settings)
  const inside=sound as unknown as {ctx?:Context;boat?:{exhaust:{gain:{gain:{value:number}}};pan:{pan:{value:number}}}}
  const hero={motion:{x:0,z:0,speed:0,heading:0,slip:0},walking:true,vehicle:{kind:'sedan'}} as unknown as Player
  const traffic={cars:[],trams:{cars:[]}} as unknown as Traffic
  const hear=(distance?:number,x=distance)=>{
    if(inside.ctx)inside.ctx.currentTime+=1
    sound.update(hero,traffic,false,0,0,undefined,distance===undefined?undefined:{x:x!,z:0,slow:false,distance})
    return inside.boat?.exhaust.gain.gain.value??0
  }
  hear(20)
  assert.equal(inside.ctx,undefined,'До первого действия игрока звука нет')
  sound.gesture()
  hear()
  const quiet=active.size
  // Пульсация двигателя меняет громкость не больше чем на 22%.
  const levels=[20,80,150].map(d=>hear(d))
  assert.equal(active.size,quiet+3)
  assert.ok(levels[0]>levels[1]*1.3&&levels[1]>levels[2]*1.3&&levels[2]>0,levels.join())
  assert.ok(inside.boat!.pan.pan.value>0)
  hear(80,-80)
  assert.ok(inside.boat!.pan.pan.value<0)
  assert.equal(hear(190),0)
  assert.equal(active.size,quiet)
  hear(30)
  settings.muted=true
  sound.configure()
  assert.equal(active.size,quiet)
  hear(30)
  assert.equal(active.size,quiet)
  settings.muted=false
  hear(30)
  sound.pause(true)
  assert.equal(inside.ctx!.state,'suspended')
})
