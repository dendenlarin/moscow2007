import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'
import {readFileSync, writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
// Принимаем зазор у кузова по фактическим объектам загруженных кварталов.
// Для каждого квадрата 96 м фонари, деревья и машины остаются в пределах видимости.
const yards=JSON.parse(gunzipSync(readFileSync('public/map/access.bin')))
const district=JSON.parse(readFileSync('public/map/catalog.json')).districts.academic.outline
const url=address(process.argv[2]||'http://127.0.0.1:5197/')
await withBrowser(async open=>{
 const page=await open(url,{viewport:{width:890,height:530}},p=>p.routeWebSocket('**/*',()=>{}))
 const result=await page.evaluate(async({yards,district})=>{
   const {stage:{city},world,pause,roads:g}=window.preview
   const {inside,gridKey,area}=await import('/src/math.ts')
   const {PATH,PITCH,HOUSE,STOP}=await import('/src/world/tiles.ts')
   const {tramPlatform}=await import('/src/render/tram-stop.ts')
   const {clearOfRoads}=await import('/src/render/streets.ts')
   const {PROP_SIZE}=await import('/src/models/street.ts')
   const checked=new Set(),platforms=new Set(),tramPosts=new Set()
   const {CAR_SIZE}=await import('/src/models/cars.ts')
   const {drivingOffset}=await import('/src/world/route.ts')
   pause(true)
   const grid=new Map()
   let objects=0
   const count={},freq={},seen=new Set(),problems=[]
   const add=(x,z,type,i)=>{
     if(!inside(x,z,district)&&type==='road')return
     const m=Math.floor(x/96),n=Math.floor(z/96),k=16384*m+n
     if(!grid.has(k))grid.set(k,{x:m*96+48,z:n*96+48,points:[]})
     grid.get(k).points.push({x,z,type,i})
     count[type]=(count[type]||0)+1
   }
   for(let i=278838;i<g.a.length;i++){
     if((g.attr[i]&15)>9||g.raised(i))continue
     const service=!!(g.attr[i]&8192),two=!service&&!(g.attr[i]&256)
     const max=Math.ceil(g.len[i]/1.25)
     for(const side of two?[-1,1]:[1])for(let n=0;n<=max;n++){
       const p=g.point(i,n/max,service?0:side*drivingOffset(g,i,0,n/max))
       add(p.x,p.z,service?'service':'road',i)
     }
   }
   for(const [i,[a,b]] of yards.edges.entries()){
     const [x,z]=yards.nodes[a], [u,v]=yards.nodes[b]
     const max=Math.ceil(Math.hypot(u-x,v-z)/11)
     for(let k=0;k<=max;k++)add((x+(u-x)*k/max)*.1,(z+(v-z)*k/max)*.1,'yard',i)
   }
   // Узкое примыкание может пересекать тротуар по диагонали. Проверяем
   // всю ширину тротуара от улицы до начала дворового асфальта.
   for(const [id,list] of g.courts.entries){
     const n=g.a[id],m=g.b[id],u=(g.x[m]-g.x[n])/g.len[id],v=(g.z[m]-g.z[n])/g.len[id]
     const kind=g.attr[id]&15
     for(const e of list){
       const end=Math.min(e.depth||Infinity,kind>=7?1.04:kind>3?3.1:5.8)
       const count=Math.ceil(end*Math.hypot(1,e.slope)*2)
       for(let i=0;i<=count;i++){
         const d=end*i/count,t=e.at+d*e.slope,s=e.side*(d+g.width[id]/2)
         add(g.x[n]+u*t-v*s,g.z[n]+v*t+u*s,'entrance',id)
       }
     }
   }
   for(const [i,[,,x,z]] of yards.houses.entries())add(x*.1,z*.1,'stop',i)
   // Подход к двери может идти поперёк открытой парковки. Проверяем
   // вместе с дворами, когда в кадре уже стоят все припаркованные машины.
   const {shops,approach}=await import('/src/render/storefronts.ts')
   for(const p of shops){
     const n=Math.ceil((p.path-1.6)*2)
     for(let i=0;i<=n;i++){
       const d=1.6+(p.path-1.6)*i/n
       add(p.x+d*p.s,p.z+d*p.c,'shop',p.seed)
     }
   }
   // Подходы к подъездам. Берём позиции с тем же запасом, что у идущего героя.
   const {nearExit,portals}=await import('/src/world/academic.ts')
   const {CELL}=await import('/src/world/roads.ts')
   await world.load({x:-2600,z:6710},2250)
   const xs=district.filter((_,i)=>!(i%2)),zs=district.filter((_,i)=>i%2)
   const range=v=>[Math.floor(Math.min(...v)/CELL)-1,Math.floor(Math.max(...v)/CELL)+1]
   const [west,east]=range(xs),[north,south]=range(zs)
   for(let i=west;i<=east;i++)for(let j=north;j<=south;j++)for(const f of world.owned(gridKey(i,j))){
     const p=f.p
     if(f.kind===STOP&&p.length===10&&inside(f.x,f.z,district)){
       const q=tramPlatform(f)
       const {x,z,u,v,width,half,poleX,poleZ}=q
       const step=Math.min(.18,(width-.68)*.5)
       // Проверяем подход вдоль платформы до самой стойки.
       for(let d=-half+.35;d<half-.35;d+=.32){
         const a=x+u*d+v*step,b=z+v*d-u*step
         if(Math.hypot(a-poleX,b-poleZ)<.5)continue
         add(a,b,'tram',f.seed)
       }
     }
     if(f.kind===PATH&&f.style===4&&inside(f.x,f.z,district)){
       for(let j=2;j<p.length;j+=2){
         const x=p[j-2],z=p[j-1],dx=p[j]-x,dz=p[j+1]-z,len=Math.hypot(dx,dz)
         if(len<.1)continue
         const n=Math.max(2,Math.ceil(len/.43))
         for(let k=0;k<=n;k++){
           if(j===2&&len*k/n<.37||j===p.length-2&&len*(n-k)/n<.37)continue
           const u=x+dx*k/n,v=z+dz*k/n
           if(nearExit(u,v)&&portals.some(o=>{
             const l=u-o.x,r=v-o.z,c=Math.cos(o.rotation),s=Math.sin(o.rotation)
             return Math.abs(l*c-r*s)<3.62&&Math.abs(l*s+r*c)<5.96
           }))continue
           add(u,v,'foot',f.seed)
         }
       }
     }
     if(f.kind!==HOUSE||!f.estimatedDoors)continue
     const sign=area(p)>0?1:-1
     for(let k=0;k<f.estimatedDoors.length;k+=2){
       const end=f.estimatedDoors[k]*2,start=(end+p.length-2)%p.length,d=f.estimatedDoors[k+1]/10
       const x=p[start],z=p[start+1],u=p[end]-x,v=p[end+1]-z,w=Math.hypot(u,v)
       for(const y of [.7,1.35]){
         const a=x+(d*u+sign*y*v)/w,b=z+(d*v-sign*y*u)/w
         add(a,b,'step',f.seed)
         if(approach(a,b))problems.push(['step',f.seed,+a.toFixed(2),+b.toFixed(2),'shop'])
       }
     }
   }
   for(const cell of [...grid.values()].sort((a,b)=>a.x===b.x?a.z-b.z:a.x-b.x)){
     await city.prepare(cell,142)
     for(const [id,patch] of city.patches){
       if(checked.has(id))continue
       checked.add(id)
       const note=(type,o,reason)=>{
         count[type]=(count[type]||0)+1
         if(!reason)return
         const key=type+'/'+reason
         freq[key]=(freq[key]||0)+1
         problems.push([type,id,+o.x.toFixed(2),+o.z.toFixed(2),reason])
       }
       for(const f of world.owned(id)){
         if(f.kind!==STOP||f.p.length!==10||!inside(f.x,f.z,district))continue
         const site=tramPlatform(f)
         if(!patch.obstacles.some(b=>Math.hypot(b.x-site.poleX,b.z-site.poleZ)<.01))
           problems.push(['missing',f.seed,f.x,f.z,'pole'])
         else tramPosts.add(f.seed)
       }
       for(const obj of patch.plants){
         const {x,z,type}=obj
         if(!inside(x,z,district))continue
         note(type===8?'bush':'tree',obj,world.has(x,z,PITCH,.33)?'pitch':world.has(x,z,HOUSE)?'house':null)
       }
       for(const obj of patch.props){
         const {x,z,kind}=obj
         if(!inside(x,z,district))continue
         if(kind==='busSign'&&obj.stopName)note('stopPost',obj,world.onTrack(x,z,.4)||!clearOfRoads(g,x,z,.4)?'edge':null)
         if(kind==='kiosk'||kind==='flowers')note(kind,obj,world.onPath(x,z,1.24)?'path':world.blocked(x,z,1.25)?'house':null)
         if(kind==='bin')note(kind,obj,world.has(x,z,HOUSE)?'house':null)
       }
     }
     const obs=[...city.obstacles,...city.parked.map(c=>({...c,w:CAR_SIZE[c.kind].width*.88,d:CAR_SIZE[c.kind].length*.97}))]
     objects+=obs.length
     // Пешеходная линия часто проходит через саму метку остановки.
     // Тогда проверяем непрерывную полосу с обеих сторон павильона,
     // в границах его мощения. Сойти на проезжую часть нельзя.
     const stand=b=>b.w===PROP_SIZE.stop.width&&b.d===PROP_SIZE.stop.depth
     for(const b of obs){
       if(!stand(b)||Math.hypot(cell.x-b.x,cell.z-b.z)>68||!inside(b.x,b.z,district))continue
       const key=b.x+','+b.z
       if(platforms.has(key))continue
       platforms.add(key)
       const cs=Math.cos(b.heading),sn=Math.sin(b.heading)
       const sample=(u,v)=>cell.points.push({x:b.x+u*cs-v*sn,z:b.z+u*sn+v*cs,type:'platform',i:platforms.size})
       for(const side of [-1,1]){
         for(let j=-10;j<=10;j++)sample(j*.3,side*1.69)
         for(let j=-5;j<=5;j++)sample(side*3,j*1.69/5)
       }
     }
     for(const {x,z,type,i} of cell.points){
       const issue=(name,b={x,z})=>{
         const key=type+'/'+name
         freq[key]=(freq[key]||0)+1
         const hash=key+'/'+Math.round(b.x)+'/'+Math.round(b.z)
         if(seen.has(hash))return
         seen.add(hash)
         problems.push([type,i,+x.toFixed(2),+z.toFixed(2),name,+b.x.toFixed(2),+b.z.toFixed(2),b.w,b.d,b.heading])
       }
       const radius=type==='foot'||type==='step'||type==='platform'||type==='tram'?.34:.85
       if(type==='tram'&&(world.onTrack(x,z,radius)||!clearOfRoads(g,x,z,radius)))issue('edge')
       if(type==='platform'&&!clearOfRoads(g,x,z,radius))issue('curb')
       if(world.blocked(x,z,radius))issue('wall')
       for(const b of obs){
         if(type==='foot'&&stand(b)&&platforms.has(b.x+','+b.z))continue
         const u=x-b.x,v=z-b.z
         if(u*u+v*v>(b.w*.5+b.d*.5+1)**2)continue
         const cs=Math.cos(b.heading),sn=Math.sin(b.heading)
         const dx=Math.max(0,Math.abs(cs*u+sn*v)-b.w*.5),dz=Math.max(0,Math.abs(cs*v-sn*u)-b.d*.5)
         if(dx*dx+dz*dz<radius**2)issue(b.kind?'parked':b.w===.29?'tree':b.d===.09?'fence':'prop',b)
       }
     }
   }
   count.platforms=platforms.size
   count.tramPosts=tramPosts.size
   return {count,objects,freq,cells:grid.size,problems}
 },{yards,district})
 writeFileSync('.cache/ak-physical.json',JSON.stringify(result))
 console.log(JSON.stringify({cells:result.cells,count:result.count,freq:result.freq}))
 assert.ok(result.objects>1000&&result.cells>=600&&result.count.stop>=650)
 assert.ok(result.count.road>=37000&&result.count.yard>=86000)
 assert.ok(result.count.foot>220000&&result.count.step>=700&&result.count.tram>=600)
 assert.equal(result.count.platforms,64)
 assert.equal(result.count.stopPost,1)
 assert.equal(result.count.tramPosts,26)
 assert.equal(result.problems.length,0,'Подробности в .cache/ak-physical.json')
})
