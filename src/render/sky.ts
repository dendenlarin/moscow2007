import * as T from 'three'
import type { Lighting } from './materials.ts'

/** Цвет на горизонте совпадает с туманом дальнего плана. */
export function skyDome(map:T.Texture,lights:Lighting,horizon:T.Color){
  map.wrapS=T.RepeatWrapping
  const mesh=new T.Mesh(new T.SphereGeometry(1,48,20),new T.ShaderMaterial({
    uniforms:{sky:{value:map},sunward:lights.sunward,horizon:{value:horizon},night:lights.night,rain:lights.rain,time:lights.time},
    side:T.BackSide,depthWrite:false,depthTest:true,
    vertexShader:`
      varying vec3 vRay;
      void main(){
        vRay=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }
    `,
    fragmentShader:`
      varying vec3 vRay;
      uniform sampler2D sky;
      uniform float night, rain, time;
      uniform vec3 horizon,sunward;
      void main(){
        vec3 dir=normalize(vRay);
        float y=max(dir.y,0.);
        vec2 uv=vec2(atan(dir.z,dir.x)*.15915494+.19+time*.00024, .501+asin(y)*.412);
        vec3 day=textureLod(sky,uv,0.).rgb;
        float seam=fract(uv.x+.5)-.5;
        if(abs(seam)<.08)day=mix(textureLod(sky,vec2(.52+seam,uv.y),0.).rgb,day,smoothstep(.01,.08,abs(seam)));
        float warmth=clamp(dot(dir,sunward),0.,1.);
        day*=mix(vec3(.99,1.,1.06),vec3(1.15,.85,.66),smoothstep(.0,.86,1.-sunward.y)*pow(warmth,2.));
        vec3 evening=vec3(.69,.26,.09)*pow(warmth,4.)+day*vec3(.48,.33,.32);
        day=mix(day,evening,night);
        float sun=pow(warmth,60.);
        day+=vec3(1.,.62,.28)*(.32*sun+1.6*pow(sun,60.));
        vec3 dark=vec3(.004,.01,.028)+day*.046;
        float s=fract(sin(dot(floor(dir.xz/(y+.35)*480.),vec2(55.146,33.735)))*3245.);
        dark+=smoothstep(.998,1.,s)*smoothstep(.12,.85,y)*.24;
        dark+=vec3(.31,.41,.58)*(smoothstep(.99993,.99999,warmth)+.12*pow(warmth,91.));
        vec3 color=mix(day,dark,smoothstep(.15,.96,night));
        float gray=dot(color,vec3(.28,.61,.11));
        color=mix(color,vec3(.54,.65,.73)*(.08+.45*gray),rain*.85);
        gl_FragColor=vec4(mix(horizon,color,smoothstep(-.02,.126,y)),1.);
        #include <colorspace_fragment>
      }
    `
  }))
  mesh.renderOrder=10
  mesh.frustumCulled=false
  return mesh
}
