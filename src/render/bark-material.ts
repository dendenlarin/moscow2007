/** Ближние стволы. Мелкие волокна берём из ячейки GRAIN общего атласа. */
export const barkSurface=`
  if(abs(vTile-35.)<.1) {
    bool birch=uv0.x<0.;
    vec2 p=vec2(abs(uv0.x),uv0.y);
    vec2 dx=dFdx(p),dy=dFdy(p);
    float width=abs(dx.x)+abs(dy.x);
    float fade=(1.-smoothstep(16.,44.,vViewPosition.z))*(1.-smoothstep(.035,.09,width));
    texel.rgb=vec3(.79);
    if(fade>0.) {
      // Длинные извилистые трещины с более светлой кромкой.
      vec2 bend=sin(p.x*vec2(8.7,31.3)+p.y*vec2(2.6,-9.4));
      vec2 bark=p+vec2(.013*bend.x+.004*bend.y,.016*bend.y);
      vec2 scale=birch?vec2(.12,.83):vec2(.76,.11);
      vec2 sampleUV=(vec2(3.008,1.008)+.984*fract(bark*scale))*.25;
      float grain=textureGrad(map,sampleUV,dx*scale*.246,dy*scale*.246).g-.79;
      vec2 q=bark*vec2(16.7,1.94);
      q.y+=p.x*.73;
      vec2 cell=floor(q),w=smoothstep(vec2(0.),vec2(1.),fract(q));
      float plate=mix(mix(randomAt(cell),randomAt(cell+vec2(1.,0.)),w.x),
                      mix(randomAt(cell+vec2(0.,1.)),randomAt(cell+1.),w.x),w.y);
      float fine=1.-smoothstep(.006,.038,width);
      float ridge=plate-.46+.22*grain;
      float split=1.-smoothstep(.012,.078,abs(ridge));
      float lip=1.-smoothstep(.0,.075,abs(ridge-.115));
      float value=.84+.39*(plate-.5)+fine*(.87*grain-.49*split+.18*lip);
      float base=1.-smoothstep(.02,.72,p.y+.54*(plate-.5));
      if(birch) {
        // Поперечные чечевички на бересте, грубая тёмная кора у корней.
        vec2 mark=bark*vec2(4.3,7.6);
        mark.x+=.37*floor(mark.y);
        float k=randomAt(floor(mark));
        vec2 d=fract(mark)-vec2(.5,.19+.62*k);
        float scar=abs(d.y+.09*d.x+.15*grain)+.29*abs(d.x);
        float ink=(1.-smoothstep(.023,.096,scar))*smoothstep(.18,.69,k);
        float paper=.91+.16*(plate-.5)+fine*(1.12*grain-.72*ink);
        value=mix(paper,value*.46,max(base,1.-smoothstep(.09,.24,plate)));
      }
      vec3 foot=mix(vec3(1.),vec3(.57,.67,.55),base);
      texel.rgb=mix(texel.rgb,foot*max(.075,value),fade);
    }
  }
`
