import {clamp,formatDistance,mix,type Vec} from '../math.ts'
import {elevation} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import type {Guidance} from '../world/route.ts'

/** Равномерный шаг по длине пути. Отметка на эстакаде относится к
 * настилу, в тоннеле к дороге под землёй. Вызывается при выборе цели. */
export function profileSamples(g:Roads,route:Guidance){
  const {points}=route,distance=points[0].left
  const n=clamp(Math.ceil(distance/8),24,512)
  const line=[]
  for(let i=0,j=1;i<=n;i++){
    const left=distance*(1-i/n)
    while(j<points.length-1&&points[j].left>left)j++
    const a=points[j-1],b=points[j]
    const t=(a.left-left)/(a.left-b.left||1)
    const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t)
    line.push({x,z,height:elevation(x,z)+g.levelAt(b.edge,x,z)})
  }
  return line
}

export function showProfile(el:HTMLElement,g:Roads,route:Guidance,mark:(p?:Vec)=>void){
  const line=profileSamples(g,route),n=line.length-1,length=route.points[0].left
  const heights=line.map(p=>p.height)
  const low=Math.min(...heights),high=Math.max(...heights)
  const y=(h:number)=>25-42*(h-(low+high)*.5)/Math.max(8,high-low)
  const path=heights.map((h,i)=>(320*i/n).toFixed(1)+' '+y(h).toFixed(1)).join('L')
  el.innerHTML=`
    <div><b>По дороге · ${formatDistance(length)}</b><span>Перепад ${Math.round(high-low)} м</span></div>
    <div class="profile-plot">
      <svg viewBox="0 0 320 50" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="height-fill" x2="0" y2="1">
          <stop stop-color="#ffbf51" stop-opacity=".44"/><stop offset="1" stop-color="#ffbf51" stop-opacity=".04"/>
        </linearGradient></defs>
        <path d="M0 25H320M0 49H320" stroke="#ffffff32"/>
        <path d="M${path}L320 50H0Z" fill="url(#height-fill)"/>
        <path d="M${path}" fill="none" stroke="#ffca63" stroke-linejoin="round" stroke-width="2.2"/>
        <g visibility="hidden"><path d="M0 -50V50" stroke="white"/><circle r="3.5" fill="#fff"/></g>
      </svg>
      <input type="range" min="0" max="${n}" step="1" value="0" aria-label="Высота по пути">
    </div><output></output>`
  const input=el.querySelector('input')!,out=el.querySelector('output')!,pointer=el.querySelector('g')!
  const reset=()=>{
    pointer.setAttribute('visibility','hidden')
    out.textContent='Старт '+Math.round(heights[0])+' м  ·  Финиш '+Math.round(heights[n])+' м'
    mark()
  }
  const pick=(i:number)=>{
    const a=Math.max(0,i-1),b=Math.min(n,i+1)
    const slope=100*(heights[b]-heights[a])*n/((b-a)*length)
    const grade=Math.abs(slope)<.05?'ровно':(slope>0?'подъём ':'спуск ')+Math.abs(slope).toFixed(1).replace('.',',')+'%'
    pointer.setAttribute('visibility','visible')
    pointer.setAttribute('transform','translate('+320*i/n+' '+y(heights[i])+')')
    out.textContent=formatDistance(length*i/n)+' · ≈ '+Math.round(heights[i])+' м · '+grade
    input.setAttribute('aria-valuetext',out.textContent)
    mark(line[i])
  }
  input.oninput=input.onfocus=()=>pick(input.valueAsNumber)
  input.onpointermove=e=>{
    if(e.pointerType==='mouse'&&!e.buttons)pick(clamp(Math.round(e.offsetX*n/input.clientWidth),0,n))
  }
  input.onblur=reset
  input.onpointerleave=e=>{if(e.pointerType==='mouse'&&document.activeElement!==input)reset()}
  reset()
  el.hidden=false
}
