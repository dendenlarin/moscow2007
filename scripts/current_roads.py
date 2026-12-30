"""Подмена улиц внутри Академического на свежую сеть OSM.

Снаружи сохраняем узлы и номера звеньев, в том числе подходы к мостам.
Швы заданы только на границе. Внутри района соединяются именно общие
узлы, в том числе у разворотов и у въездов в арки.
"""
from collections import defaultdict
from heapq import heappop, heappush
from math import ceil,dist
import orjson
import numpy as np
import shapely as shp
from academic import bounds
from academic_items import current
from osm09 import CACHE
from road_edits import TECHNICAL
from roads import TUNNEL,BRIDGE,NO_TRAFFIC

# Старое ребро на границе и современные подходы к нему по номерам OSM.
# На Вавилова две односторонние дороги переходят в двустороннюю.
SEAMS={
    267879:(1155781910,1590491542),12313:(1150319740,),
    145727:(30750379,),81781:(426443685,),270606:(46832956,),174818:(1180784818,),
    271703:(1180784748,),271660:(1412561435,48448564),24450:(22990227,),263052:(1052523130,),
    157093:(761662608,),259237:(365198043,),23356:(109482563,),30255:(124793938,),
    145622:(1432707515,),30465:(736733214,),20810:(365267929,),
    267498:(1169014202,1169014190),267385:(46615556,),84066:(26332325,),
    106163:(155217890,),267512:(46619110,),126799:(30030607,),81824:(25691730,),
    76467:(25095311,),84070:(155217894,),18904:(1153966422,),77765:(1153965863,),
    268075:(46677223,),141852:(46276184,),263652:(1155781896,48583278,1059864583),
}
DRIVES=CACHE/'academic-drives.json'

# Кедрова, 16 к3. Сквозная арка и участки до неё принадлежат корпусу
# 2024 года. Резервируем индексы, чтобы не сдвигать сохранённые позиции,
# номера трамвайных пересечений и контрольные точки за пределами двора.
KEDROVA_ARCH={1329609008,1329609009,1329609010,1329610399,1329610400}


def envelope():
    # За пределы района заходим до ближайших прямых, чтобы не резать узлы.
    # На северо-востоке оставляем нетронутыми оба железнодорожных пролёта.
    return (bounds().buffer(46).union(shp.box(-1850,5178,-1660,5540))
            .intersection(shp.box(-4500,4990,-1000,8800))
            .difference(shp.box(-1590,5810,-900,6352))
            .difference(shp.box(-1280,6370,-900,6615))
            .union(shp.box(-3731,6418,-3678,6478)))


# В тоннеле ось должна проходить между опорами, а не вдоль стены одного
# из двух корпусов. Остальные смещения у углов дают машине проезд в 3,6 м.
OFFSET={
    3790686345:(-.7,1.2),3790686346:(-.7,1.2),416875448:(-.3,.65),  # Профсоюзная
    4608993628:(-.8,.8),4608993629:(-.8,.8),2261496301:(-.8,.8),  # Вавилова
    3742290916:(.1,.1),3742290919:(.1,.1),
    1376449849:(-.25,-.6),3461718883:(1.35,-.2),
    10170826979:(0,-1.3),10174649540:(0,-.8),
}


def road_position(node,p):
    """Одна и та же пара координат в графе улиц и при отборе дворов."""
    if node not in OFFSET:return p
    dx,dz=OFFSET[node]
    return [round(p[0]+dx,1),round(p[1]+dz,1)]


def links(data,attributes):
    area=envelope()
    shp.prepare(area)
    coords={}
    outside=set()
    lanes=[]
    passages=[]
    main=set()
    side=defaultdict(list)
    for oid,t,pts,*_ in data['ways']:
        road=attributes(t)
        if not road:continue
        name,flags=road
        kind=flags&15
        if kind>8 or t.get('access')=='no':continue
        refs=data['refs'][str(oid)]
        for node,p in zip(refs,pts):
            if node in coords:continue
            p=road_position(node,p)
            coords[node]=p
            if not shp.contains_xy(area,*p):outside.add(node)
        if flags&TUNNEL:
            if t.get('access')=='private' or t.get('motor_vehicle')=='private':continue
            # В арках из нескольких коллинеарных отрезков сохраняем один свод.
            if len(refs)>2 and len(shp.LineString(pts).simplify(.25).coords)==2:
                refs=refs[::len(refs)-1]
        if t.get('oneway')=='-1':refs=refs[::-1]
        for a,b in zip(refs,refs[1:]):
            if a in outside and b in outside:continue
            d=dist(coords[a],coords[b])
            if d<.1:continue
            j=len(lanes)
            if kind<7:
                main.update((a,b))
            else:
                if a in outside or b in outside:continue
                if flags&TUNNEL:passages.append(j)
                else:
                    side[a].append((b,d,j))
                    side[b].append((a,d,j))
            lanes.append((oid,a,b,name,flags))
    # Общему графу нужны дворовые арки и короткие подходы к ним.
    # Остальные проезды обрабатывает более экономный слой дворов.
    queue=[(0,node) for node in sorted(main)]
    cost={node:0 for node in main}
    via={}
    while queue:
        d,node=heappop(queue)
        if cost[node]<d:continue
        for other,length,j in side[node]:
            if d+length<cost.get(other,float('inf')):
                cost[other]=d+length
                via[other]=(node,j)
                heappush(queue,(d+length,other))
    keep=set()
    for j in passages:
        _,a,b,*_=lanes[j]
        if a not in cost and b not in cost:continue
        keep.add(j)
        for node in (a,b):
            while node in via:
                node,k=via[node]
                keep.add(k)
    group=defaultdict(list)
    for i,(oid,a,b,name,flags) in enumerate(lanes):
        if flags&15<7 or i in keep:group[oid].append((a,b,name,flags))
    DRIVES.write_bytes(orjson.dumps([[coords[a],coords[b]] for _,a,b,*_ in (lanes[i] for i in sorted(keep))]))
    return coords,outside,group


def replace_streets(points,info,edges,labels,sources,attributes):
    area=envelope()
    inside=shp.contains_xy(area,*np.array(points).T)
    data=current()
    coords,outside,group=links(data,attributes)
    # На Дмитрия Ульянова у площади Хо Ши Мина в 2009 году было два
    # поперечных проезда. Сохраняем их направление, ломаные и номера рёбер.
    turns={46620293:(13412928626,4273855140),46620294:(5449092545,1997570407)}
    original={i:edges[i] for way,first,count in sources if way in turns
              for i in range(first,first+count)}
    assert len(original)==4
    anchors={}
    for i,(a,b,name,flags) in enumerate(edges):
        if not (inside[a] or inside[b]) or flags&15==TECHNICAL:continue
        if inside[a]!=inside[b] and flags&15<7:
            node=a if inside[b] else b
            for oid in SEAMS[i]:anchors[oid]=node
        assert not flags&BRIDGE,i
        edges[i]=(a,b,name,TECHNICAL|NO_TRAFFIC)
    assert len(anchors)==sum(map(len,SEAMS.values()))
    signals={k:t['highway'] for k,_,_,t in data['nodes'] if 'highway' in t}
    ids={}
    def new(pos,signal=None):
        k=len(points)
        points.append(pos)
        info.append(1 if signal=='traffic_signals' else 2 if signal=='crossing' else 0)
        return k
    def vertex(k,oid):
        if k in outside:return anchors.pop(oid)
        if k not in ids:ids[k]=new(coords[k],signals.get(k))
        return ids[k]
    start=len(edges)
    for oid,parts in group.items():
        first=len(edges)
        for u,v,title,flags in parts:
            a,b=vertex(u,oid),vertex(v,oid)
            label=labels.setdefault(title,len(labels))
            # Нулевой код ширины в классе служебных проездов — узкий
            # однополосный проезд с аркой (3,6 м вместо обычных 4,5).
            if flags&255==24:flags&=~16
            if oid in KEDROVA_ARCH or oid in (365539636,428256879,46620294,565931896):
                flags=TECHNICAL|NO_TRAFFIC
            # До расширения подходов у разворотов в 2012 году указано
            # по три полосы (ways 25207988 и 47010220).
            if oid in (201451456,207710771,365539637,1055298406,1155229233):
                assert flags&240==64
                flags=(flags&~240)|48
            x,z=points[a]
            r,t=points[b]
            length=dist((x,z),(r,t))
            assert length>.05,(oid,u,v)
            count=ceil(length/54)
            # У трамвайного полотна Вавилова к общему узлу старой сети
            # сводим только последнее звено. Иначе оси встречных полос
            # на протяжении 140 м проходят почти по одной траектории.
            if oid in SEAMS[267498] and (u in outside or v in outside):
                x,z=coords[u]
                r,t=coords[v]
            for i in range(1,count+1):
                q=new((x+(r-x)*i/count,z+(t-z)*i/count)) if i<count else b
                edges.append((a,q,label,flags))
                a=q
        sources.append((oid,first,len(edges)-first))
    # Пары дуг 2015–2019 оставлены техническими. Примыкания старых осей
    # спроецированы на действующие полосы (не более 2,1 м). Сигналы новых
    # дуг не переносим. Перекрёсток и восемь его переходов не сдвигаются.
    joins={13412928626:(-2985.1,6920.6),4273855140:(-2956.5,6879.4),
           5449092545:(-2866.7,6934.1),1997570407:(-2892.5,6976.8)}
    for way,first,count in sources:
        if first>=start or way not in turns:continue
        u,v=turns[way]
        for k,node in [(u,original[first][0]),(v,original[first+count-1][1])]:
            assert dist(points[node],joins[k])<2.1
            points[ids[k]]=joins[k]
            info[ids[k]]=0
        for i in range(first,first+count):
            a,b,name,attr=original[i]
            edges[i]=(ids[u] if i==first else a,ids[v] if i==first+count-1 else b,name,attr)
    assert not anchors,anchors
    print('Академический район',len(ids),'узлов OSM',len(edges)-start,'рёбер',len(SEAMS),'стыков')
