import * as T from 'three'
import {Shade} from './occlusion.ts'
import {curtainWall} from './curtain.ts'
import {barkSurface} from './bark-material.ts'
import {academicPosters} from './academic-posters.ts'
import {streetSurface} from './street-material.ts'
import {housingSurface} from './panel-material.ts'
import { binary } from '../assets.ts'
import { randomSequence } from '../math.ts'

async function imageFile(name: string) {
  const blob = new Blob([await binary('materials/'+name+'.webp')],{ type:'image/webp' })
  return createImageBitmap(blob)
}

const side=512
function canvasTexture(canvas: HTMLCanvasElement, anisotropy=4) {
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=anisotropy
  return tex
}

function atlas(images: ImageBitmap[]) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side*4
  const g=canvas.getContext('2d',{alpha:false})!
  g.imageSmoothingQuality='high'
  const rnd=randomSequence(1024)
  for (let t=0;t<16;t++) {
    g.save()
    g.translate(t%4*side,Math.floor(t/4)*side)
    g.beginPath()
    g.rect(0,0,side,side)
    g.clip()
    const fill=(color:string,x=0,y=0,w=side,h=side)=>{
      g.fillStyle=color
      g.fillRect(x,y,w,h)
    }
    const grain=(count:number,strength:number,scale:number)=>{
      for(let i=0;i<count;i++){
        g.globalAlpha=strength*rnd()
        fill(rnd()<.6?'#000':'#fff',rnd()*512,rnd()*512,rnd()*scale+1,rnd()*scale+1)
      }
      g.globalAlpha=1
    }
    if(t<8) {
      const img=images[t<4?0:1], w=img.width/2,h=img.height/2
      g.drawImage(img,t%2*w+2,(t>>1)%2*h+2,w-4,h-4,0,0,side,side)
    } else if(t===8) {
      fill('#dfdddb')
      for(let i=0;i<16;i++){
        const s=i*32
        fill('rgba(10,15,20,.32)',s,0,2,side)
        fill('#f7f6f1',s+2,0,2,side)
        fill('rgba(30,40,50,'+rnd()*.085+')',s+3,0,29,side)
        for(let q=0;q<4;q++){
          const y=q*128+(i%2)*64
          fill('#b4b5b3',s+3,y,29,2)
          fill('#eeeeeb',s+3,y+2,29,1)
        }
      }
      grain(18000,.14,3)
    } else if(t===9) {
      fill('#534e48')
      for(let i=0;i<8;i++) for(let j=0;j<4;j++) {
        const c=g.createLinearGradient(0,j*128,0,j*128+128)
        c.addColorStop(0,'#95b0c1')
        c.addColorStop(.8,'#3e5a69')
        c.addColorStop(1,'#21313e')
        g.fillStyle=c
        g.fillRect(i*64+2,j*128+9,60,106)
        fill('rgba(15,28,38,'+rnd()*.43+')',i*64+2,j*128+9,60,106)
        fill('#b3b0a7',i*64,j*128,2,128)
        fill('#938e87',i*64,j*128+116,64,5)
      }
    } else if(t===10) {
      g.drawImage(images[2],0,0,side,side)
    } else if(t===11) {
      fill('#ebe9e6'); grain(30000,.2,3); grain(350,.06,18)
    } else if(t===12) {
      fill('#396876')
      for(let i=0;i<3200;i++){
        g.globalAlpha=rnd()*.23
        fill(rnd()<.55?'#152f41':'#9dbbc4',rnd()*512,rnd()*512,rnd()*30+1,rnd()*1.7+.3)
      }
    } else if(t===13) {
      fill('#54855b')
      for(let i=0;i<12;i+=2) fill('#618c65',0,i*512/12,512,512/12)
      g.strokeStyle='#e2e8d1'
      g.lineWidth=3
      g.strokeRect(12,9,488,494)
      g.strokeRect(12,256,488,0)
      g.strokeRect(132,9,248,81)
      g.strokeRect(132,422,248,81)
      g.beginPath()
      g.arc(256,256,54,0,Math.PI*2)
      g.stroke()
      grain(18000,.15,4)
    } else if(t===14) {
      const signs=['ГАСТРОНОМ','УНИВЕРМАГ','ФОТО • 24','САЛОН СВЯЗИ','КИНОТЕАТР','АВТОЗАПЧАСТИ','ВИДЕОПРОКАТ','КНИГИ']
      for(let i=0;i<8;i++) {
        fill(['#952e26','#19496f','#e69424','#144582','#9b2b26','#305544','#1a2e3b','#91392d'][i],0,i*64,512,64)
        g.textAlign='center'
        g.font='900 44px Arial, sans-serif'
        g.fillStyle=i%2?'#f6df92':'#fcf2d5'
        g.fillText(signs[i],256,i*64+48,488)
        fill('#fcf2d5',5,i*64+3,502,2)
      }
    } else {
      // Верхние 320 пикселей — восемь полос, нижние 192 — реклама у метро.
      g.save()
      g.scale(1,.625)
      const designs=[
        ['#0d3881','#ffa330','103,2 FM','КОНТУР • РАДИО'],
        ['#aa2928','#ffce60','МОСКВА','С ДНЁМ ГОРОДА!'],
        ['#235543','#fcd14e','10×15','ФОТО ЗА ЧАС'],
        ['#453076','#fd625b','3G','ИНТЕРНЕТ В КАРМАНЕ'],
        ['#162b40','#ffe66e','8–10 АВГ','МОТОШОУ • ВВЦ'],
        ['#9f2325','#ffe6a4','24 ЧАСА','ДОСТАВКА ПИЦЦЫ'],
        ['#175498','#fffce9','МКАД','↑    ВНУТРЕННЯЯ    ↑'],
        ['#175498','#fffce9','МКАД','↑     ВНЕШНЯЯ     ↑']
      ]
      for(let i=0;i<designs.length;i++){
        const [bg,ink,lead,title]=designs[i]
        const y=i*64
        fill(bg,0,y,512,64)
        fill(ink,0,y,148,64)
        fill('#f7f5eb',5,y+4,502,2)
        fill('#f7f5eb',5,y+58,502,2)
        g.textAlign='center'
        g.fillStyle=bg
        g.font='900 33px Arial'
        g.fillText(lead,74,y+44,126)
        g.fillStyle='#fffcf3'
        g.font='900 italic 36px Arial'
        g.fillText(title,329,y+45,328)
      }
      g.restore()
      academicPosters(g)
    }
    g.restore()
  }
  return canvasTexture(canvas)
}

export interface Lighting {
  sunward: { value: T.Vector3 }
  screen: { value: T.Vector4 }
  depth: { value: number }
  carY: { value: number }
  night: { value: number }
  rain: { value: number }
  time: { value: number }
  car: { value: T.Vector4 }
  lamps: { value: number }
  lampColor: { value: T.Color }
  riverMap:{value:T.Texture|null}
  riverProjection:{value:T.Matrix4}
  riverY:{value:number}
}

const cutout = `
  if (vViewPosition.z < depth - 1.45) {
    vec2 d = (gl_FragCoord.xy - screen.xy) / screen.zw;
    float f = dot(d,d);
    if (f < 1.) {
      float dither = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
      if (f < .46 + .54 * dither) discard;
    }
  }`

export function guardView(m: T.MeshLambertMaterial, lights: Lighting) {
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms, lights)
    shader.fragmentShader='uniform vec4 screen; uniform float depth;\n'+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+cutout)
  }
  m.customProgramCacheKey=()=> 'guard-v1'
}

/** Художественная подсветка общего буфера памятника. Распределение
 * света считаем в локальных координатах, без теневых карт от прожекторов. */
/** Туман плавно скрывает дальнюю геометрию в последней четверти
 * перспективы, а у автомобиля оставляет исходную плотность. */
export function distanceFog(source:string){
  return source.replace('#include <fog_vertex>',`
    #include <fog_vertex>
    #ifdef USE_FOG
      float limit=max(0.,vFogDepth);
      vFogDepth*=.205+.795/(1.+limit/147.);
    #endif
  `)
}

export function floodlighting(mesh:T.Mesh,lights:Lighting,range?:number){
  const m=mesh.material as T.MeshLambertMaterial
  const height=Math.max(2,mesh.geometry.boundingBox?.max.y??20)
  const optics=mesh.geometry.hasAttribute('optics')
  m.onBeforeCompile=shader=>{
    const varyings='varying vec3 vLocal; varying float vWash; varying vec2 vJoint;\n'
    Object.assign(shader.uniforms,lights,{siteHeight:{value:height},siteFog:{value:range?Math.min(1,570/range):1}})
    const input=optics?'attribute float optics; varying float vOptics;\n':''
    shader.vertexShader=input+varyings+'uniform float siteHeight,siteFog;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ${optics?'vOptics=optics;':''}
      vLocal=position;
      vJoint=vec2(dot(position.xz,vec2(normal.z,-normal.x)),position.y);
      vec3 key=normalize(vec3(.64,-.51,1.));
      vec3 fill=normalize(vec3(-.72,-.34,-.67));
      float shape=max(0.,dot(normal,key))+.6*max(0.,dot(normal,fill));
      float t=clamp(position.y/siteHeight,0.,1.);
      vWash=(.07+shape)*smoothstep(.01,.265,t)*(1.12-.46*t);
      if(siteHeight<20.)vWash+=.41*smoothstep(.43,.64,t);
    `).replace('#include <fog_vertex>',`
      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth*=siteHeight>450.?mix(.9,.19,smoothstep(8.,140.,position.y)):siteFog;
      #endif
    `)
    shader.fragmentShader=(optics?'varying float vOptics;\n':'')+varyings+'uniform vec4 screen; uniform float depth,night,rain,siteHeight; uniform vec3 sunward;\n'+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+cutout)
      .replace('#include <opaque_fragment>',`
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        float fade=1.-smoothstep(19.,110.,vViewPosition.z);
        vec3 p=fract(floor(vLocal*13.)*.1031);
        p+=dot(p,p.yzx+33.33);
        float grain=fract((p.x+p.y)*p.z);
        float lamina=.5+.5*sin(dot(vLocal,vec3(19.45,.94,-14.5))+3.*sin(vLocal.z*6.+vLocal.y*.6));
        vec3 metal=vec3(.11,.12,.135)*edge*edge*(.47+rain*.34)*fade;
        float gain=siteHeight<20.?1.82:.86;
        outgoingLight+=night*gain*vWash*(diffuseColor.rgb+vec3(.053,.038,.023))*vec3(1.,.72,.42);
        outgoingLight+=metal*min(1.,vWash+.41);
        outgoingLight*=.995+fade*(.135*(grain-.5)+.058*(lamina-.5));

        // Ряды кладки уходят раньше, чем становятся меньше пикселя.
        vec2 units=vJoint*vec2(2.94,8.33);
        vec2 aa=fwidth(units);
        vec3 pigment=diffuseColor.rgb;
        float brick=step(.16,pigment.r)*step(2.46*pigment.g,pigment.r)*step(.018,pigment.g)*step(pigment.g,.15);
        float close=1.-smoothstep(.48,1.58,aa.y);
        if(brick*close>.01){
          units.x+=.5*mod(floor(units.y),2.);
          vec2 inner=abs(fract(units)-.5);
          vec2 seam=smoothstep(vec2(.48,.44)-aa*.43,vec2(.48,.44)+max(aa*.43,vec2(.005)),inner);
          vec3 hash=fract(floor(units.xyy)*vec3(.1231,.1123,.0968));
          hash+=dot(hash,hash.yzx+21.33);
          float panel=fract((hash.x+hash.y)*hash.z);
          outgoingLight*=1.+close*((panel-.5)*.24-.29*max(seam.x,seam.y));
          outgoingLight+=close*.028*max(seam.x,seam.y)*vec3(.98,.73,.6);
        }
        // Тёплый блик на позолоте и холодное отражение на медной кровле.
        vec3 sun=normalize((viewMatrix*vec4(sunward,0.)).xyz);
        vec3 v=normalize(vViewPosition);
        float gloss=pow(max(0.,dot(normal,normalize(sun+v))),34.);
        float yellow=step(.62,pigment.r)*step(.36,pigment.g)*(1.-step(.16,pigment.b));
        float copper=step(.066,pigment.g)*(1.-step(.37,pigment.g))*step(pigment.r*2.7,pigment.g)*step(pigment.b*.81,pigment.g);
        outgoingLight+=(1.-night)*(.97-.53*rain)*gloss*(yellow*vec3(2.,1.43,.57)+copper*vec3(.4,.55,.47));
        float ruby=step(.54,pigment.r)*step(pigment.g,.026)*step(pigment.b,.06);
        outgoingLight+=night*ruby*vec3(.86,.011,.036);
        outgoingLight*=mix(.76,1.,smoothstep(-.4,4.2,vLocal.y));
        ${optics?`
        if(vOptics>1.5){
          vec3 ray=inverseTransformDirection(reflect(-v,normal),viewMatrix);
          float sky=smoothstep(-.12,.47,ray.y);
          float strip=fract(vJoint.x*.52+.06);
          float flank=1.-.39*abs(strip-.5);
          float light=smoothstep(.15,.55,fract(sin(floor(vJoint.x*.161)*47.74+1.)*128.64));
          vec3 blue=mix(vec3(.086,.08,.063),vec3(.27,.44,.62),sky);
          outgoingLight=outgoingLight*.63+flank*(blue*(1.-night)*.71+
            vec3(1.,.51,.191)*night*(.098+.72*light)*(.74+sky*.58));
        }else if(vOptics>.5){
          outgoingLight+=night*(diffuseColor.rgb+vec3(.03,.018,.006))*1.81;
        }
        `:''}
        #include <opaque_fragment>
      `)
  }
  m.customProgramCacheKey=()=>optics?'city-glass-v1':'city-monument-v3'
}

export class Materials {
  readonly shade=new Shade()
  sky: T.Texture
  ground: T.MeshLambertMaterial
  skyline: T.MeshLambertMaterial
  canopy: T.MeshLambertMaterial
  lights: Lighting = {
    sunward:{value:new T.Vector3(-.72,.27,.68)},
    screen:{value:new T.Vector4(0,0,1,1)}, depth:{value:0},carY:{value:0},night:{value:0},rain:{value:0},time:{value:0},
    riverMap:{value:null},riverProjection:{value:new T.Matrix4()},riverY:{value:999},
    car:{value:new T.Vector4()},lamps:{value:0},lampColor:{value:new T.Color(0xffeac5)}
  }
  static async load(){
    const [ground,facades,shops,leaves,sky,trees,panes,displays,fronts]=await Promise.all(
      ['atlas','facade','shops','leaf','sky','trees','panes','displays','fronts'].map(imageFile))
    const sheet=atlas([ground,facades,shops])
    ground.close();facades.close();shops.close()
    const c=document.createElement('canvas')
    c.width=2048;c.height=1024
    const foliage=c.getContext('2d')!
    foliage.drawImage(leaves,0,0,1024,1024)
    foliage.drawImage(trees,1024,0,1024,1024)
    leaves.close();trees.close()
    const skyCanvas=document.createElement('canvas')
    skyCanvas.width=sky.width;skyCanvas.height=sky.height
    skyCanvas.getContext('2d')!.drawImage(sky,0,0)
    sky.close()
    const details=document.createElement('canvas')
    details.width=1024;details.height=2048
    const windows=details.getContext('2d',{alpha:false})!
    windows.drawImage(panes,0,1024,1024,1024)
    // Четыре ряда витрин и два ряда входов помещаются в прежнюю половину атласа.
    windows.drawImage(displays,0,0,1024,683)
    windows.drawImage(fronts,0,683,1024,341)
    panes.close();displays.close();fronts.close()
    return new Materials(sheet,canvasTexture(c,2),canvasTexture(skyCanvas,1),canvasTexture(details))
  }
  constructor(sheet:T.Texture,leaves:T.Texture,sky:T.Texture,details:T.Texture) {
    this.sky=sky
    this.canopy=new T.MeshLambertMaterial({vertexColors:true,map:leaves,alphaTest:.47,side:T.DoubleSide})
    this.canopy.shadowSide=T.DoubleSide
    this.canopy.alphaToCoverage=true
    guardView(this.canopy,this.lights)
    const guard=this.canopy.onBeforeCompile
    this.canopy.onBeforeCompile=(shader,renderer)=>{
      guard.call(this.canopy,shader,renderer)
      shader.vertexShader='uniform float time;\n'+distanceFog(shader.vertexShader).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float breeze=sin(time*1.35+position.x*.38+position.z*.28);
        transformed.x+=.052*breeze*(1.-step(.5,uv.x));
        transformed.z+=.028*breeze*(1.-step(.5,uv.x));
      `)
      shader.fragmentShader='uniform float carY;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          if(vViewPosition.z<min(5.,depth-1.6))discard;
          #include <map_fragment>
        `)
        .replace('#include <normal_fragment_begin>',`
          #include <normal_fragment_begin>
          if(!gl_FrontFacing)normal=-normal;
        `)
    }
    this.canopy.customProgramCacheKey=()=> 'canopy-v4'
    const m=this.ground=new T.MeshLambertMaterial({vertexColors:true,map:sheet})
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,this.lights)
      shader.uniforms.details={value:details}
      shader.uniforms.shadeMap={value:this.shade.texture}
      shader.uniforms.shadeFrame={value:this.shade.frame}
      shader.uniforms.citySky={value:sky}
      const vars='varying float vTile; varying vec3 vCity;\n'
      shader.vertexShader=vars+'attribute float tile;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vTile=tile; vCity=position;')
      shader.vertexShader=distanceFog(shader.vertexShader)
      shader.fragmentShader=vars+`
        uniform sampler2D details,citySky,riverMap,shadeMap;
        uniform vec3 shadeFrame;
        uniform mat4 riverProjection;
        uniform float riverY;
        uniform vec4 screen, car;
        uniform float depth, carY, night, rain, time, lamps;
        uniform vec3 lampColor, sunward;
        float randomAt(vec2 n) {
          vec3 a=fract(n.xyx*.1031);
          a+=dot(a,a.yzx+33.33);
          return fract((a.x+a.y)*a.z);
        }
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        if (vCity.y > carY + 1.65) { ${cutout} }
        bool road=abs(vTile-31.)<.1;
        bool marking=abs(vTile-32.)<.1;
        bool kerb=abs(vTile-33.)<.1;
        bool poster=abs(vTile-36.)<.1;
        bool asphalt=vTile<.5||road;
        vec2 uv0=(road||marking)?vCity.xz*vec2(1./14.,-1./14.):vMapUv;
        if(abs(vTile-16.)<.1)uv0.y=.375+.625*uv0.y;
        float atlasTile=(road||marking)?0.:abs(vTile-19.)<.1 ? 11. : min(vTile,15.);
        vec2 atlasPos = vec2(mod(atlasTile+.01,4.)-.01,3.-floor((atlasTile+.01)*.25));
        vec2 texCoord = (atlasPos + mix(vec2(.003),vec2(.997),fract(uv0)))*.25;
        vec4 texel = abs(vTile-15.)<.1 || abs(vTile-17.5)<.6 || (vTile>19.5&&!road&&!marking&&!poster) ? vec4(1.) : textureGrad(map,texCoord,dFdx(uv0)*.25,dFdy(uv0)*.25);
        if(abs(vTile-12.)<.1){
          vec3 incoming=vCity-cameraPosition;
          float d=length(incoming);
          vec3 eye=incoming/max(.01,d);
          vec2 pos=vCity.xz;
          vec2 uv=pos*vec2(.052,.085)+time*vec2(.012,-.018);
          float detail=textureLod(map,(.06+.88*fract(uv))*.25,clamp(log2(max(1.,d*.049)),0.,3.7)).g-.134;
          float wind=(.018+.016*rain)*(exp(-d*.005)+.29);
          float wave=sin(pos.x*1.85+cos(pos.y*2.85-time)*1.1+time*.35)*sin(pos.y*4.2-time*.6+pos.x*.42);
          detail+=.045*wave;
          vec2 drift=vec2(sin(dot(pos,vec2(.98,1.3))+time),cos(dot(pos,vec2(-.8,1.85))-time*1.12));
          vec3 n=normalize(vec3(wind*drift.x+detail*.32,1.,wind*drift.y-detail*.61));
          vec3 bounce=reflect(eye,n);
          vec2 skyUv=vec2(atan(bounce.z,bounce.x)*.15915494+.19+time*.00024, .501+asin(clamp(bounce.y,0.,1.))*.412);
          vec3 reflected=textureLod(citySky,skyUv,2.).rgb;
          float gleam=pow(max(0.,dot(bounce,sunward)),88.);
          float fresnel=.14+.48*pow(1.-clamp(-dot(eye,n),0.,1.),4.);
          texel=vec4(vec3(.026,.087,.104)*(1.+detail*1.6),1.);
          vec3 skyColour=reflected*vec3(.62,.85,.98)*fresnel*(1.-night*.96);
          if(abs(vCity.y-riverY)<.18){
            vec4 projected=riverProjection*vec4(vCity,1.);
            vec2 at=projected.xy/max(.01,projected.w)*.5+.5;
            at+=vec2(n.x*.113+wave*.003,n.z*.31+wave*.01)*(1.+rain*.78);
            if(projected.w>.1&&all(greaterThan(at,vec2(.0)))&&all(lessThan(at,vec2(1.)))){
              vec4 mirror=textureLod(riverMap,at,0.);
              float mask=smoothstep(.02,.85,mirror.a);
              vec3 light=mirror.rgb*vec3(.69,.85,.98)*(.37+fresnel);
              skyColour=mix(skyColour,light,mask*.8);
              texel.rgb*=1.-.52*mask;
            }
          }
          totalEmissiveRadiance+=(skyColour+vec3(1.,.69,.32)*gleam*.9*(1.-night*.93))*(1.-rain*.61);
        }
        if(abs(vTile-19.)<.1) {
          vec2 pos = fract(uv0);
          float seam = min(pos.y,min(pos.x,1.-pos.x));
          texel.rgb *= .69+.31*smoothstep(.0,.032,seam)+.12*randomAt(floor(uv0));
        }
        bool pane = abs(vTile-17.)<.1 || abs(vTile-21.5)<.59;
        bool displayPane = abs(vTile-20.)<.1;
        if(pane || displayPane) {
          vec2 index=floor(uv0);
          float val=randomAt(index);
          vec2 frame=displayPane?index+vec2(0.,6.):vec2(floor(val*4.),vTile>21.5?3.:(vTile>20.5?1.:2.*step(.44,randomAt(-index))));
          vec2 size=vec2(.25,displayPane?1./12.:.125);
          vec2 coords=(frame+mix(vec2(.018),vec2(.982),fract(uv0)))*size;
          texel=textureGrad(details,coords,dFdx(uv0)*size,dFdy(uv0)*size);
          if(displayPane)totalEmissiveRadiance+=texel.rgb*(.18+night*.78);
        }
        ${housingSurface}
        ${barkSurface}
        ${streetSurface}
        diffuseColor *= texel;
        if(vTile<2.5||road||marking||kerb||abs(vTile-34.)<.1){
          vec2 uvShade=(vCity.xz-shadeFrame.xy)*shadeFrame.z;
          vec2 off=abs(uvShade-.5);
          float amt=texture(shadeMap,uvShade).r*(1.-smoothstep(.325,.417,max(off.x,off.y)));
          diffuseColor.rgb*=1.-vec3(.99,.93,.87)*amt;
          if(abs(vTile-2.)<.1){
            float pasture=sin(vCity.x*.18+sin(vCity.z*.38))*sin(vCity.z*.12+vCity.x*.13);
            diffuseColor.rgb*=vec3(.89,1.08,.91)+vec3(.135,.065,.07)*pasture;
          }
        }
        if(night>.001 && vTile>3.5 && vTile<10.5 && abs(vTile-8.)>.1) {
          vec2 coords=uv0*(vTile>8.5 ? vec2(8.,4.) : vec2(4.));
          float rnd=randomAt(floor(coords)+floor(vCity.y*.05)*17.);
          float isWindow=(1.-smoothstep(.06,.22,texel.r))*step(.15,fract(coords.x))*step(fract(coords.x),.85)
            *step(.12,fract(coords.y))*step(fract(coords.y),.8);
          totalEmissiveRadiance+=night*vec3(1.,.57,.22)*(.36+.24*rnd)*step(.56,rnd)*isWindow;
          if(vTile>9.5) totalEmissiveRadiance+=night*texel.rgb*.58;
        }
        if(abs(vTile-14.)<.1||abs(vTile-16.)<.1||poster)totalEmissiveRadiance+=night*texel.rgb*.68;
        if(abs(vTile-18.)<.1)totalEmissiveRadiance+=diffuseColor.rgb*(.63+night*1.1);
        if(lamps>.001 && abs(vCity.y-carY)<2.05) {
          vec2 d=vCity.xz-car.xy;
          float y=dot(d,car.zw);
          float x=abs(dot(d,vec2(-car.w,car.z)));
          float cone=1.-smoothstep(.0,1.,abs(x-.85)/(.68+max(y,0.)*.29));
          totalEmissiveRadiance+=lamps*lampColor*(texel.rgb+0.15)*cone*smoothstep(1.6,2.4,y)*(1.-smoothstep(3.,25.,y));
        }
      `).replace('#include <color_fragment>',`
        #include <color_fragment>
        if(unpainted>0.)diffuseColor.rgb=mix(diffuseColor.rgb,texel.rgb,unpainted);
      `).replace('#include <opaque_fragment>',`
        ${curtainWall}
        if(sheen>0.) {
          float facing=abs(dot(normal,normalize(vViewPosition)));
          float sky=smoothstep(-.14,.36,normalize(vCity-cameraPosition).y);
          vec3 reflection=mix(vec3(.013,.018,.021),vec3(.105,.164,.235),sky);
          outgoingLight+=(reflection*(.44+pow(1.-facing,3.))+texel.rgb*.37)*sheen*(1.-night*.94);
        }
        if(pane) {
          // Переплёты и отражение неба считаются только на отдельных стёклах.
          vec2 q=fract(uv0);
          vec2 margin=min(q,1.-q);
          float frame=min(min(margin.x,margin.y*1.5),abs(q.x-.5));
          float rnd=randomAt(floor(uv0));
          float facing=abs(dot(normal,normalize(vViewPosition)));
          float glare=pow(1.-facing,3.);
          vec3 ray=normalize(vCity-cameraPosition);
          float sky=smoothstep(.0,.49, ray.y+.19*q.y-.14*(rnd-.5));
          vec3 reflection=mix(vec3(.012,.017,.024),vec3(.2,.36,.53),sky);
          vec3 glass=texel.rgb;
          vec3 color=reflection*(.085+.121*rnd+glare*.4)*(1.-.84*night);
          float light=night*step(.57,rnd)*(.22+.39*rnd)*smoothstep(.006,.036,frame);
          color+=vec3(1.,.61,.27)*light*min(1.0,glass.g*12.+.2)*(.51+.63*q.y);
          color+=glass*(.83-.65*night);
          outgoingLight=color+outgoingLight*.84;
        }
        // Плёнка воды отражает небо, поэтому в темноте отблеск гаснет вместе с ним.
        if(asphalt && rain>.0) outgoingLight+=vec3(.11,.14,.18)*rain*wetRoad*pow(1.-abs(normal.z),2.)*(1.-.88*night);
        #include <opaque_fragment>
      `)
    }
    m.customProgramCacheKey=()=> 'city-atlas-v13'
    // Высотный силуэт различим за ближней дымкой. У земли оставляем
    // туман квартала, чтобы вдали основание не висело над дорогой.
    const skyline=this.skyline=m.clone()
    skyline.customProgramCacheKey=()=> 'panorama-v3'
    skyline.onBeforeCompile=(shader,renderer)=>{
      m.onBeforeCompile(shader,renderer)
      shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',`
        #include <fog_vertex>
        #ifdef USE_FOG
          float high=smoothstep(8.,95.,position.y-cameraPosition.y);
          vFogDepth *= mix(.86,.206,high);
        #endif
      `)
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float beams=.35+.65*abs(cos(vCity.x*.19+vCity.z*.14));
        if(vTile<27.5)outgoingLight+=night*(diffuseColor.rgb+vec3(.034,.026,.014))*
          vec3(1.,.77,.44)*(.12+beams*.58+smoothstep(80.,160.,vCity.y)*.65);
        #include <opaque_fragment>
      `)
    }
  }
}
