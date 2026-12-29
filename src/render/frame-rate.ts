/** Считаем реальное время между кадрами, включая кадры дольше шага физики.
 * Пока вкладка скрыта, браузер может вызывать отрисовку раз в секунду. */
export class FrameRate {
  fps=60
  private count=0
  private elapsed=0
  private slow=0
  private sinceChange=0

  measure(dt:number,ratio:number) {
    if(dt<.001||dt>=.9)return ratio
    this.count++
    this.elapsed+=dt
    this.sinceChange+=dt
    if(dt>.0215)this.slow++
    // Не ждём все 45 кадров при серьёзной просадке. Одиночная задержка
    // при распаковке квартала сама по себе не снижает разрешение.
    if(this.count<45&&(this.count<8||this.elapsed<.74))return ratio
    const avg=this.elapsed/this.count,slow=this.slow/this.count
    this.fps=Math.round(1/avg)
    this.count=this.slow=this.elapsed=0
    const overload=avg>.033&&slow>.6
    if(this.sinceChange<(overload?.8:2.8))return ratio
    if(avg>.022&&slow>.18){
      const step=overload?(avg>.052?.68:.78):.86
      return Math.max(Math.min(.64,ratio),ratio*step)
    }
    return avg<.0178?ratio+.09:ratio
  }

  changed(){this.sinceChange=0}
}
