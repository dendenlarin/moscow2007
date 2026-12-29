import test from 'node:test'
import assert from 'node:assert/strict'
import {gridKey} from '../src/math'
import {waterline} from '../src/world/shipping'
import {DATUM} from '../src/world/relief'
import {spans,luzhnikiRail} from '../src/world/river-crossings'
import {RAIL,type Feature} from '../src/world/tiles'
import {Batch} from '../src/render/batch'
import {track} from '../src/render/railway'
import type {Decor} from '../src/render/streets'
import {model,roads as g,city} from './fixture'
import {covered,HEADROOM} from '../src/world/portals'
import {BRIDGE,roadClass,TECHNICAL} from '../src/world/roads'

function crossing(i:number,j:number,left=0,right=0){
  const a=g.point(i,0,left),b=g.point(i,1,left)
  const c=g.point(j,0,right),d=g.point(j,1,right)
  const u=b.x-a.x,v=b.z-a.z,p=d.x-c.x,q=d.z-c.z,det=u*q-v*p
  if(Math.abs(det)<.01)return
  const t=((c.x-a.x)*q-(c.z-a.z)*p)/det,s=((c.x-a.x)*v-(c.z-a.z)*u)/det
  if(t<=0||s<=0||t>=1||s>=1)return
  const x=a.x+t*u,z=a.z+t*v
  return {x,z,gap:g.levelAt(j,x,z)-g.levelAt(i,x,z)}
}

test('В пересечениях заглублённых дорог с наземными улицами хватает места для перекрытия',()=>{
  let count=0
  for(let i=0;i<g.a.length;i++){
    if(!g.below(i)||roadClass(g.attr[i])===TECHNICAL)continue
    const mid=g.point(i,.5)
    g.nearby(mid.x,mid.z,36,j=>{
      if(g.raised(j)||roadClass(g.attr[j])>=10)return
      const p=crossing(i,j)
      if(!p)return
      count++
      const where=[i,j,p.gap].join(' ')
      assert.ok(covered(g,i),where)
      assert.ok(p.gap>HEADROOM+.58,where)
    })
  }
  assert.ok(count>=259)
  assert.ok(g.below(266586)&&!covered(g,266586))
})

test('У Лужников и на коротких развязках сохраняется верхний пролёт и просвет под балками у обеих кромок',()=>{
  for(const [a,b] of [[77321,116473],[77322,31768],[77323,101019],
    [100951,101021],[100952,31770],[100952,116471],[100969,31770],[100969,116471],
    [100970,101021],[101002,100993],[101002,116478],[101003,31764],[101037,116465],
    [101037,100971],[31720,83487],[83525,83486],[68129,68134],[68130,212550],
    [214909,212551],[214910,68134],[2897,2762],[2898,93505],[121957,130624],[121958,130688]]){
    assert.ok(g.attr[b]&BRIDGE)
    assert.ok(crossing(a,b),a+' × '+b)
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const p=crossing(a,b,g.width[a]*i*.5,g.width[b]*j*.5)
      if(p)assert.ok(p.gap-1.34>=HEADROOM,[a,b,i,j,p.gap].join(' '))
    }
  }
})

test('Ответвление Большой Садовой отделяется до спуска в тоннель, вся полоса на поверхности',async()=>{
  const w=city()
  await w.load(g.point(39052,.5),230)
  assert.equal(g.a[278837],g.a[142210])
  assert.equal(g.b[278837],g.a[39051])
  assert.equal(g.b[142210],g.a[142211])
  assert.ok(g.below(142211)&&covered(g,39028))
  for(const id of [278837,39051,39052,39053,39054]){
    for(let i=0;i<=32;i++)for(const d of [-2.55,0,2.55]){
      const p=g.point(id,i/32,d)
      assert.equal(p.y,0)
      assert.ok(!model.cuts.blocked(p.x,p.z)&&!w.blocked(p.x,p.z,.04),id+' / '+i+' / '+d)
    }
  }
})

test('По обеим колеям между мостами Малого кольца совпадают стыки, на дороге нет опор и насыпи',async()=>{
  const w=city()
  await w.load({x:-3600,z:3250},1300)
  const sections:Feature[]=[]
  for(let i=-36;i<=-21;i++)for(let j=19;j<=31;j++){
    for(const f of w.owned(gridKey(i,j)))if(f.kind===RAIL&&luzhnikiRail(f.seed,f.x,f.z))sections.push(f)
  }
  sections.sort((a,b)=>a.p[0]-b.p[0])
  assert.ok(sections.length>12)
  const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  const key=(x:number,y:number,z:number)=>[x,y,z].map(n=>n.toFixed(5)).join('/')
  for(const detail of [false,true]){
    const vertices=sections.map(f=>{
      const b=new Batch()
      track(b,f,false,g,w,detail?d:undefined)
      const points=new Set<string>()
      for(let j=0;j<b.pos.length;j+=3){
        const [x,y,z]=b.pos.slice(j,j+3)
        if(y>waterline-DATUM+15.7)points.add(key(x,y,z))
      }
      return points
    })
    for(let i=1;i<vertices.length;i++){
      const count=[...vertices[i]].filter(p=>vertices[i-1].has(p)).length
      assert.ok(count>=8,[i,count].join(' '))
    }
    for(const s of spans){
      if(s.id!=='luzhRail'&&s.id!=='andreevRail')continue
      const start=s.id==='luzhRail',u=Math.cos(s.rotation),v=-Math.sin(s.rotation)
      const points=start?vertices[0]:vertices.at(-1)!
      for(const mid of [-2.35,2.35])for(const rail of [-.766,.766])for(const edge of [-.082,.082]){
        const t=start?s.length*.5:-s.length*.5,d=mid+rail+edge
        const joint=key(s.x+t*u-v*d,waterline-DATUM+s.crown+.337,s.z+t*v+u*d)
        assert.ok(points.has(joint),s.id+' '+joint)
      }
    }
  }
  assert.ok(d.obstacles.length>40)
  for(const part of d.obstacles){
    const road=g.nearest(part,15,id=>!g.raised(id))
    if(road)assert.ok(road.distance>g.width[road.id]*.5+part.d/2,road.id+' '+road.distance)
  }
})
