"""Вырезка подробного плана Академического из регионального OSM PBF.

Обходим большой файл только при смене источника. Для следующих проходов
оставляем локальные координаты в метрах и признаки, нужные для модели.
"""
from collections import Counter
import sys
import osmium as osm
import orjson
import shapely as shp
from osm09 import CACHE,xy,xy_list
from academic import bounds
from inventory import TAGS

DEST=CACHE/'academic-current.json'
KEYS='building building:part amenity entrance highway natural landuse leisure railway barrier parking sport playground public_transport man_made shop ele tourism'.split()
KEEP=TAGS | set(KEYS) | set(('min_height building:min_level roof:height height:trunk diameter_crown '
    'leaf_type species genus surface access layer tunnel bridge indoor service parking:lane:both '
    'parking:lane:right parking:lane:left area lanes oneway location width covered footway '
    'parking_space junction construction crossing crossing:island motor_vehicle bicycle bus vehicle name:ru fence_type fence:height wall gate:type '
    'material colour barrier:height hedge height:source cutting embankment incline kerb '
    'smoothness traffic_calming brand entrance:width short_name bus_stop information').split())


def extract(path):
    area=bounds().buffer(125)
    shp.prepare(area)
    data=(osm.FileProcessor(path).with_locations('sparse_mem_array')
          .with_areas(osm.filter.KeyFilter('amenity'))
          .with_filter(osm.filter.EntityFilter(osm.osm.NODE|osm.osm.WAY|osm.osm.AREA))
          .with_filter(osm.filter.KeyFilter(*KEYS)))
    nodes=[]
    ways=[]
    refs={}
    for o in data:
        if o.is_area():
            if o.from_way() or o.tags.get('amenity') not in ('school','college','kindergarten'):continue
            for outer in o.outer_rings():
                loc=outer[0].location
                if not loc.valid() or not (55.66<loc.lat<55.724 and 37.531<loc.lon<37.615):continue
                pts=xy_list([(n.lon,n.lat) for n in outer])
                if not area.intersects(shp.LineString(pts)):continue
                tags={k:v for k,v in o.tags if k in KEEP}
                if 'building' not in tags:ways.append([-o.orig_id(),tags,pts])
            continue
        if o.is_way() and len(o.nodes)<2:continue
        loc=o.location if o.is_node() else o.nodes[0].location
        if not loc.valid() or not (55.66<loc.lat<55.724 and 37.531<loc.lon<37.615):continue
        t={k:v for k,v in o.tags if k in KEEP}
        if o.is_node():
            x,z=xy(loc.lon,loc.lat)
            if shp.contains_xy(area,x,z):nodes.append([o.id,x,z,t])
        else:
            if any(not n.location.valid() for n in o.nodes):continue
            pts=xy_list([(n.lon,n.lat) for n in o.nodes])
            if area.intersects(shp.LineString(pts)):
                ways.append([o.id,t,pts])
                if t.get('highway'):refs[str(o.id)]=[n.ref for n in o.nodes]
    # Составные контуры из того же файла, включая внутренние дворы.
    for row in (CACHE/'courts-2026.ndjson').open('rb'):
        _,oid,t,loop,holes=orjson.loads(row)
        lon,lat=loop[0]
        if not (55.66<lat<55.724 and 37.531<lon<37.615):continue
        pts=xy_list(loop)
        if area.intersects(shp.LineString(pts)):
            ways.append([oid,t,pts,[xy_list(h) for h in holes]])
    data={'nodes':nodes,'ways':ways,'refs':refs}
    DEST.write_bytes(orjson.dumps(data))
    print(len(nodes),'точек',len(ways),'линий')
    print(Counter(t.get('highway') for _,t,*_ in ways if t.get('highway')))
    print(Counter(k for _,_,_,t in nodes for k in t if k in KEYS))


def current():
    return orjson.loads(DEST.read_bytes())


def load():
    items=[]
    for oid,x,z,t in current()['nodes']:
        kind=t.get('amenity')
        if t.get('entrance') in ('staircase','main','yes','home','residential'):kind='door'
        elif t.get('highway')=='street_lamp':kind='lamp'
        elif kind not in ('bench','waste_disposal','waste_basket'):continue
        items.append((kind,oid,x,z))
    return items


if __name__=='__main__':extract(sys.argv[1])
