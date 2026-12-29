/** Ленточное остекление. Одна грань на плоскость или секцию изгиба.
 * Горизонт и соседние корпуса отражаются приближённо, облака берём
 * из того же неба, что и у отражения на реке. В ближнем плане видны
 * импосты, отливы, комнаты за жалюзи и разная тонировка пакетов. */
export const curtainWall=`
  if(abs(vTile-28.5)<.59) {
    vec2 id=floor(uv0);
    vec2 q=fract(uv0);
    vec2 pixel=clamp(fwidth(uv0),vec2(.0002),vec2(.7));
    vec2 edge=min(q,1.-q);
    float h=randomAt(id);
    float office=randomAt(vec2(floor(id.x*.25),id.y));
    vec3 incoming=normalize(vCity-cameraPosition);
    vec3 outward=inverseTransformDirection(normal,viewMatrix);
    vec3 ray=reflect(incoming,outward);
    ray.y+=(h-.5)*.021;
    float facing=abs(dot(outward,incoming));
    float spec=pow(1.-facing,3.);
    vec2 coord=vec2(atan(ray.z,ray.x)*.15915494+.19+time*.00024, .501+asin(clamp(ray.y,0.,1.))*.412);
    vec3 reflected=textureLod(citySky,coord,mix(1.,3.,pixel.y)).rgb;
    float direction=atan(ray.x,ray.z)*13.;
    float distant=randomAt(vec2(floor(direction),33.));
    float silhouette=(.07+distant*.19+pow(distant,9.)*.56)-max(0.,vCity.y+19.)*.0049;
    float above=smoothstep(silhouette-.015,silhouette+.01,ray.y);
    vec3 low=mix(vec3(.021,.038,.057),vec3(.11,.145,.16),distant);
    vec3 high=reflected*vec3(.51,.68,.79)+vec3(.18,.28,.37)*(.8+.41*ray.y);
    vec3 glass=mix(low,high,above);
    float glint=max(dot(ray,sunward),0.);
    glass+=vec3(1.,.79,.52)*(.115*pow(glint,4.)+1.6*pow(glint,140.));
    glass=mix(glass*(.675+.57*office+.14*(h-.55)),glass*1.14,spec);
    glass=mix(glass*diffuseColor.rgb,glass,.31+spec*.36);
    float jamb=(1.-smoothstep(.012,.026+pixel.x*.65,edge.x))*(1.-smoothstep(.1,.45,pixel.x));
    float rim=(1.-smoothstep(.006,.021+pixel.y*.59,edge.y))*(1.-smoothstep(.08,.31,pixel.y));
    float line=max(jamb,rim);
    float belt=1.-smoothstep(.073,.104+pixel.y*.36,abs(q.y-.091));
    vec3 tint=glass*(.92+.19*q.y-.36*belt);
    float shade=step(.73,office)*smoothstep(.49,.54,q.y);
    tint=mix(tint,tint*.74+vec3(.059,.047,.03),shade);
    vec3 room=mix(vec3(1.,.64,.325),vec3(.63,.85,1.),step(.63,h));
    float light=step(.59,office)*(.09+.33*h)*(.38+.55*q.y)*step(.18,q.y);
    // Витражи двух недостроенных башен закрыты, помещения ещё не заняты.
    if(vTile>28.5)light*=.045;
    vec3 dark=glass*vec3(.065,.098,.16)+room*light;
    float sheen=pow(max(0.,dot(ray,vec3(.22,.96,.17))),4.);
    dark+=vec3(.026,.034,.057)*sheen;
    tint=mix(tint,dark,night);
    vec3 metal=mix(outgoingLight*.61+vec3(.071,.088,.099),vec3(.019,.032,.051),night);
    outgoingLight=mix(tint,metal,min(1.,line*.93));
  }
`
