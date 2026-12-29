"""Второй слой детализации участков. Локальная вырезка 2016 года.
Сохраняются только тип, геометрия, идентификатор и при наличии дата.
Используется для сравнения с архивом и отбора дворов периода."""
from collections import Counter
import sys
import re
import orjson
import osmium as osm
from osm09 import CACHE, xy_list, xy, inside


def category(t):
    if t.get('tunnel') or t.get('bridge') or t.get('indoor') or t.get('building') or t.get('layer','0') not in ('','0'):
        return
    road = t.get('highway')
    if road in ('service','living_street') and t.get('service','') not in ('alley','drive-through','emergency_access'):
        if not t.get('name'):
            return 'access'
    if road in ('path','footway','steps','pedestrian') and t.get('area')!='yes':
        return 'track' if road=='path' or t.get('surface') in ('sand','ground','unpaved','dirt') else 'path'
    if t.get('amenity')=='parking' and t.get('parking','surface') in ('surface','street_side'):
        return 'parking'
    if t.get('leisure') in ('pitch','playground'):
        return t.get('leisure')
    if t.get('leisure') in ('garden','park') or t.get('natural') in ('wood','scrub') or t.get('landuse')=='forest':
        return 'grove'
    if t.get('landuse') in ('grass','meadow','village_green') or t.get('natural') in ('grass','meadow'):
        return 'lawn'


def collect(path):
    kinds=Counter()
    nodes=Counter()
    with (CACHE/'grounds-2016.ndjson').open('wb') as out:
        data=(osm.FileProcessor(path).with_locations('sparse_mem_array')
            .with_filter(osm.filter.EntityFilter(osm.osm.WAY|osm.osm.NODE))
            .with_filter(osm.filter.KeyFilter('highway','amenity','leisure','landuse','natural')))
        for o in data:
            if o.is_node():
                if o.tags.get('natural')!='tree':continue
                kind='tree'
                first=o.location
            else:
                if len(o.nodes)<2:continue
                first=o.nodes[0].location
            if not first.valid() or not (55.47<first.lat<56.06 and 37.08<first.lon<38.02):continue
            if o.is_way():
                kind=category(o.tags)
                if not kind:continue
                if kind not in ('access','path','track') and not o.is_closed():continue
                if any(not n.location.valid() for n in o.nodes):continue
                pts=xy_list([(n.lon,n.lat) for n in o.nodes])
            else:pts=[xy(first.lon,first.lat)]
            if not inside(*pts[0]):continue
            dt=re.match(r'(\d{4})',o.tags.get('start_date',''))
            if dt and int(dt[1])>2009:continue
            out.write(orjson.dumps([o.id,kind,pts],option=orjson.OPT_APPEND_NEWLINE))
            kinds[kind]+=1
            nodes[kind]+=len(pts)
    print(kinds)
    print(nodes)


if __name__=='__main__':
    collect(sys.argv[1])
