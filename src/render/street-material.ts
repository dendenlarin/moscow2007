/** Для улицы uv хранит координаты относительно полос, для бордюра —
 * количество камней. Асфальт и краска используют одну мировую проекцию
 * даже на стыках с кругами перекрёстков и примыкающими проездами. */
export const streetSurface=`
  float wetRoad=1.;
  if(asphalt || marking || abs(vTile-1.)<.1) {
    vec2 p=vCity.xz;
    float nearDetail=1.-smoothstep(27.,62.,distance(vCity,cameraPosition));
    float stone=.087;
    if(nearDetail>0.){
      // Второй масштаб той же фактуры, повёрнутый относительно первого.
      vec2 uv=mat2(.214,.123,-.123,.214)*p;
      vec2 grainUV=(vec2(.004,3.004)+.992*fract(uv))*.25;
      stone=textureGrad(map,grainUV,dFdx(uv)*.25,dFdy(uv)*.25).g;
    }
    if(marking) {
      float chips=smoothstep(.02,.092,stone+.29*(texel.g-.088));
      float layer=.31+.55*chips;
      texel.rgb=vec3(mix(.785,layer,nearDetail));
    } else if(asphalt) {
      vec3 mixStone=mix(min(texel.rgb,vec3(.18)),vec3(stone),.57*nearDetail);
      vec3 bitumen=mix(mixStone,vec3(.075,.078,.084),.26)*vec3(.875,.905,.958);
      float wash=sin(p.x*.44+p.y*.27)*cos(p.y*.66);
      bitumen*=1.+.054*wash;
      if(road) {
        float mid=abs(fract(vMapUv.x+.013*wash)-.5);
        float lane=smoothstep(0.,.11,min(vMapUv.y,1.-vMapUv.y));
        float rut=(1.-smoothstep(.015,.149,abs(mid-.206)))*lane*nearDetail;
        bitumen*=1.-(.133+.048*wash)*rut;
        wetRoad+=rut*.48;
      }
      texel.rgb=bitumen*(1.-.35*rain);
    } else {
      float dust=clamp(2.6*(stone-.09),-.18,.12);
      texel.rgb*=1.+nearDetail*(dust-.06);
    }
  }
  if(abs(vTile-34.)<.1) {
    vec2 d=min(vMapUv,vec2(1.,2.)-vMapUv);
    float edge=min(d.x,d.y);
    float aa=fwidth(vMapUv.y);
    float bars=abs(fract(vMapUv.y*5.)-.5);
    float slit=step(.094,edge)*step(.046,abs(vMapUv.x-.5))*
      (1.-smoothstep(.19,.28+.29*aa,bars));
    float grill=mix(.048,.006,slit);
    float rim=mix(.017,.095,smoothstep(.02,.04,edge));
    texel.rgb=vec3(mix(mix(rim,grill,step(.079,edge)),.039,smoothstep(.04,.31,aa)));
  }
  if(kerb) {
    float along=vMapUv.y;
    float aa=max(.002,fwidth(along));
    float joint=1.-smoothstep(.006,.013+.55*aa,abs(fract(along+.5)-.5));
    float edge=1.-smoothstep(.02,.16,min(vMapUv.x,1.-vMapUv.x));
    float fade=1.-smoothstep(.04,.31,aa);
    float wear=randomAt(floor(vCity.xz*4.))-.5;
    texel.rgb=vec3(.91+fade*(.135*wear+.086*edge-.67*joint));
  }
`
