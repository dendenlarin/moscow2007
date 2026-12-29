"""Поправки к контурам, пропущенным или частично обрисованным в 2009-м.

Архив остаётся доступен побайтно. Замену включаем на этапе сборки игрового
блока. Выбор на Тверской по сверенным корпусам и адресам из docs/history.md.
Остальные поправки требуют документированного года, совпадения площадей и
отсутствия конфликтующих адресов. Расхождение с улицей решаем в пользу проезда.
"""
from collections import Counter
import math
import orjson
import shapely as shp
from shapely import Polygon, STRtree
from osm09 import CACHE, inside
from pair_houses import MATCHES, EXTRAS, border, road_index, decoded, LAYERS, read_houses, trails
from scenery import parts, exterior
from academic import detail, bounds
from house_keys import dated, full, register
from complexes import GROUPS,SITES,NEIGHBOURS

REVIEW = CACHE/'restored.json'
# Проверенные контуры среза OSM 2026 г., поверх соответствующих
# приближённых полигонов архивного блока -1_-1 (слой, seed).
TVERSKAYA = {
    # Длинный корпус у арки и «дом под юбкой».
    31560940: [38124], 49151821: [38123], -19186198: [],
    # Телеграф, дом правительства, корпуса у Вознесенского и Брюсова.
    -451292: [24875], -85639: [27524], 31550345: [2830,27529],
    52933353: [27527], 52933367: [],
    # Чётная сторона. Поставить на место дворы и различить корпуса.
    -2669533: [27544], -2669508: [27545],
    -2669535: [2823,19809], -2669547: [], 52933348: [], 52933350: [],
    -2669519: [24867], 31560831: [38015],
    -9569689: [24888,24889],
}


SURVEY = set(TVERSKAYA) | SITES.keys() | NEIGHBOURS
ARCADES = {
    # Большой Гнездниковский, въезд к Саввинскому подворью, Георгиевский.
    49151821: ([(-881.1,-1533.4),(-866.8,-1549.8),(-858.5,-1559.3)],4.5),
    -2669535: ([(-523.0,-1157.85),(-582.5,-1124.94)],3.34),
    -2669519: ([(-371.64,-936.07),(-427.16,-896.81)],5.65),
}


def clearance(index, p, num):
    paths = []
    for h in index.query(p,predicate='dwithin',distance=4.2):
        line = index.geometries[h]
        outside = 3.65
        if num==31560940:
            # В середине 15-го дома — проезд и две пешеходные арки.
            outside=8.6 if line.centroid.y>-1415 else 4.5
        paths.append(line.buffer(outside,quad_segs=3))
    # У этих проездов в архиве метка tunnel, поэтому их нет в общем
    # индексе открытых дорог. Продолжаем ось на несколько метров
    # до пересечения с границами фасада и двора.
    if num in ARCADES:
        axis,radius=ARCADES[num]
        paths.append(shp.LineString(axis).buffer(radius,quad_segs=3))
    return p.difference(shp.union_all(paths)) if paths else p


def restore():
    city,regs,roads=border(),register(),road_index()
    old = []
    keys = []
    for l,name in enumerate(LAYERS):
        for rec,p in decoded(name):
            keys.append([l,*rec[:3]])
            old.append(p)
    with MATCHES.open('rb') as file:
        # Известные адреса корпуса и его исходное имя в OSM (id линии).
        identities=[]
        for i,row in enumerate(file):
            v=orjson.loads(row)
            assert v[:4]==keys[i]
            versions=v[-1]
            identities.append(({n for _,n,*_ in versions},
                               {full(t) for _,_,t,_,_ in versions if all(full(t))}))
    extra = {}
    with EXTRAS.open('rb') as file:
        for row in file:
            y,i,t,c,h,m=orjson.loads(row)
            extra[i]=True
            old.append(Polygon(c))
    index=STRtree(old)
    old_sites = {g.old for g in GROUPS.values()}
    old_sites.update((0,'-1_-1',s) for lst in TVERSKAYA.values() for s in lst)
    skip={j for j,(ly,chunk,n,seed) in enumerate(keys) if (ly,chunk,seed) in old_sites}
    assert len(skip)==len(old_sites)
    assert not (SURVEY & extra.keys())
    corrections=[]
    survey=[]
    stats=Counter()
    for path in [CACHE/'recent.ndjson',CACHE/'courts-2026.ndjson']:
        for p,num,t,holes in read_houses(path):
            if num in SURVEY:
                if SITES.get(num)=='msu':
                    t['addr:street']=t['addr:place']
                survey.append((p,num,t,holes))
                continue
            if num in extra or not all(full(t)) or t.get('building') in ('garage','garages','shed','service'):
                continue
            yr=dated(t)
            municipal=regs.get(full(t),(0,0))[0]
            if not (yr or municipal) or max(yr,municipal)>2009 or p.area<65:
                continue
            x,z=p.centroid.coords[0]
            if not inside(x,z) or not shp.contains_xy(city,x,z):
                continue
            hits = []
            for j in index.query(p,predicate='intersects'):
                s=p.intersection(old[j]).area
                if s>2:
                    hits.append((s,int(j)))
            if not hits:
                continue
            overlap,j = max(hits)
            if j>=len(keys) or j in skip:
                continue
            ids,addresses = identities[j]
            addr = full(t)
            if addresses and addr not in addresses:
                continue
            score = overlap/max(p.area,old[j].area)
            if score>=.737 or score<(.53 if num in ids else .655):
                continue
            if max((size/min(old[k].area,p.area) for size,k in hits if k!=j),default=0)>.09:
                continue
            if p.centroid.distance(old[j].centroid) > min(16, math.sqrt(p.area)*.28):
                continue
            clipped = clearance(roads,p,num)
            for _,k in hits:
                if k!=j:
                    clipped=clipped.difference(old[k])
            result=max(parts(clipped),key=lambda obj:obj.area,default=None)
            if result is None or result.area<p.area*.91:
                continue
            result=result.simplify(.28)
            corrections.append([2026,num,t,exterior(result),trails(holes,result),True])
            skip.add(j)
            stats['year']+=1
    assert {v[1] for v in survey}==SURVEY, SURVEY-{v[1] for v in survey}
    for p,num,t,holes in survey:
        cropped=clearance(roads,p,num)
        # Не занять соседнюю постройку или двор, прошедшие отдельную проверку.
        for j in index.query(p,predicate='intersects'):
            if j in skip or old[j].intersection(p).area<1:
                continue
            cropped=cropped.difference(old[j])
        for shape in parts(cropped):
            # Короткий простенок справа от арки сохраняет связь с
            # угловой частью здания, выходящей на Тверской бульвар.
            if shape.area < (48 if num==49151821 else max(p.area*.1,120)):
                continue
            result=shape.simplify(.26)
            corrections.append([2026,num,t,exterior(result),trails(holes,result),True])
            place=SITES.get(num, 'Тверская' if num in TVERSKAYA else 'Порываевой')
            print(place,t.get('addr:housenumber'),round(result.area),'м²',len(holes),'дворов')
            stats[place]+=1
    present = {v[1] for v in corrections if v[1] in SURVEY}
    assert present==SURVEY, SURVEY-present
    detail(bounds(),regs,roads,keys,old,index,skip,corrections)
    REVIEW.write_bytes(orjson.dumps([[keys[j] for j in sorted(skip)],corrections]))
    print(len(skip),'уточнений',dict(stats))


if __name__ == '__main__':
    restore()
