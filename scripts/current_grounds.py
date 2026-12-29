"""Современные дворы Академического. Дорожки, площадки и растительность
берём из одного плана с фасадами, чтобы не смешивать разобранные проезды
и новую планировку. Границы и разрезы считаем при подготовке карты.
"""
from collections import Counter
import orjson
import shapely as shp
from shapely import Point,Polygon,LineString
from academic_era import YARDS_2016
from academic_survey import regions
from current_roads import DRIVES
from courtyard_detail import AREA,lines,avoid,touches
from gardens import tree_type
from grounds import category
from scenery import (PARK,GRASS,PAVING,PATH,PITCH,LOT,TREE,STOP,METRO,KIOSK,WORKS,
                     TYPES,parts,stop_name)
from osm09 import OUT,pack
from profiles import read
from volumes import decode


def remove_old(catalog):
    # В архивных файлах сначала идут дома. После фильтрации остальных
    # объектов номера домов, ссылки на адреса и подъезды остаются прежними.
    layer=catalog['layers']['archive']
    for i,j,file in regions(AREA):
        rows=read('archive/'+file+'.bin')
        keep=[]
        for row in rows:
            kind=row[0]
            if kind in (PARK,GRASS,PAVING,PATH,PITCH,LOT,TREE,STOP,METRO,KIOSK,WORKS):
                points=decode(row[4:],i,j)
                p=Point(points[0]) if len(points)==1 else LineString(points).centroid
                if AREA.contains(p):
                    layer['count'][TYPES[kind]]-=1
                    continue
            keep.append(row)
        if len(keep)!=len(rows):
            pack(OUT/'archive'/(file+'.bin'),orjson.dumps(keep))


def drives(points,streets):
    start=0
    for i,(p,q) in enumerate(zip(points,points[1:])):
        if (tuple(p),tuple(q)) in streets:
            if i>start:yield LineString(points[start:i+1])
            start=i+1
    if len(points)>start+1:yield LineString(points[start:])


# По проверенным зазорам до автомобильной полосы, рельсов, ограды и
# пешеходных путей. Сдвиг вдоль и вправо от размеченного места посадки,
# половина длины, ширина площадки в метрах и конец для стойки.
# На кольце «Черёмушки» посадка до разделения путей и встречи стрелок.
# На Шверника автобусный навес и трамвайная площадка идут друг за другом.
TRAM_SITES={
    1376488525: (0, -0.85, 2.5, 0.79, 1),  # Новочерёмушкинская улица
    1376488526: (0, 7.84, 5.6, 2.1, 1),  # Новочерёмушкинская улица
    1376488527: (0, 0, 4.5, 1.54, 1),  # Профсоюзная улица
    1376488528: (0, 7.69, 4.5, 1.54, 1),  # Профсоюзная улица
    1376488529: (-2, 0.48, 5.6, 2.1, 1),  # Улица Вавилова
    1376488530: (0, -0.48, 3.6, 1.03, 1),  # Улица Вавилова
    1376488532: (0, 10.77, 5.6, 2.1, 1),  # Центр детского творчества
    1376488760: (0, 0, 3.6, 1.03, 1),  # Улица Ивана Бабушкина
    1376492012: (0, 0.48, 5.6, 2.1, -1),  # Черёмушки, опора со стороны сквера
    1376500650: (0, 0.48, 5.6, 2.1, 1),  # Улица Винокурова
    1376500684: (0, 0.96, 5.6, 2.1, -1),  # Улица Винокурова
    1376500685: (0, 12.72, 5.6, 2.1, 1),  # Улица Дмитрия Ульянова
    1376500692: (0, 0.96, 5.6, 2.1, -1),  # Улица Дмитрия Ульянова — Музей Героев
    1376500843: (10.5, 0, 5.6, 2.1, 1),  # Улица Шверника
    1376500846: (0, 0.48, 5.6, 2.1, 1),  # Улица Шверника
    1376583446: (0, 0.96, 5.6, 2.1, 1),  # Улица Бардина
    1376583447: (0, 1.44, 5.6, 2.1, 1),  # Улица Губкина
    1376583448: (-4, 0.96, 5.6, 2.1, -1),  # Улица Дмитрия Ульянова
    1376583449: (0, 1.44, 5.6, 2.1, 1),  # Улица Ляпунова
    1376583452: (0, 5.93, 5.6, 2.1, -1),  # Проспект 60-летия Октября
    1376583453: (4, .38, 5.6, 2.1, 1),  # Проспект 60-летия Октября
    1376583456: (0, 8.32, 5.6, 2.1, 1),  # Метро «Ленинский проспект» (южный выход)
    1376583461: (6, -2.1, 5.6, 2.1, 1),  # Улица Дмитрия Ульянова
    1376583629: (-6, -0.48, 5.6, 2.1, -1),  # 64-я городская больница
    10874281006: (-4, 0, 5.6, 2.1, 1),  # Черёмушки
}


def tram_boarding(src):
    # stop_position лежит между рельсами. Если платформа размечена отдельно,
    # берём ближайшую с правой стороны по ходу одностороннего пути.
    rails=[LineString(p) for _,t,p,*_ in src['ways'] if t.get('railway')=='tram' and t.get('oneway')=='yes']
    platforms=[Point(x,z) for _,x,z,t in src['nodes']
               if t.get('public_transport')=='platform' and 'highway' not in t and 'bus' not in t]
    platforms.extend(LineString(p) for _,t,p,*_ in src['ways']
                     if t.get('public_transport')=='platform' and t.get('railway')=='platform')
    result={}
    for oid,x,z,t in src['nodes']:
        if t.get('railway')!='tram_stop' or not shp.contains_xy(AREA,x,z):continue
        point=Point(x,z)
        line=min(rails,key=point.distance)
        pos=line.project(point)
        a,b=line.interpolate(max(0,pos-3)),line.interpolate(pos+3)
        length=a.distance(b)
        u,v=(b.x-a.x)/length,(b.y-a.y)/length
        best=20.
        px,pz=x-v*3.1,z+u*3.1
        for p in platforms:
            d=point.distance(p)
            if d>=best:continue
            q=p if isinstance(p,Point) else p.interpolate(p.project(point))
            if (q.y-z)*u-(q.x-x)*v<=0:continue
            px,pz,best=q.x,q.y,d
        along,side,half,width,end=TRAM_SITES.get(oid,(0,0,5.6,2.1,1))
        def at(t,d):
            return px+u*(along+t)-v*(side+d),pz+v*(along+t)+u*(side+d)
        r=width*.5
        # Исходная точка, три угла площадки по направлению движения и стойка.
        result[oid]=[(x,z),at(-half,-r),at(half,-r),at(half,r),
                     at((half-.59)*end,min(.52,r-.34))]
    return result


def build(store,types,obstacles,streets,kept,lengths,src):
    trams=tram_boarding(src)
    main=set()
    for a,b in orjson.loads(DRIVES.read_bytes()):
        main.add((tuple(a),tuple(b)))
        main.add((tuple(b),tuple(a)))
    count=Counter()
    def mark(key):
        kept[key]+=1
        origin='estimated_' if oid<0 and key=='access' else '2016_' if oid in YARDS_2016 else '2026_'
        count[origin+key]+=1
    def tree(oid,p,t):
        if touches(obstacles,p,.67) or touches(streets,p,1.98):return
        store.add(TREE,1+tree_type(t),0,oid,list(p.coords))
        mark('tree')
    for oid,x,z,t in src['nodes']:
        if not shp.contains_xy(AREA,x,z):continue
        if t.get('natural')=='tree':
            tree(oid,Point(x,z),t)
        if t.get('highway')=='bus_stop' or t.get('railway')=='tram_stop':
            store.add(STOP,stop_name(t),0,oid,trams.get(oid,[(x,z)]))
            mark('stop')
        if t.get('railway')=='subway_entrance':
            store.add(METRO,0,0,oid,[(x,z)])
            mark('metro')
    for oid,t,points,*_ in src['ways']:
        leisure=t.get('leisure')
        key=leisure if leisure in ('track','ice_rink','fitness_station') else category(t)
        if leisure=='track':key='running'
        if t.get('barrier')=='hedge':key='hedge'
        if t.get('natural')=='tree_row':key='row'
        if not key:
            if t.get('highway') in ('footway','pedestrian') and t.get('area')=='yes':key='square'
            elif t.get('landuse') in ('industrial','railway','garages'):key='works'
            elif t.get('highway')=='cycleway' and not t.get('tunnel') and not t.get('bridge'):key='path'
            else:continue
        line=LineString(points)
        if not AREA.contains(line.centroid):continue
        if key=='running':
            # Стадион — полоса вдоль линии, середина овала остаётся полем.
            store.line(PATH,points,oid,6 if t.get('surface')=='asphalt' else 5)
            mark(key)
            continue
        if key=='row':
            for j in range(0,int(line.length),7):tree(oid+j,line.interpolate(j+2.6),t)
            continue
        if key=='hedge':
            for q in lines(avoid(obstacles,line,.32)):
                if q.length<1.6:continue
                store.line(TREE,list(q.simplify(.25).coords),oid,8)
                mark(key)
            continue
        if key in ('path','track','access'):
            drive=key=='access'
            for path in drives(points,main) if drive else [line]:
                # Обрезаем только участки внутри стен. Сохраняем короткие
                # соединения и общие узлы, в том числе у парковочных рядов.
                # 3,16 м между стенами достаточно для одиночной машины.
                # Иначе обрывается досягаемый последний ряд у «Горняка».
                # У спортзала школы № 625 проезд идёт вдоль стены в 1,49 м.
                # Сохраняем исходную ось с проверкой габарита узкого проезда.
                margin=1.48 if oid==294747459 else 1.58
                for run in lines(avoid(obstacles,path,margin if drive else .33)):
                    if run.length<.51:continue
                    store.line(PATH,list(run.coords),oid,types[key][1])
                    if drive and t.get('surface')=='concrete:plates':
                        # На Большой Черёмушкинской настил виден и водителю,
                        # и построителю маршрута поверх обособленных рельсов.
                        half=2.5 if t.get('width')=='5' else 2.16
                        store.polygon(PAVING,run.buffer(half,cap_style='flat',join_style='mitre'),oid,1)
                    lengths[key]+=round(run.length)
                    mark(key)
            continue
        if points[0]!=points[-1] or len(points)<4:continue
        kind,style=types.get(key,(PAVING if key=='square' else WORKS,0))
        if key in ('pitch','fitness_station','ice_rink'):
            kind=PITCH
            sport=t.get('sport','').split(';')[0]
            if key=='fitness_station':style=3
            elif key=='ice_rink':style=4
            else:
                style={'soccer':2,'weightlifting':3,'gymnastics':3,
                       'ice_hockey':4,'ice_skating':4,'hockey':4,'basketball':5,
                       'volleyball':6,'tennis':7,'table_tennis':9}.get(sport,8)
        shape=Polygon(points)
        if not shape.is_valid:shape=shape.buffer(0)
        if kind in (PITCH,LOT):shape=avoid(obstacles,shape,.2)
        for p in parts(shape):
            if p.area<4:continue
            store.polygon(kind,p,oid,style)
            mark(key)
    return count
