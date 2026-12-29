import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {Server} from 'node:http'
import {sep} from 'node:path'
import {defineConfig,type PreviewServer,type ViteDevServer} from 'vite'
import {attachRooms} from './server/rooms.ts'

function connect(server:ViteDevServer|PreviewServer){
  if(server.httpServer instanceof Server)attachRooms(server.httpServer)
}

// В public лежат и крупные общие слои, и тысячи маленьких кварталов.
// Исправление одного файла не должно сбрасывать браузерный кеш всей Москвы.
function versions(){
  const files:Record<string,string>={}
  for(const name of readdirSync('public',{recursive:true,encoding:'utf8'})){
    const path=name.split(sep).join('/')
    if(!/^(map|materials|audio)\/.+\.(bin|json|mp3|webp)$/.test(path))continue
    files[path]=createHash('sha256').update(readFileSync('public/'+name)).digest('hex').slice(0,12)
  }
  return files
}

export default defineConfig(({isSsrBuild,command})=>({
  define:{__MSK_FILES__:command==='build'&&!isSsrBuild?versions():{}},
  base:'./',
  server:{watch:{ignored:['**/.cache/**','**/dist-server/**','**/Moscow-09.html']}},
  plugins:[{name:'moscow-rooms',configureServer:connect,configurePreviewServer:connect}],
  build:isSsrBuild?{outDir:'dist-server',copyPublicDir:false}:{
    assetsInlineLimit:32000,
    // Включает Three.js. Браузер и автономная версия используют один вход.
    chunkSizeWarningLimit:1100,
    target:'es2022'
  }
}))
