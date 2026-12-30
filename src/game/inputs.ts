import type { Control } from './physics.ts'

const gameKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft',
  'ShiftRight','KeyF','KeyE','KeyR','KeyM','KeyJ','KeyC','KeyV','KeyH','KeyG','KeyN','KeyT','KeyP','Escape','KeyQ','Enter','KeyL','KeyX','KeyB','Digit1','Digit2','Digit3','Minus','Equal','KeyI','KeyU']
export class Input {
  readonly keys=new Set<string>()
  private fingers=new Map<number,string>()
  onAction:(key:string)=>void=()=>{}
  onGesture:()=>void=()=>{}
  onFocus:(focused:boolean)=>void=()=>{}
  onRoster:(held:boolean)=>boolean=()=>false
  private hold(code:string){return this.keys.has(code)}
  constructor(){
    window.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey)return
      if(e.code==='Tab'){
        // Сохраняем системную навигацию в меню, формах и по Shift+Tab.
        if(e.shiftKey||e.target instanceof HTMLInputElement)return
        if(this.keys.has('Tab')||!e.repeat&&this.onRoster(true)){
          this.keys.add('Tab')
          e.preventDefault()
        }
        return
      }
      if(!gameKeys.includes(e.code))return
      if(e.target instanceof HTMLInputElement && e.code!=='Escape')return
      if(e.target instanceof HTMLButtonElement && (e.code==='Space'||e.code==='Enter'))return
      e.preventDefault()
      this.onGesture()
      this.keys.add(e.code)
      if(!e.repeat)this.onAction(e.code)
    })
    window.addEventListener('keyup',e=>{
      if(this.keys.delete(e.code)&&e.code==='Tab')this.onRoster(false)
    })
    const focus=(active:boolean)=>{
      if(!active)this.clear()
      this.onFocus(active)
    }
    window.addEventListener('blur',()=>focus(false))
    window.addEventListener('focus',()=>focus(!document.hidden))
    document.addEventListener('visibilitychange',()=>focus(!document.hidden))
    window.addEventListener('pointerdown',this.pointer.bind(this),true)
    for(const ev of ['pointerup','pointercancel','lostpointercapture'] as const){
      window.addEventListener(ev,e=>{
        const code=this.fingers.get(e.pointerId)
        if(!code)return
        this.fingers.delete(e.pointerId)
        if(![...this.fingers.values()].includes(code))this.keys.delete(code)
        this.updateButtons()
      },true)
    }
  }
  private pointer(e:PointerEvent) {
    this.onGesture()
    if(!(e.target instanceof Element))return
    const btn=e.target.closest<HTMLElement>('[data-key]')
    const code=btn?.dataset.key
    if(!btn||!code)return
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    this.fingers.set(e.pointerId,code)
    this.keys.add(code)
    this.updateButtons()
    this.onAction(code)
  }
  private updateButtons(){
    for(const el of document.querySelectorAll<HTMLElement>('[data-key]')){
      el.classList.toggle('held',this.keys.has(el.dataset.key!))
    }
  }
  clear() {
    if(this.keys.has('Tab'))this.onRoster(false)
    this.keys.clear();this.fingers.clear();this.updateButtons()
  }
  read():Control {
    const k=(a:string,b:string)=>(this.hold(a)||this.hold(b))?1:0
    return {
      gas:k('KeyW','ArrowUp')-k('KeyS','ArrowDown'),
      steer:k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),
      handbrake:this.hold('Space'),boost:!!k('ShiftLeft','ShiftRight')
    }
  }
}
