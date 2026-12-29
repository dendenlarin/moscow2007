"""Чтение локальной вырезки. В выходных данных нет метаданных редакторов OSM."""
import gzip
import struct
from collections import Counter
from pathlib import Path
import orjson
import osmium as osm
from pyproj import Proj


OUT = Path('public/map')
OUT.mkdir(parents=True, exist_ok=True)
CACHE = Path('.cache')
# Касательная плоскость WGS-84, ось Z направлена на юг. Начало в центре Москвы.
project = Proj(proj='ortho', lat_0=55.75, lon_0=37.62, ellps='WGS84')
BOUNDS = (-32768, -32768, 22528, 28672)
CHUNK = 2048
CELL = 128
HIGHWAYS = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified',
            'residential', 'living_street', 'service', 'road', 'track', 'pedestrian')


def inside(x,z, margin=0):
    return BOUNDS[0] - margin <= x <= BOUNDS[2] + margin and BOUNDS[1] - margin <= z <= BOUNDS[3] + margin


def pack(out, data):
    out.write_bytes(gzip.compress(data, compresslevel=7, mtime=0))


def with_header(meta, *data):
    info = orjson.dumps(meta)
    info += b' ' * (-len(info) % 4)
    return struct.pack('<I', len(info)) + info + b''.join(data)


def xy(lon,lat):
    x,y = project(lon,lat)
    return round(x,1),round(-y,1)


def xy_list(ll):
    xs,ys = project(*zip(*ll))
    return [(round(x,1), round(-y,1)) for x,y in zip(xs,ys)]


class Data(osm.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.points = {}
        self.poi = {}
        self.ways = {}
        self.relations = {}

    def node(self, n):
        self.points[n.id] = xy(n.lon, n.lat)
        if len(n.tags):
            self.poi[n.id] = dict(n.tags)

    def way(self, w):
        self.ways[w.id] = dict(w.tags), [n.ref for n in w.nodes]

    def relation(self, rel):
        if rel.tags.get('type') in ('multipolygon','boundary'):
            self.relations[rel.id] = dict(rel.tags), [(m.role, m.ref) for m in rel.members if m.type == 'w']


def load():
    city = Data()
    city.apply_file(str(CACHE/'moscow-091230.osm'))
    return city


if __name__ == '__main__':
    data = load()
    print(f'{len(data.points)} узлов, {len(data.ways)} линий, {len(data.relations)} отношений')
    for key in ['highway', 'building', 'natural', 'leisure', 'landuse', 'railway', 'waterway', 'barrier']:
        print(key,Counter(t[key] for t,ns in data.ways.values() if key in t).most_common(25))
    for key in ['highway','place','railway','natural']:
        print('point', key, Counter(t[key] for t in data.poi.values() if key in t).most_common(18))
    print('МКАД',Counter(t.get('name') for t,ns in data.ways.values() if 'МКАД' in t.get('name','')).most_common(20))
    print('Вода',[(t.get('name',''), t.get('natural'), t.get('waterway'), len(ns)) for t,ns in data.relations.values() if t.get('name') in ('Москва-река', 'Москва', 'Яуза') or len(ns)>25][:25])
