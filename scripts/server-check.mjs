import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {version} from '../src/net/protocol.ts'

// Только локальная копия распакованного архива. Никаких запросов на продакшен.
const cwd=resolve(process.argv[2]||'.')
const origin='http://127.0.0.1:19007'
const sha=JSON.parse(readFileSync(resolve(cwd,'dist/version.json'),'utf8')).version
const clients=[],rooms=12
const server=spawn(process.execPath,['dist-server/start.js'],{
  cwd,stdio:['ignore','inherit','inherit'],env:{PATH:process.env.PATH,MSK_HOST:'127.0.0.1',PORT:'19007',
    MSK_ORIGIN:origin,MSK_MAX_ROOMS:String(rooms),MSK_MAX_CLIENTS:'64'}
})
const exit=once(server,'exit')
// У «Академической» в радиусе одного снимка сразу обе наземные линии.
const pose={x:-2924.3,z:6887.4,h:.536,y:.08,vx:0,vz:0,k:'sedan',c:0x8e2224,f:0}
let frames=0,traffic=0,paired=0,bytes=0
const riders=new Set()
async function connect(code=''){
  const socket=new WebSocket('ws://127.0.0.1:19007/play',{origin})
  clients.push(socket)
  await once(socket,'open')
  const welcome=once(socket,'message',{signal:AbortSignal.timeout(7000)})
  socket.on('message',data=>{
    const f=JSON.parse(String(data))
    if(f.type==='frame'){
      frames++
      bytes+=data.byteLength
      if(f.buses?.length>=2&&f.buses.every(row=>row.length===4))riders.add(socket)
      if(f.cars?.length)traffic++
      if(f.poses.length===2)paired++
    }
  })
  socket.send(JSON.stringify({type:'hello',version,name:'Участник',pose,weather:{minutes:910},code}))
  const response=JSON.parse(String((await welcome)[0]))
  assert.equal(response.type,'welcome',response.text)
  return response.code
}
let timer
try {
  assert.match(sha,/^[a-f0-9]{40}$/)
  let health
  for(let i=0;i<60&&server.exitCode===null;i++){
    await delay(80)
    health=await fetch(origin+'/healthz').catch(()=>undefined)
    if(health)break
  }
  assert.ok(health?.ok,'Не запустился сервер из архива')
  assert.deepEqual(await health.json(),{ok:true,version:sha})
  const index=await (await fetch(origin)).text()
  for(const [,path] of index.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)){
    const asset=await fetch(origin+'/'+path,{method:'HEAD'})
    assert.ok(asset.ok&&asset.headers.get('cache-control')?.includes('immutable'),path)
  }
  const road=await fetch(origin+'/map/roads.bin',{headers:{Range:'bytes=0-1'}})
  assert.equal(road.status,206)
  assert.deepEqual([...new Uint8Array(await road.arrayBuffer())],[31,139])
  for(let i=0;i<rooms;i++){
    const code=await connect()
    assert.equal(await connect(code),code)
  }
  const tick=JSON.stringify({type:'move',pose})
  timer=setInterval(()=>{for(const socket of clients)if(socket.readyState===1)socket.send(tick)},55)
  const start=performance.now()
  frames=traffic=paired=bytes=0
  riders.clear()
  await delay(4300)
  const seconds=(performance.now()-start)/1000
  const hz=frames/clients.length/seconds
  console.log('Общий транспорт у',riders.size,'игроков, средний поток', (bytes/clients.length/seconds/1024).toFixed(1),'КиБ/с на игрока')
  assert.equal(riders.size,clients.length,'Не до всех игроков дошли рейсы 196 и 329м')
  console.log(rooms,'комнат,',clients.length,'игрока,',hz.toFixed(1),'снимков/с на игрока, с трафиком',traffic)
  assert.ok(paired>clients.length*10&&traffic>=clients.length*5&&hz>9,'Сервер не успевает обмениваться состоянием')
  if(process.platform==='linux'){
    const [rss,cpu]=execFileSync('ps',['-o','rss=,%cpu=','-p',String(server.pid)],{encoding:'utf8'}).trim().split(/\s+/).map(Number)
    console.log('Процесс комнаты, RSS',Math.round(rss/1024),'МиБ, CPU за время проверки',cpu+'%')
    assert.ok(rss<340*1024,'Слишком близко к ограничению памяти хоста')
  }
}finally{
  clearInterval(timer)
  for(const client of clients)client.terminate()
  server.kill('SIGTERM')
  await exit
}
