"""Видовые элементы жилого двора. Дополнение 2016 года не меняет
архивную сеть улиц, направления движения, скорость потока и маршруты.
Для отбора нужен собранный слой домов периода. Даты схемы участков
гарантировать нельзя, поэтому они хранятся и загружаются отдельно."""
from collections import Counter
import math
import orjson
import numpy as np
import shapely as shp
from shapely import LineString,Polygon,Point,STRtree
from osm09 import CACHE,OUT
from scenery import Store,parts,HOUSE,PARK,WATER,GRASS,PAVING,PATH,PITCH,LOT,TREE
from elevation import roads,TUNNEL,BRIDGE
from profiles import read
from volumes import decode
from housing import DISPUTED,RESIDENTIAL
from current_blocks import open_below
from courtyard_detail import AREA,compile_detail
from academic_era import yard_items,YARDS_2016
import current_grounds
import current_yards
import petro

KEYS={'access':(PATH,2),'track':(PATH,3),'path':(PATH,4),
      'grove':(PARK,1),'lawn':(GRASS,1),'tree':(TREE,1),
      'playground':(PITCH,1),'pitch':(PITCH,2),'parking':(LOT,1)}


# В спорткомплексе жилых домов почти нет. Используем территорию
# внутри набережной и исторических границ комплекса. Внешние дороги,
# поле под крышей БСА и участки перестройки на северо-востоке исключены.
LUZHNIKI=Polygon([(-4813,2913),(-4593,2910),(-3892,3294),(-3605,3785),
                  (-3312,4075),(-3317,4232),(-3897,4284),(-4365,4069),
                  (-4674,3764),(-4790,3501),(-4838,3193)])


# Александровский и Тайницкий сады, Соборная площадь и подходы.
# Отступаем от 14-го корпуса. В 2009-м на его месте ещё не было сквера.
GARDENS=Polygon([(-520,103),(-554,-33),(-482,-231),(-462,-323),
                 (-361,-483),(-224,-562),(-46,-416),(-100,-278),
                 (-20,-142),(54,-188),(129,-146),(196,18),
                 (20,40),(-201,73),(-390,189)])
GARDEN_KEYS=('tree','path','lawn','track','grove')


def survey(catalog):
    anchors=[]
    solids=[]
    green=[]
    path=[]
    for name in sorted(set(catalog['housing']['files'])|
                       set(catalog['layers']['archive']['files'])|
                       set(catalog['layers']['infill']['files'])):
        x,z=map(int,name.split('_'))
        def unpack(layer):return read(layer+'/'+name+'.bin')
        extra=unpack('housing') or [[],[]]
        home={(r[0],r[1]):r for r in extra[1]}
        for l,features in enumerate([unpack('archive'),unpack('infill'),extra[0]]):
            for i,row in enumerate(features):
                k=row[0]
                if k==HOUSE:
                    r=home.get((l,i))
                    if r is not None and (len(r)==3 or open_below(r)):continue
                    holes=[decode(q,x,z) for q in r[14]] if r and len(r)>14 else None
                    p=Polygon(decode(row[4:],x,z),holes)
                    if not p.is_valid:p=p.buffer(0)
                    if p.is_empty:continue
                    solids.append(p)
                    if not r:continue
                    flags=r[7]
                    if flags&DISPUTED or not flags&RESIDENTIAL:continue
                    if (l==0 or 0<r[6]<=2009) and r[3]>62:
                        anchors.append(p)
                elif k in (WATER,PAVING,PITCH,LOT,PARK,GRASS):
                    p=Polygon(decode(row[4:],x,z))
                    if not p.is_valid:p=p.buffer(0)
                    if k in (PARK,GRASS):green.append(p)
                    else:solids.append(p)
                elif k==PATH:path.append(LineString(decode(row[4:],x,z)))
    points,segments,_=roads()
    good=(segments['attr']&(TUNNEL|BRIDGE)==0)&((segments['attr']&15)<12)
    ways=shp.linestrings(np.stack((points[segments['a'][good]],points[segments['b'][good]]),axis=1))
    print(len(anchors),'жилых корпусов для привязки',len(solids),'препятствий',len(ways),'звеньев',flush=True)
    return STRtree(anchors),STRtree(solids),STRtree(green),STRtree(np.concatenate([ways,path]))


def within(index,samples,distance):
    result=np.zeros(len(samples),dtype=bool)
    result[index.query(samples,predicate='dwithin',distance=distance)[0]]=True
    return result


def build():
    catalog=orjson.loads((OUT/'catalog.json').read_bytes())
    current_grounds.remove_old(catalog)
    homes,obstacles,green,streets=survey(catalog)
    kept=Counter()
    lengths=Counter()
    sport=Counter()
    gardens=Counter()
    store=Store('grounds')
    batches={key:[] for key in KEYS}
    def add(key):
        rows=batches[key]
        if not rows:return
        kind,style=KEYS[key]
        ids,geoms=zip(*rows)
        a=np.array(geoms,dtype=object)
        center=shp.centroid(a)
        # Берём только окружение старой жилой застройки, без центра и промзон.
        valid=within(homes,center,69 if kind in (PARK,GRASS,PITCH,TREE) else 47)
        valid&=np.hypot(shp.get_x(center),shp.get_y(center))>2450
        district=shp.contains_xy(LUZHNIKI,shp.get_x(center),shp.get_y(center))
        district&=np.asarray(ids)!=273655618
        valid|=district
        if key in GARDEN_KEYS:
            central=shp.contains_xy(GARDENS,shp.get_x(center),shp.get_y(center))
            central&=shp.contains(GARDENS,a)
            valid|=central
        valid&=~shp.contains_xy(AREA,shp.get_x(center),shp.get_y(center))
        valid&=~shp.contains_xy(petro.AREA,shp.get_x(center),shp.get_y(center))
        if kind==PATH:
            valid&=(shp.length(a)>=2)&(shp.length(a)<330)
            threshold=3.45 if key=='access' else 1.75
            # Если больше половины выборочных точек уже на дороге,
            # считаем линию дублем. Отсеиваем съехавшие контуры.
            ids0=np.flatnonzero(valid)
            score=np.zeros(len(ids0),dtype='i4')
            for fraction in (.12,.34,.50,.66,.88):
                pts=shp.line_interpolate_point(a[ids0],fraction,normalized=True)
                score+=within(streets,pts,threshold)
            valid[ids0[score>=3]]=False
        elif kind!=TREE:
            valid&=(shp.area(a)>22)&(shp.area(a)<(19000 if kind in (PARK,GRASS) else np.where(district,9650,6900)))
            if kind in (PARK,GRASS):valid&=~within(green,center,.5)
            else:valid&=~within(streets,center,2.4)
        else:
            valid&=~within(streets,a,2.4)
        initial=np.flatnonzero(valid)
        blocked=within(obstacles,a[initial],1.48 if key=='access' else .23 if kind==PATH else .85)
        if kind in (PARK,GRASS):
            # Край зелёного участка иногда касается дома. Проверяем его центр,
            # отдельные деревья дополнительно проверяются при загрузке.
            blocked=within(obstacles,center[initial],.6)
        for i in initial[~blocked]:
            oid=ids[i]
            p=a[i]
            if kind==PATH:
                path=p.simplify(.43)
                lengths[key]+=int(round(path.length))
                store.line(kind,list(path.coords),oid,style)
            elif kind==TREE:store.add(kind,style,0,oid,list(p.coords))
            else:store.polygon(kind,p,oid,style)
            kept[key]+=1
            if district[i]:sport[key]+=1
            if key in GARDEN_KEYS and central[i]:gardens[key]+=1
        rows.clear()
    earlier=[]
    for line in (CACHE/'grounds-2016.ndjson').open('rb'):
        oid,key,coords=orjson.loads(line)
        if key!='tree' and oid in YARDS_2016:earlier.append((oid,key,coords))
        kind,_=KEYS[key]
        if kind==PATH:p=LineString(coords)
        elif kind==TREE:p=Point(coords[0])
        else:
            if len(coords)<4:continue
            p=Polygon(coords)
            if not p.is_valid:p=p.buffer(0)
            if p.is_empty:continue
        batches[key].append((oid,p))
        if len(batches[key])>=5000:add(key)
    for key in KEYS:add(key)
    blocks=yard_items(earlier)
    district=current_grounds.build(store,KEYS,obstacles,streets,kept,lengths,blocks)
    district.update(current_yards.decorate(store,blocks))
    print('Академический район',district,flush=True)
    north=compile_detail(store,KEYS,homes,obstacles,green,streets,kept,lengths,petro.AREA,petro.STATION)
    print('Петровско-Разумовская',north,flush=True)
    store.save()
    print(kept,lengths)
    print('Лужники',sport)
    print('Кремль',gardens)
    catalog['layers'][store.layer]={'year':2016,'count':store.count,'files':sorted(f'{i}_{j}' for i,j in store.tiles),
        'objects':kept,'lengths':lengths,'academic':district,'petro':north,'sportsPark':sport,'gardens':gardens}
    (OUT/'catalog.json').write_bytes(orjson.dumps(catalog,option=orjson.OPT_INDENT_2))


if __name__=='__main__':
    build()
