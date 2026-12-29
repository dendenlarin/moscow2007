import {createServer} from 'node:http'
import {createReadStream,existsSync,readFileSync} from 'node:fs'
import {stat} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import {networkInterfaces} from 'node:os'
import {attachRooms} from './rooms.ts'

const root=resolve(process.env.MSK_DIST||'dist')
const port=Number(process.env.PORT??5180)
const host=process.env.MSK_HOST||(process.argv.includes('--lan')?'0.0.0.0':'127.0.0.1')
const localIPs = host==='0.0.0.0'?Object.entries(networkInterfaces())
  .flatMap(([name,cards])=>(cards??[]).filter(card=>card.family==='IPv4'&&!card.internal&&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(card.address)).map(card=>({name,ip:card.address})))
  .sort((a,b)=>Number(/^(en|eth|wl)/.test(b.name))-Number(/^(en|eth|wl)/.test(a.name)))
  .map(({ip})=>'http://'+ip+':'+port+'/'):[]
const contentTypes:Record<string,string>={
  '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json','.bin':'application/octet-stream','.txt':'text/plain; charset=utf-8',
  '.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg','.woff2':'font/woff2','.woff':'font/woff'
}
const file=resolve(root,'map/roads.bin')
if(!existsSync(file)||!existsSync(resolve(root,'index.html')))throw Error('Нужна сборка игры. Выполни npm run build')

const versionPath=resolve(root,'version.json')
const version=existsSync(versionPath)?JSON.parse(readFileSync(versionPath,'utf8')).version:'local'
const health=JSON.stringify({ok:true,version})

function limit(key:string,fallback:number){
  const n=Number(process.env[key]??fallback)
  if(!Number.isSafeInteger(n)||n<1)throw Error('Неверный предел '+key)
  return n
}

const web=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if(req.method!=='GET'&&req.method!=='HEAD'){
    res.writeHead(405,{'Allow':'GET, HEAD'}).end()
    return
  }
  try{
    const url=new URL(req.url??'/','http://localhost')
    const path=decodeURIComponent(url.pathname)
    if(path==='/healthz'){
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(health)
      return
    }
    const filename=resolve(root,path==='/'?'index.html':'.'+path)
    const type=contentTypes[extname(filename)]
    if(!filename.startsWith(root+sep)||!type||path.includes('\0')){res.writeHead(404).end();return}
    const info=await stat(filename)
    if(!info.isFile()){res.writeHead(404).end();return}
    const tag='"'+info.size+'-'+Math.round(info.mtimeMs)+'"'
    res.setHeader('ETag',tag)
    const cache=path.startsWith('/assets/')||(/^\/(map|materials|audio)\//.test(path)&&/^[a-f0-9]{12}$/.test(url.searchParams.get('v')??''))
    res.setHeader('Cache-Control',cache?'public,max-age=31536000,immutable':'no-cache')
    if(req.headers['if-none-match']===tag){res.writeHead(304).end();return}
    res.setHeader('Content-Type',type)
    let start=0,end=info.size-1
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'')
    if(range){
      start=Number(range[1]);end=range[2]?Math.min(end,Number(range[2])):end
      if(start> end){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return}
      res.statusCode=206
      res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+info.size)
    }
    res.setHeader('Accept-Ranges','bytes')
    res.setHeader('Content-Length',end-start+1)
    if(req.method==='HEAD'){res.end();return}
    const stream=createReadStream(filename,{start,end})
    stream.on('error',()=>res.destroy())
    res.on('close',()=>stream.destroy())
    stream.pipe(res)
  }catch{res.writeHead(404).end()}
})
const rooms=attachRooms(web,{
  file,origin:process.env.MSK_ORIGIN,invite:localIPs[0],
  maxRooms:limit('MSK_MAX_ROOMS',24),maxClients:limit('MSK_MAX_CLIENTS',112)
})
web.on('upgrade',(req,s)=>{if(req.url!=='/play')s.destroy()})
web.listen(port,host,()=>{
  console.log('Садовое • Москва ’09   http://127.0.0.1:'+port+'/')
  for(const url of localIPs)console.log('Локальная сеть   '+url)
})
function shutdown(){
  rooms.stop()
  web.close()
  web.closeIdleConnections()
}
process.once('SIGINT',shutdown)
process.once('SIGTERM',shutdown)
