import {chromium} from 'playwright'
import {existsSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

export const address=arg=>arg?.endsWith('.html')&&!arg.startsWith('http')?pathToFileURL(arg).href:arg??'http://127.0.0.1:5173/'

/** Без solo=1 игра сама входит в общую Москву. Там другое меню и чужие
 * машины, проверка перестаёт быть повторяемой. Приглашение не меняем. */
export function alone(url){
  const link=new URL(url)
  if(!link.hash.includes('room='))link.searchParams.set('solo','1')
  return link.href
}

export async function withBrowser(test,{multiplayer=false}={}) {
  const local=existsSync('/Applications/Google Chrome.app')?'chrome':undefined
  const channel=process.env.MSK_BROWSER||local
  const browser=await chromium.launch({
    channel,headless:true,
    args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--enable-unsafe-swiftshader']
  })
  mkdirSync('.cache',{recursive:true})
  const errors=[]
  async function open(url,options={},init){
    const viewport={width:1440,height:900}
    const page=await browser.newPage({viewport,deviceScaleFactor:1,...options})
    page.setDefaultTimeout(Number(process.env.MSK_TIMEOUT||15000))
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
    page.on('requestfailed',r=>{if(!r.failure()?.errorText?.includes('ABORTED'))errors.push(r.url().slice(0,100)+' '+r.failure()?.errorText)})
    if(init)await init(page)
    const stamp=performance.now()
    await page.goto(multiplayer?url:alone(url),{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.querySelector('#loading')?.hidden===true)
    const elapsed=performance.now()-stamp
    const gpu=await page.evaluate(()=>{
      const gl=document.querySelector('#game').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    })
    console.log('Готово за',Math.round(elapsed),'мс.',gpu)
    return page
  }
  try{
    await test(open,errors)
    if(errors.length)throw Error(errors.slice(0,5).join('\n'))
  }finally{await browser.close()}
}
