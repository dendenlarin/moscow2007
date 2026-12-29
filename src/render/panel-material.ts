/** Рисунок жилой стены в единицах пролёта и этажа. Одна плоскость
 * на ряд окон, с рамой, откосом, отливом и изменяющимся рисунком стекла.
 * Номера материалов заданы в batch.ts, фактуру стекла берём оттуда же,
 * откуда и для витрин и отдельно проработанных фасадов. */
export const housingSurface=`
  float unpainted=0.;
  float sheen=0.;
  if(abs(vTile-30.)<.1) {
    // В единицах одной планки ограждения и одной секции балкона.
    float y=fract(uv0.y);
    float post=abs(fract(uv0.x+.5)-.5);
    float aa=clamp(fwidth(uv0.x),.02,.7);
    float edge=1.-smoothstep(.043,.065+aa*.39,post);
    float rail=step(.944,y)+step(.156,y)*step(y,.201);
    bool open=uv0.y>1.;
    if(open&&y>.112&&rail<.5&&edge<.36)discard;
    float profile=open?.78:1.-.29*edge;
    texel.rgb=vec3(y<.112?1.:rail>.5?.41:profile);
  }
  if (vTile>22.5 && vTile<27.5) {
    vec2 cell=floor(uv0);
    vec2 q=fract(uv0);
    float h=randomAt(cell);
    vec2 aa=clamp(fwidth(uv0),vec2(.001),vec2(.22));
    bool plain=vTile>24.5&&vTile<26.5;
    bool loggia=vTile>26.5;
    bool brick=abs(vTile-24.)<.1||abs(vTile-26.)<.1;
    vec2 seam=min(q,1.-q);
    float closeup=1.-smoothstep(.013,.085,max(aa.x,aa.y));
    float value=.946+.056*h;
    if(closeup>.0){
      // Зерно штукатурки и разводы под швами. Из того же атласа, что и цоколь.
      vec2 grainScale=vec2(.79,.43);
      vec2 grainUV=(vec2(3.,1.)+.01+.98*fract(uv0*grainScale))*.25;
      float dust=textureGrad(map,grainUV,vec2(aa.x*.195,0.),vec2(0.,aa.y*.105)).g;
      value+=closeup*(dust-.77)*.57;
    }
    if(brick) {
      vec2 course=uv0*vec2(12.,36.);
      course.x+=mod(floor(course.y),2.)*.5;
      float grain=randomAt(floor(course));
      vec2 joint=fract(course);
      float mortar=smoothstep(.426,.49,max(abs(joint.x-.5),abs(joint.y-.5)));
      float relief=mortar*(.12-.46*step(.5,joint.y));
      value+=(grain-.5)*.265*closeup+relief*(1.-smoothstep(.005,.029,aa.y));
    }else{
      vec2 edge=1.-smoothstep(vec2(.003),vec2(.006)+aa,seam);
      float fade=1.-smoothstep(.02,.17,max(aa.x,aa.y));
      value*=1.-max(edge.x,edge.y)*fade*.39;
      value+=(.045*(1.-q.y)-.09*(1.-smoothstep(0.,.072,seam.y)))*fade;
    }
    texel=vec4(vec3(value),1.);
    if(!plain){
      float narrow=step(.73,randomAt(vec2(cell.x,93.)));
      vec2 extent=loggia?vec2(.476,.298):vec2(.292-.061*narrow,.245);
      vec2 d=q-vec2(.5,loggia?.65:.54);
      vec2 edge=abs(d)-extent;
      float recess=max(edge.x,edge.y);
      float blur=clamp(max(aa.x,aa.y),.004,.095);
      float surround=1.-smoothstep(.009-blur*.56,.021+blur*.56,recess);
      float shade=1.-smoothstep(.01,.048+blur,recess);
      float under=1.-smoothstep(.0,.125+blur,-d.y-extent.y);
      float weather=(1.-smoothstep(0.,.054+blur,abs(edge.x)))*smoothstep(.0,.24,q.y);
      texel.rgb*=1.-.35*shade;
      if(!loggia&&d.y<0.)texel.rgb*=1.-closeup*(.28*under*(1.-smoothstep(.018,.035+blur,edge.x))+.15*weather);
      if(loggia){
        float rail=1.-smoothstep(.006,.013+blur,abs(q.y-.356));
        float bottom=1.-smoothstep(.026,.05+blur,q.y);
        float steel=1.-smoothstep(.012,.024+blur,seam.x);
        texel.rgb*=1.-(.48*bottom+.35*rail+.23*steel);
        texel.rgb*=mix(vec3(.74,.82,.86),vec3(1.,.98,.92),step(.43,h));
      }
      float type=randomAt(cell.yx+13.);
      vec3 paint=mix(vec3(.38,.275,.189),vec3(.91,.892,.845),step(.195,type));
      // В Lambert цвет вершины подмешивается позже карты материала.
      // Исключаем из него только саму раму и стекло.
      unpainted=surround;
      texel.rgb=mix(texel.rgb,paint*mix(.48,.91,step(.0,-d.y)),surround);
      float inset=1.-smoothstep(-.012-blur*.55,.008+blur*.55,recess);
      if(inset>.0){
        vec2 st=d/(2.*extent)+.5;
        // Ряды с занавесками, старыми деревянными рамами и растениями
        // в жилых окнах. Мелкий частый переплёт оставляем лоджиям.
        vec2 sel=vec2(floor(h*4.),loggia?1.:(type<.195?3.:type<.57?2.:0.));
        vec2 samp=vec2(.25,.125);
        vec2 tuv=(sel+mix(vec2(.019),vec2(.981),clamp(st,0.,1.)))*samp;
        vec3 pic=textureGrad(details,tuv,vec2(aa.x*samp.x/(2.*extent.x),0.),vec2(0.,aa.y*samp.y/(2.*extent.y))).rgb;
        float grid=abs(fract(st.x*(loggia?3.:2.)+.5)-.5);
        float jamb=1.-smoothstep(.011,.043+blur,grid);
        float ledge=1.-smoothstep(0.,.054+blur,st.y);
        float beam=1.-smoothstep(.004,.023+blur,abs(st.y-.738));
        float frame=max(max(jamb,ledge),beam*(loggia?.0:1.));
        vec3 glazing=vec3(.009,.014,.021)+pic*mix(.67,1.,type);
        glazing*=.64+smoothstep(.015,.134,1.-st.y)*.36;
        texel.rgb=mix(texel.rgb,mix(glazing,paint*.74,frame),inset);
        sheen=inset*(1.-frame)*(.48+.3*st.y+.23*h);
        float light=night*step(.65,h)*sheen*(.3+.29*randomAt(-cell));
        totalEmissiveRadiance+=mix(vec3(1.,.57,.235),vec3(.69,.85,.96),step(.85,type))*light*min(1.,.34+pic.g*4.);
      }
    }
  }`
