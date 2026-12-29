import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const read=path=>readFileSync(join('dist',path))
const base64=path=>read(path).toString('base64')
const files=Object.create(null)
files['credits.txt']=base64('credits.txt')
for(const dir of ['audio','materials','map']){
  for(const name of readdirSync('dist/'+dir,{recursive:true}).sort()){
    if(!/\.(bin|json|mp3|webp|txt)$/.test(name))continue
    const path=dir+'/'+name.replaceAll('\\','/')
    files[path]=base64(path)
  }
}
let html=read('index.html').toString('utf8')
const script=/<script type="module"[^>]+src="\.\/([^"]+)"[^>]*><\/script>/
const link=/<link rel="stylesheet"[^>]+href="\.\/([^"]+)"[^>]*>/
const entry=html.match(script)?.[1],sheet=html.match(link)?.[1]
if(!entry||!sheet||!files['map/roads.bin'])throw Error('Сначала выполни npm run build')
const css=read(sheet).toString('utf8')
if(/url\((?!["']?data:)/i.test(css))throw Error('В таблице стилей есть внешние файлы')
const js=read(entry).toString('utf8').replace(/<\/script/gi,'<\\/script')
html=html.replace('./icon.svg','data:image/svg+xml;base64,'+base64('icon.svg'))
  .replace(script,'')
  .replace(link,()=>'<style>'+css+'</style>')
  .replace('</body>',()=>'<script>window.__cityFiles='+JSON.stringify(files)+'</script>\n<script type="module">'+js+'</script>\n</body>')
writeFileSync('Moscow-09.html',html)
console.log('Готов файл Moscow-09.html, '+(Buffer.byteLength(html)/1048576).toFixed(1)+' МиБ, встроено файлов '+Object.keys(files).length)
