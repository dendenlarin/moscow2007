import type {TransitRide} from './transit.ts'
import {tune} from './radio.ts'
import { binary } from '../assets.ts'
import { clamp, distance, type Vec } from '../math.ts'
import type { Player } from './player.ts'
import type { Traffic } from './traffic.ts'
import type { Settings } from './save.ts'

type Layer={gain:GainNode;src:AudioBufferSourceNode}
type Effect={gain:GainNode;osc:OscillatorNode}
type Ship=Vec&{slow:boolean;distance:number}
// Дальше двигатель теплохода не слышен, и его источники остановлены.
const shipRange=190
const set=(a:AudioParam,v:number,t:number,d=.055)=>a.setTargetAtTime(v,t,d)

export class Sound {
  private ctx?:AudioContext
  private effects!:GainNode
  private engine?:Layer
  private city?:Layer
  private rail?:{wheels:Layer;motor:Effect;pan:StereoPannerNode;x:number;z:number;doors:number}
  private boat?:{engine:Effect;exhaust:Layer;wake:Layer;pan:StereoPannerNode}
  private wind!:GainNode
  private gravel!:GainNode
  private siren!:Effect
  private skid!:Effect
  private horn!:Effect[]
  private noise!:AudioBuffer
  private music?:HTMLAudioElement
  private radio!:GainNode
  private lastTick=-1
  private settings:Settings
  private _paused=false
  private position=0
  private inCar=true
  private loaded=false
  get active(){return this.ctx?.state==='running' && !this._paused && this.music?.paused===false}
  get ready(){return this.loaded}
  constructor(settings:Settings){this.settings=settings}

  /** Звук и декодирование не задерживают первый кадр. */
  gesture(){
    if(!window.AudioContext)return
    if(!this.ctx){
      this.ctx=new AudioContext({latencyHint:'interactive'})
      this.init(this.ctx)
    }
    if(this.ctx.state==='suspended'&&!this._paused)void this.ctx.resume().catch(()=>{})
    this.configure()
  }
  private init(c:AudioContext){
    const limiter=c.createDynamicsCompressor()
    limiter.threshold.value=-6
    limiter.knee.value=8
    limiter.ratio.value=8
    limiter.attack.value=.004
    limiter.release.value=.14
    limiter.connect(c.destination)
    // Суммируем каналы у общего ограничителя. У мотора и радио разные регуляторы.
    this.effects=this.silent(limiter)
    const noise=this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
    const a=noise.getChannelData(0)
    for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
    this.wind=this.rumble(430,.7).gain
    this.gravel=this.rumble(1580,1.9).gain
    this.siren=this.tone('triangle',680)
    this.horn=[this.tone('sawtooth',396),this.tone('sawtooth',502)]
    this.skid=this.tone('triangle',1100)
    this.music=new Audio()
    this.music.loop=true
    this.music.preload='none'
    this.music.setAttribute('playsinline','')
    this.music.addEventListener('loadedmetadata',()=>{
      if(this.music&&this.position>0&&this.position<this.music.duration)
        this.music.currentTime=this.position
    })
    this.radio=this.silent(limiter)
    c.createMediaElementSource(this.music).connect(this.radio)
    void Promise.all(['engine','city'].map(async name=>{
      const bytes=await binary('audio/'+name+'.mp3')
      const audio=await c.decodeAudioData(bytes.slice().buffer)
      const layer=this.loop(audio)
      if(name==='engine'){
        layer.src.playbackRate.value=.36
        this.engine=layer
      }else this.city=layer
    })).then(()=>{this.loaded=true}).catch(()=>console.warn('Недоступны локальные звуки машины'))
  }
  private silent(out:AudioNode=this.effects){
    const node=this.ctx!.createGain()
    node.gain.value=0
    node.connect(out)
    return node
  }
  private loop(buffer:AudioBuffer,f?:BiquadFilterNode,seconds=0,out?:AudioNode) {
    const src=this.ctx!.createBufferSource(),gain=this.silent(out)
    src.buffer=buffer
    src.loop=!seconds
    if(f)src.connect(f).connect(gain)
    else src.connect(gain)
    src.start()
    if(seconds)src.stop(this.ctx!.currentTime+seconds)
    return {gain,src}
  }
  private rumble(frequency:number,q:number,duration=0,out?:AudioNode) {
    const f=this.ctx!.createBiquadFilter()
    f.type='bandpass'
    f.frequency.value=frequency
    f.Q.value=q
    return this.loop(this.noise,f,duration,out)
  }
  private tone(type:OscillatorType,frequency:number,seconds=0,out?:AudioNode){
    const gain=this.silent(out),osc=this.ctx!.createOscillator()
    osc.type=type
    osc.frequency.value=frequency
    if(type==='sawtooth'){
      const mellow=this.ctx!.createBiquadFilter()
      mellow.type='lowpass'
      mellow.frequency.value=1540
      osc.connect(mellow).connect(gain)
    }else osc.connect(gain)
    osc.start()
    if(seconds)osc.stop(this.ctx!.currentTime+seconds)
    return {osc,gain}
  }
  pause(v:boolean) {
    this._paused=v
    this.configure()
    if(!this.ctx)return
    if(v)void this.ctx.suspend().catch(()=>{})
    else void this.ctx.resume().catch(()=>{})
  }
  configure() {
    const c=this.ctx,s=this.settings
    if(!c||!this.music)return
    const t=c.currentTime
    const silent=s.muted||this._paused
    const effects=silent?0:s.volume
    const radio=silent||!this.inCar||!s.station?0:s.radioVolume
    if(!effects){this.stopRail();this.stopBoat()}
    set(this.effects.gain,effects,t,.018)
    set(this.radio.gain,radio*.37,t,.035)
    if(!radio){
      this.music.pause()
      if(!s.station&&this.music.hasAttribute('src')){
        if(this.music.readyState)this.position=this.music.currentTime
        this.music.removeAttribute('src')
        this.music.load()
      }
      return
    }
    if(!this.music.hasAttribute('src')){
      const src=tune()
      if(!src)return
      this.music.src=src
    }
    if(this.music.paused)void this.music.play().catch(()=>{})
  }
  private pop(amount:number,freq:number,decay:number){
    const t=this.ctx!.currentTime
    const g=this.rumble(freq,.69,decay+.05).gain.gain
    g.setValueAtTime(amount,t)
    g.exponentialRampToValueAtTime(.0001,t+decay)
  }
  impact(strength:number){
    if(!this.ctx)return
    const t=this.ctx.currentTime,v=clamp(strength/17,.22,1)
    this.pop(v*.7,440,.34)
    this.pop(v*.26,2500,.19)
    const thud=this.tone('sine',135,.32)
    thud.osc.frequency.exponentialRampToValueAtTime(38,t+.21)
    thud.gain.gain.setValueAtTime(v*.6,t)
    thud.gain.gain.exponentialRampToValueAtTime(.001,t+.31)
  }
  private stopRail(){
    if(!this.rail)return
    this.rail.wheels.src.stop()
    this.rail.motor.osc.stop()
    this.rail.pan.disconnect()
    this.rail=undefined
  }
  private stopBoat(){
    if(!this.boat)return
    this.boat.engine.osc.stop()
    this.boat.exhaust.src.stop()
    this.boat.wake.src.stop()
    this.boat.pan.disconnect()
    this.boat=undefined
  }
  /** Синтезированный дизель и вода за кормой. Звучит только ближайшее судно. */
  private river(hero:Player,ship:Ship|undefined,yaw:number,t:number){
    if(!ship||ship.distance>=shipRange||hero.inMetro||this.settings.muted||!this.settings.volume)return this.stopBoat()
    if(!this.boat){
      const pan=this.ctx!.createStereoPanner()
      pan.connect(this.effects)
      this.boat={engine:this.tone('triangle',62,0,pan),exhaust:this.rumble(124,1.4,0,pan),wake:this.rumble(690,.6,0,pan),pan}
    }
    const {engine,exhaust,wake,pan}=this.boat,m=hero.motion
    const level=(1-ship.distance/shipRange)**2*(hero.walking?1:.6)
    const side=((ship.x-m.x)*Math.cos(yaw)+(ship.z-m.z)*Math.sin(yaw))/Math.max(ship.distance,20)
    const beat=1+.22*Math.sin(t*(ship.slow?11:17))
    set(pan.pan,side*.7,t,.12)
    set(engine.osc.frequency,ship.slow?47:62,t,.6)
    set(engine.gain.gain,level*.062*beat,t,.03)
    set(exhaust.gain.gain,level*.45*beat,t,.03)
    set(wake.gain.gain,level*(ship.slow?.03:.095),t,.4)
  }
  private passing(hero:Player,traffic:Traffic,yaw:number,t:number){
    const c=this.ctx!,m=hero.motion
    // За пределами слышимости нет ни зацикленного шума, ни генераторов.
    const cars=traffic.trams.cars
    let best=82,index=-1
    if(!this.settings.muted&&this.settings.volume>0)for(let i=0;i<cars.length;i++){
      const d=distance(m,cars[i])
      if(d<best){best=d;index=i}
    }
    if(index<0)return this.stopRail()
    const car=cars[index],head=cars[index-index%2]
    if(!this.rail){
      const pan=c.createStereoPanner()
      pan.connect(this.effects)
      this.rail={wheels:this.rumble(258,.76,0,pan),motor:this.tone('triangle',83,0,pan),
        pan,x:head.x,z:head.z,doors:head.doors}
    }
    const rail=this.rail
    const level=(1-best/82)**2*(hero.walking?1:.64)
    const side=((car.x-m.x)*Math.cos(yaw)+(car.z-m.z)*Math.sin(yaw))/Math.max(best,8)
    set(rail.pan.pan,side*.73,t,.12)
    set(rail.motor.osc.frequency,69+car.speed*19,t,.085)
    set(rail.motor.gain.gain,level*.039*clamp(car.speed*.35,0,1),t)
    set(rail.wheels.gain.gain,level*car.speed*.049,t)
    // Переход на другой состав, перенос игрока и подключение к комнате
    // не должны звучать как начало посадки.
    if(distance(rail,head)<3&&best<43){
      const opening=rail.doors<=.04&&head.doors>.04
      const closing=rail.doors>=.96&&head.doors<.96
      if(opening||closing){
        const air=this.rumble(1250,.88,.67,rail.pan).gain.gain
        air.setValueAtTime(level*.27,t)
        air.exponentialRampToValueAtTime(.0001,t+.64)
      }
      if(closing)for(const [hz,amp,decay] of [[864,.086,.76],[2128,.041,.44],[3624,.012,.25]]){
        const ding=this.tone('sine',hz,decay+.02,rail.pan).gain.gain
        ding.setValueAtTime(0,t)
        ding.linearRampToValueAtTime(level*amp,t+.005)
        ding.exponentialRampToValueAtTime(.0001,t+decay)
      }
    }
    rail.x=head.x;rail.z=head.z;rail.doors=head.doors
  }
  private subway(ride:TransitRide|undefined,t:number){
    const r=ride?.metroRide
    if(!r||!ride||this.settings.muted||!this.settings.volume){this.stopRail();return}
    const {distance:d,doors}=r.train.state(ride.elapsed)
    const v=clamp((r.train.state(ride.elapsed+.045).distance-d)/2.25,0,1)
    if(!this.rail){
      const pan=this.ctx!.createStereoPanner()
      pan.connect(this.effects)
      this.rail={wheels:this.rumble(219,.84,0,pan),motor:this.tone('triangle',48,0,pan),pan,x:0,z:0,doors:1}
    }
    const rail=this.rail
    set(rail.motor.osc.frequency,54+v*153,t,.08)
    set(rail.motor.gain.gain,Math.sqrt(v)*.043,t)
    set(rail.wheels.gain.gain,.04+v*(.54+.082*Math.cos(d*.504)),t)
    if((rail.doors>.96&&doors<=.96)||(rail.doors<.04&&doors>=.04)){
      const air=this.rumble(1210,.89,.92).gain.gain
      air.setValueAtTime(.32,t)
      air.exponentialRampToValueAtTime(.001,t+.84)
    }
    rail.doors=doors
  }
  update(hero:Player,traffic:Traffic,horn:boolean,wet:number,yaw=hero.motion.heading,ride?:TransitRide,ship?:Ship){
    const c=this.ctx
    if(!c||this._paused)return
    const t=c.currentTime
    if(t-this.lastTick<.022)return
    this.lastTick=t
    if(hero.inMetro){this.subway(ride,t);wet=0}
    else if(this.rail||traffic.trams.cars.length)this.passing(hero,traffic,yaw,t)
    this.river(hero,ship,yaw,t)
    const m=hero.motion
    const v=Math.min(1,Math.abs(m.speed)*.022)
    const driving=!hero.walking
    if(this.inCar!==driving){
      this.inCar=driving
      this.configure()
    }
    const on=driving?1:0
    if(this.engine){
      const kind=hero.vehicle.kind
      const size=kind==='bike'?1.68:kind==='bus'||kind==='suv'||kind==='van'||kind==='delivery'?.78:kind==='compact'?1.2:1
      set(this.engine.gain.gain,on*(.165+m.throttle*.245+v*.097+(m.boosting?.09:0)),t)
      set(this.engine.src.playbackRate,size*(.21+m.rpm*.000194+Math.sin(22*t)*.003),t,.038)
    }
    if(this.city)set(this.city.gain.gain,hero.inMetro?0:hero.riding?.35:hero.walking?.69:.36-v*.18,t,.24)
    const slip=m.drift?clamp(Math.abs(m.slip)*.16+.2,.22,1):m.brake && v>.21?.33:0
    set(this.skid.osc.frequency,910+v*420+Math.sin(t*56)*41,t,.015)
    set(this.skid.gain.gain,on*slip*.068,t,.034)
    set(this.wind.gain,hero.inMetro?.081:(v*v*.092+(m.boosting?.078:0))*on+wet*.042,t)
    set(this.gravel.gain,wet*.048+(slip*.12+(hero.offRoad?.081:.012)*v)*on,t)
    for(const h of this.horn)set(h.gain.gain,horn&&on?.105:0,t,.016)
    let nearest=Infinity
    if(hero.wanted&&!hero.inMetro)for(const car of traffic.cars)if(car.patrol&&car.active)nearest=Math.min(nearest,distance(m,car))
    if(hero.vehicle.kind==='police'&&m.boosting)nearest=1
    set(this.siren.gain.gain,Math.max(0,1-nearest/130)*.069,t)
    set(this.siren.osc.frequency,820+Math.sin(t*6)*274,t)
  }
}
