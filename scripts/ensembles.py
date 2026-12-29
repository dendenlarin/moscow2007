"""Наружные контуры для индивидуальных ансамблей. Связываем коллизии
и отрисовку в фоновом потоке одной геометрией без поиска по центроиду."""
from pathlib import Path
import sys
import orjson
import osmium as osm
from shapely import Polygon
from osm09 import CACHE,xy_list
from scenery import exterior


# Источник геометрии, номер, верхняя отметка модели, год, этажность.
# Для ансамбля без подтверждения даты/этажности поля остаются пустыми.
CORE={
    'arsenal':(2026,-51497,24,0,2),
    'senate':(2026,-1359233,40,1787,4),
    'fourteen':(2016,-1242400,25,0,4),
    'congress':(2026,-3031379,27,1961,0),
    'grand':(2026,-225033,47,1849,0),
    'museum':(2026,-1359335,30,0,0),
    'amusement':(2026,-1359337,27,0,0),
    'chambers':(2026,-3349392,23,0,0),
    'garden':(2026,-3427788,21,0,0),
    'gallery':(2026,-3349391,15,0,0),
    'patriarch':(2026,-1359248,19,0,0),
    'twelve':(2026,-1359249,34,0,0),
    'assumption':(2026,-3028585,45,1479,0),
    'archangel':(2026,-1359243,40,1508,0),
    'annunciation':(2026,-1359251,36,1489,0),
    'belfry':(2026,-1359278,55,0,0),
    'ivan':(2026,-1359281,81,0,0),
}
OUTLINE=Path('src/models/sights/cathedral-plans.json')


def legacy(source):
    # На 1 января 2016-го это уже was:building. Старый way 28224119
    # остаётся частью внешней границы, к нему присоединены ещё три.
    stream=(osm.FileProcessor(source)
            .with_locations("sparse_mem_array")
            .with_areas(osm.filter.KeyFilter("was:building"))
            .with_filter(osm.filter.EntityFilter(osm.osm.AREA)))
    for area in stream:
        if area.from_way() or area.orig_id()!=1242400:continue
        rings=list(area.outer_rings())
        assert len(rings)==1
        p=rings[0]
        holes=[[(n.lon,n.lat) for n in r] for r in area.inner_rings(p)]
        print('Внутренние кольца 14-го корпуса',len(holes),area.tags.get('height'))
        assert len(holes)==2 and area.tags.get("height")=='25'
        return [(n.lon,n.lat) for n in p],holes
    raise ValueError('Не найден план 14-го корпуса')


def build(source):
    data={'fourteen':legacy(source)}
    ids={record[1]:k for k,record in CORE.items() if record[0]==2026}
    for line in (CACHE/'courts-2026.ndjson').open('rb'):
        _,oid,_,points,holes=orjson.loads(line)
        if oid in ids:data[ids[oid]]=(points,holes)
    assert CORE.keys()==data.keys(), CORE.keys()-data.keys()
    plans={}
    for name,(year,ref,height,_,_) in CORE.items():
        pts,holes=data[name]
        p=Polygon(xy_list(pts),[xy_list(r) for r in holes])
        if not p.is_valid:p=p.buffer(0)
        assert not p.is_empty and p.geom_type=='Polygon',(name,p.geom_type)
        if name=='chambers':
            p=p.difference(Polygon(plans['grand']['p']))
        p=p.simplify(.35)
        shell=exterior(p)
        rings=[list(r.coords)[:-1] for r in p.interiors]
        rounded=lambda loop:[[round(a,1),round(b,1)] for a,b in loop]
        plans[name]={'source':year,'ref':ref,'height':height,'p':rounded(shell),
                     'holes':[rounded(r) for r in rings]}
        print(name,len(shell),len(rings),round(p.area))
    OUTLINE.write_bytes(orjson.dumps(plans)+b'\n')


def models():
    plans=orjson.loads(OUTLINE.read_bytes())
    for name,(year,ref,height,date,levels) in CORE.items():
        plan=plans[name]
        assert (year,ref,height)==(plan['source'],plan['ref'],plan['height'])
        tags={'building':'yes','height':str(height)}
        if date:tags['start_date']=str(date)
        if levels:tags['building:levels']=str(levels)
        yield [year,ref,tags,plan['p'],plan['holes'],True]


if __name__=='__main__':
    build(sys.argv[1])
