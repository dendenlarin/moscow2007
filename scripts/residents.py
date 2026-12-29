"""Короткие маршруты жителей на плане дворов. В игре остаётся только анимация."""
from collections import Counter
from math import hypot
from zlib import crc32
import shapely as shp
from shapely import Point, LineString, STRtree
from courtyard_detail import avoid, lines, touches
from elevation import roads
from scenery import YARD, PITCH, STOP, KIOSK, METRO
from roads import ONEWAY
from volumes import decode

WALK, PAIR, GAME = 14, 15, 16


def residents(store,area,paths,roadsides,obstacles,fields,fences):
    ids,streets,widths=roadsides
    _,edges,_=roads()
    posts=[]
    courts=[]
    for (i,j),rows in store.tiles.items():
        for k,t,_,seed,*raw in rows:
            if k not in (PITCH,STOP,KIOSK,METRO):continue
            p=decode(raw,i,j)
            if not shp.contains_xy(area,*p[0]):continue
            if k==PITCH:
                if t in (1,2,4):courts.append((t,seed,p))
            else:posts.append(Point(p[0]).buffer(3.55))
    blocked=STRtree([*obstacles,*posts,*fields])
    busy=STRtree([*posts,Point(-2924,6926).buffer(115)])
    count=Counter()
    def emit(style,a,b,seed):
        store.add(YARD,style,0,seed,[a,b],((a[0]+b[0])/2,(a[1]+b[1])/2))
        count[{WALK:'walks',PAIR:'pairs',GAME:'ball'}[style]]+=1
    def route(line,street=False):
        if line.length<10:return
        key=crc32(line.normalize().wkb)
        priority=touches(busy,line,46)
        if not priority and key%10>=(7 if street else 3):return
        for run in lines(avoid(blocked,line,.56)):
            if run.length<9.5:continue
            at=run.length*.5
            if not area.contains(run.centroid):continue
            half=min(at-.7,23)
            a,b=run.interpolate(at-half),run.interpolate(at+half)
            path=LineString((a,b))
            if path.length<8 or touches(blocked,path,.51):continue
            # Вдвоём идут только там, где помещаются плечом к плечу.
            pair=(key>>9)%10<(4 if priority else 2) and not touches(blocked,path,.99)
            emit(PAIR if pair else WALK,a.coords[0],b.coords[0],key)
    for path in paths:
        if path.length<10:continue
        p=list(path.simplify(.35).coords)
        for a,b in zip(p,p[1:]):
            if hypot(b[0]-a[0],b[1]-a[1])>=10:route(LineString([a,b]))
    # Тротуары у улиц с раздельными проезжими частями с внешней стороны.
    walks=STRtree(paths)
    for idx,road,w in zip(ids,streets.geometries,widths):
        flags=int(edges[idx]['attr'])
        kind=flags&15
        if kind>=7 or road.length<10:continue
        for side in ([1] if flags&ONEWAY else [1,-1]):
            offset=w+(3.45 if kind<4 else 1.95)
            sidewalk=road.offset_curve(side*offset)
            if sidewalk.length<10 or touches(walks,sidewalk.centroid,.95):continue
            route(sidewalk,True)
    # Коробки и футбольные поля. На детской площадке оставляем целиком
    # свободную полосу снаружи горки, качелей, песочницы и скамеек.
    avoid_ball=STRtree([*obstacles,*shp.buffer(paths,1.12,quad_segs=2)])
    railings=STRtree(fences)
    chosen=[]
    for t,seed,p in sorted(courts,key=lambda c: -c[0]):
        field=shp.Polygon(p)
        if not field.is_valid or field.area<160:continue
        if t!=4 and not touches(railings,field,14):continue
        if any(q.distance(field)<80 for q in chosen):continue
        x1,z1,x2,z2=field.bounds
        x,z=(x1+x2)/2,(z1+z2)/2
        u,v=max(((b[0]-a[0],b[1]-a[1]) for a,b in zip(p[-1:]+p,p)),key=lambda v:hypot(*v))
        w=hypot(u,v)
        u,v=u/w,v/w
        options=[(0,7.7),(0,-8.1),(2,8.4),(-2,-8.5)] if t==1 else [
            ((seed%9-4)*.042*w,seed%6-2.5),(0,-1.7),(0,1.7),(0,0)]
        for along,side in options:
            q=Point(x+u*along-v*side,z+v*along+u*side)
            r=2.65 if t==1 else min(3.28+(seed%7)*.268,w*.22)
            if r<2.5:continue
            a,b=(q.x-u*r,q.y-v*r),(q.x+u*r,q.y+v*r)
            zone=LineString([a,b]).buffer(1.48,cap_style='square')
            if not field.contains(zone) or touches(avoid_ball,zone,.24):continue
            chosen.append(q)
            emit(GAME,a,b,seed)
            break
    return count
