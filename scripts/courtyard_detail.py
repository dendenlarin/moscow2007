"""Дворовые участки Академического и окрестностей Петровско-Разумовской.

Общие операции с полигонами используются в обоих районах.
Планы 2016 и 2026 годов совмещаются только у Петровско-Разумовской.
Весь Академический район готовится в current_grounds.py.
"""
from collections import Counter,defaultdict
import math
import orjson
import shapely as shp
from shapely import Point,Polygon,LineString,STRtree
from osm09 import CACHE
from scenery import PARK,GRASS,PATH,PITCH,LOT,TREE,parts
from academic import bounds

AREA=bounds().buffer(46)
PLAZA=Polygon([(-3019,7017),(-2976,6947),(-2919,6789),(-2816,6805),
               (-2789,6879),(-2804,6966),(-2863,6959),(-2945,7082)])
LINEAR=('access','path','track','hedge','row')


def features(year,area=AREA,exclude=None):
    by=defaultdict(list)
    lo,top,hi,bottom=area.bounds
    for line in (CACHE/f'grounds-{year}.ndjson').open('rb'):
        oid,key,coords,*fields=orjson.loads(line)
        x,z=coords[0]
        if x<lo-320 or x>hi+320 or z<top-320 or z>bottom+320:continue
        if key in LINEAR:
            if len(coords)<2:continue
            shape=LineString(coords)
        elif key=='tree':shape=Point(coords[0])
        else:
            if len(coords)<4:continue
            shape=Polygon(coords)
            if not shape.is_valid:shape=shape.buffer(0)
        if shape.is_empty or not area.contains(shape.centroid):continue
        if exclude is not None and exclude.intersects(shape):continue
        by[key].append((oid,shape,int(fields[0]) if fields else 0))
    return by


def avoid(index,shape,padding):
    if index is None:return shape
    for i in index.query(shape,predicate='dwithin',distance=padding):
        p=index.geometries[i]
        shape=shape.difference(p.buffer(padding,quad_segs=3))
        if shape.is_empty:break
    return shape


def touches(index,p,d=0):
    return index is not None and len(index.query(p,predicate='dwithin',distance=d))>0


def duplicate(index,p,margin):
    if index is None:return False
    ids=index.query(p,predicate='dwithin',distance=margin)
    if not len(ids):return False
    covered=0
    for f in (.1,.28,.5,.72,.90):
        q=p.interpolate(f,normalized=True)
        if any(index.geometries[i].distance(q)<margin for i in ids):covered+=1
    return covered>=3


def lines(geom):
    if geom.is_empty:return
    if geom.geom_type=='LineString':yield geom
    elif hasattr(geom,'geoms'):
        for sub in geom.geoms:yield from lines(sub)


def compile_detail(store,types,homes,obstacles,green,streets,kept,lengths,area,exclude=None):
    old,new=features(2016,area,exclude),features(2026,area,exclude)
    count=Counter()
    traces={}
    seen=set()
    planted=set()
    # Нынешние ограждения стройки новой линии метро исключаем вместе с
    # реконструированными дорожками по её периметру.
    plans=[(2016,old),(2026,new)]
    for priority,(year,features_of_year) in enumerate(plans):
        later=year==2026
        accepted=[]
        for key in ('playground','pitch','parking','grove','lawn','access','path','track','tree','row','hedge'):
            kind,style=types.get(key,(TREE,1))
            for oid,p,species in features_of_year[key]:
                c=p.centroid
                if priority and oid in seen:continue
                if later and (PLAZA.intersects(p) or not touches(homes,c,124)):continue
                if kind==PATH:
                    if p.length<2 or p.length>600:continue
                    drive=key=='access'
                    margin=3.45 if drive else 1.65
                    if duplicate(streets,p,margin) or duplicate(traces.get(kind),p,margin):continue
                    # Погрешность адресной подложки часто закрывает лишь последние
                    # метры дорожки. Обрезаем у стены вместо удаления всего проезда.
                    clipped=avoid(obstacles,p.simplify(.28),2.02 if drive else .56)
                    for run in lines(clipped):
                        if run.length<2.1:continue
                        if later and run.length<.23*p.length:continue
                        store.line(kind,list(run.coords),oid,style)
                        accepted.append((kind,run))
                        lengths[key]+=round(run.length)
                        count[str(year)+'_'+key]+=1
                        kept[key]+=1
                elif kind==TREE:
                    # Привязка по отдельным деревьям и рядам. В игре есть
                    # повторная проверка положения относительно полос движения.
                    if key=='hedge':
                        if p.length<2 or p.length>280:continue
                        for q in lines(avoid(obstacles,p,.56)):
                            if q.length<2 or touches(streets,q,2.4):continue
                            store.line(TREE,list(q.simplify(.44).coords),oid,8)
                            count[str(year)+'_'+key]+=1
                            kept[key]+=1
                        continue
                    pts=[c] if key=='tree' else [p.interpolate(i+2.6) for i in range(0,int(p.length),7)]
                    for j,q in enumerate(pts):
                        cell=(round(q.x/3),round(q.y/3))
                        if cell in planted or touches(obstacles,q,1.3) or touches(streets,q,2.14):continue
                        planted.add(cell)
                        store.add(TREE,1+species,0,oid+j,list(q.coords))
                        count[str(year)+'_'+key]+=1
                        kept[key]+=1
                else:
                    landscape=kind in (PARK,GRASS)
                    if p.area<(23 if landscape else 18) or p.area>(31000 if landscape else 8800):continue
                    if touches(obstacles,c,.68) or not landscape and touches(streets,c,2.28):continue
                    if landscape and touches(green,c,.5):continue
                    other=traces.get(kind)
                    if other is not None and any(p.intersection(other.geometries[i]).area>p.area*.22
                                                 for i in other.query(p,predicate='intersects')):continue
                    space=p if landscape else avoid(obstacles,p,.29)
                    for poly in parts(space):
                        if poly.area<.61*p.area:continue
                        store.polygon(kind,poly,oid,style)
                        accepted.append((kind,poly))
                        count[str(year)+'_'+key]+=1
                        kept[key]+=1
                seen.add(oid)
        if not priority:
            for kind in (PARK,GRASS,PITCH,LOT,PATH):
                traces[kind]=STRtree([p for k,p in accepted if k==kind])
    return count


if __name__=='__main__':
    for year in (2016,2026):
        print(year,{k:len(v) for k,v in features(year).items()})
