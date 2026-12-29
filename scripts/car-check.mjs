// Сравнение штатной и повреждённой геометрии в Chrome без загрузки Москвы.
import {build} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const entry='check-cars'
const result=await build({configFile:false,logLevel:'error',plugins:[{
  name:entry,resolveId(id){if(id===entry)return '\0'+id},
  load(id){if(id==='\0'+entry)return `
    export * as T from 'three'
    export {makeCar,CAR_SIZE} from '/src/models/cars.ts'
    export {CarEffects} from '/src/render/car-effects.ts'
  `}
}],build:{lib:{entry,name:'models',formats:['iife']},write:false}})
const code=[result].flat().flatMap(b=>b.output).find(x=>x.isEntry)?.code
assert.ok(code)
mkdirSync('.cache',{recursive:true})
const chrome=await chromium.launch({channel:process.env.MSK_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await chrome.newPage({viewport:{width:1080,height:768}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',err=>errors.push(err.message))
  await page.setContent('<style>body{margin:0}canvas{display:block}</style>')
  await page.addScriptTag({content:code})
  const audit=await page.evaluate(()=>{
    const {T,makeCar,CAR_SIZE,CarEffects}=window.models
    const canvas=document.body.appendChild(document.createElement('canvas'))
    const w=360,h=192,names=Object.keys(CAR_SIZE)
    const rows=Math.ceil((names.length+1)/3)
    canvas.width=w*3;canvas.height=rows*h
    const ctx=canvas.getContext('2d')
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(w,h)
    const scene=new T.Scene(),eye=new T.PerspectiveCamera(29,w/h,.05,110)
    scene.background=new T.Color(0xc5cbd0)
    const sun=new T.DirectionalLight(0xffecc9,2.4)
    sun.position.set(-5,8,-2)
    scene.add(sun,new T.HemisphereLight(0xdff1ff,0xd4c0a3,1.9))
    const ground=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshStandardMaterial({color:0x626368}))
    ground.rotation.x=-Math.PI*.5;scene.add(ground)
    const gl=renderer.getContext()
    const draw=()=>{
      renderer.render(scene,eye)
      const pixels=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      return pixels
    }
    const change=(x,y)=>x.reduce((s,v,i)=>s+(Math.abs(y[i]-v)>20?1:0),0)
    const capture=(j,key)=>{
      const x=w*(j%3),y=h*Math.floor(j/3)
      ctx.drawImage(renderer.domElement,x,y)
      ctx.fillStyle='#fff';ctx.font='13px sans-serif';ctx.fillText(key,x+9,y+h-9)
    }
    const rowsOut=[]
    for(const [j,key] of ['sedan',...names].entries()){
      const color=key==='sedan'?0xc53422:[0xe6d4b0,0x307b6f,0x355579,0x9a2533,0xf2ab35][j%5]
      const len=CAR_SIZE[key].length,scale=Math.max(.82,len/4.7)
      eye.position.set(-4.3*scale,2.32*scale,-4.73*scale)
      eye.lookAt(0,.66*scale,0)
      const group=makeCar(key,color,true,key==='bike'?2:1),fx=new CarEffects()
      scene.add(group)
      fx.attach(group)
      fx.update(key,0,0,.1,.18,false)
      const stock=draw()
      fx.update(key,0,0,.1,.18,false,0,0,0x00cf00df)
      const bent=draw()
      const shifted=change(stock,bent)
      if(!j)fx.update(key,0,0,.1,.18,false,0,0,0)
      draw();capture(j,!j?'sedan · stock':key)
      fx.update(key,0,0,.1,.18,false,0,0,0)
      const after=change(stock,draw())
      fx.dispose()
      scene.remove(group)
      const m=makeCar(key,color,false,1).children[0]
      const batch=new T.InstancedMesh(m.geometry,m.material,1)
      batch.setMatrixAt(0,new T.Matrix4())
      const instance=(r,g,b)=>{
        batch.setColorAt(0,new T.Color().setRGB(r,g,b));batch.instanceColor.needsUpdate=true
        return draw()
      }
      const blank=draw()
      scene.add(batch)
      const light=instance(1,0,0),calls=renderer.info.render.calls
      const damaged=change(light,instance(1,223,207))
      const half=change(blank,instance(.5,0,0))
      const solid=change(blank,light)
      scene.remove(batch)
      batch.dispose()
      rowsOut.push({key,shifted,after,damaged,solid,half,calls,error:gl.getError()})
    }
    renderer.dispose()
    return rowsOut
  })
  console.table(audit)
  await page.locator('canvas').screenshot({path:'.cache/screen-cars.jpg',quality:92,timeout:60000})
  assert.deepEqual(errors,[])
  for(const a of audit){
    assert.equal(a.error,0)
    assert.equal(a.calls,2) // асфальт и весь пакет машин
    assert.ok(a.half>0&&a.half<a.solid,a.key)
    assert.ok(a.after<a.solid*.005,a.key)
    if(a.key!=='bike')assert.ok(a.shifted>10&&a.damaged>10,a.key)
  }
}finally{await chrome.close()}
