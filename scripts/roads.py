"""Граф в метрах. Узлы соединены по ссылкам OSM, а не по пересечению линий на картинке."""
from collections import Counter, defaultdict
from road_edits import academic, sokol, decks, mayakovsky, TECHNICAL
from heapq import heappop, heappush
from math import hypot, ceil
import re, struct, sys
from osm09 import HIGHWAYS, inside, OUT, BOUNDS, load, pack, with_header

ONEWAY = 1 << 8
BRIDGE = 1 << 9
TUNNEL = 1 << 10
LINK = 1 << 11
CIRCLE = 1 << 12
NO_TRAFFIC = 1 << 13
TRAM = 1 << 14
PAVED = 1 << 15


def road_attributes(t):
    highway = t.get('highway', '')
    link = highway.endswith('_link')
    key = highway.removesuffix('_link')
    if key not in HIGHWAYS or t.get('area') == 'yes' or key in ('pedestrian','track') and t.get('surface') in ('ground','dirt'):
        return None
    kind = HIGHWAYS.index(key)
    circle = t.get('junction') == 'roundabout'
    one = t.get('oneway') in ('yes','1','true','-1') or (circle or key == 'motorway') and t.get('oneway') not in ('no','0')
    bridge = t.get('bridge','no') != 'no'
    tunnel = t.get('tunnel','no') != 'no' and not bridge
    if key == 'pedestrian' and (bridge or tunnel):
        return None
    name = t.get('name:ru') or t.get('name') or t.get('ref', '')
    if 'МКАД' in name and not link and key in ('motorway','trunk'):
        name = 'МКАД'
    if link:
        lanes = 1 if one else 2
    elif name == 'МКАД':
        lanes = 5 if one else 10
    elif one and name in ('Тверская улица','1-я Тверская-Ямская улица','улица Новый Арбат',
            'Кутузовский проспект','Ленинский проспект','Ленинградский проспект',
            'проспект Мира','Волгоградский проспект','проспект Вернадского',
            'Садовая-Кудринская улица','Зубовский бульвар','Новый Арбат'):
        lanes = 4
    else:
        lanes = ([4,3,3,2,2,1,1,1,1,1,1,1] if one else
                 [6,6,6,4,2,2,2,2,1,2,1,2])[kind]
    if m := re.match(r'\d+', t.get('lanes','')):
        raw = int(m[0])
        if 1 <= raw <= 12:
            lanes = raw
    if kind <= 6 and not one and not link:
        lanes = max(2, lanes)
    if kind == 8 and t.get('service') in ('parking_aisle','driveway'):
        lanes = 1
    quiet = kind >= 7 and kind != 9 or t.get('access') in ('private','no','restricted') or t.get('motor_vehicle') == 'no'
    attr = (kind | (lanes << 4) | ONEWAY * one | BRIDGE * bridge | TUNNEL * tunnel |
            LINK * link | CIRCLE * circle | NO_TRAFFIC * quiet |
            TRAM * (t.get('railway') == 'tram') | PAVED * (t.get('surface') in ('paving_stones','cobblestone')))
    return name, attr


def heights(points, edges):
    """Плавные пандусы с нулевой высотой у концов моста и на примыкающих улицах."""
    flat = set()
    elevated = defaultdict(list)
    for a,b,n,flags in edges:
        if flags & BRIDGE:
            length = hypot(points[a][0]-points[b][0], points[a][1]-points[b][1])
            elevated[a].append((b,length))
            elevated[b].append((a,length))
        else:
            flat.add(a)
            flat.add(b)
    result = [0]*len(points)
    q = []
    for i,adj in elevated.items():
        if i in flat or len(adj) == 1:
            heappush(q, (0,i))
        else:
            result[i] = 54
    while q:
        d,node = heappop(q)
        if result[node] < d:
            continue
        for other,dist in elevated[node]:
            v = d + round(dist*1.1)
            if result[other] > v:
                result[other] = v
                heappush(q, (v,other))
    return result


def build(city,current=False):
    points, index, info, segments = [], {}, [], []
    labels = {'':0}
    seen = set()
    length_by_type = Counter()
    road_sources = []
    layers = []
    def node(key, pos):
        if key is not None and key in index:
            return index[key]
        i = len(points)
        if key is not None:
            index[key] = i
        points.append(pos)
        value = city.poi.get(key,{}).get('highway','')
        info.append(1 if value == 'traffic_signals' else 2 if value == 'crossing' else 0)
        return i

    for way_id,(tags,refs) in city.ways.items():
        road = road_attributes(tags)
        if not road:
            continue
        label, attr = road
        if way_id == 38578612:
            attr = attr & ~15 | TECHNICAL | NO_TRAFFIC
        start = len(segments)
        if tags.get('oneway') == '-1':
            refs = refs[::-1]
        for r1,r2 in zip(refs,refs[1:]):
            p,q = city.points.get(r1), city.points.get(r2)
            if not p or not q or not inside(*p) or not inside(*q):
                continue
            x0,z0 = p
            x1,z1 = q
            dist = hypot(x1-x0,z1-z0)
            if dist < .1 or (r1,r2) in seen or (r2,r1) in seen:
                continue
            seen.add((r1,r2))
            name = labels.setdefault(label,len(labels))
            length_by_type[HIGHWAYS[attr&15] if attr&15 != TECHNICAL else "technical"] += dist
            if label == 'МКАД':
                length_by_type['МКАД'] += dist
            a = node(r1,p)
            # У длинных прямых также есть точки для вычисления трафика и подгрузки.
            parts = ceil(dist / (23 if attr & BRIDGE else 54))
            for j in range(1,parts+1):
                b = node(r2,q) if j==parts else node(None,(x0+(x1-x0)*j/parts,z0+(z1-z0)*j/parts))
                segments.append((a,b,name,attr))
                a = b
        if start < len(segments):
            road_sources.append((way_id,start,len(segments)-start))
            layer=tags.get('layer','0')
            if re.fullmatch(r'-?\d+',layer) and abs(int(layer))>1 and attr&(BRIDGE|TUNNEL):
                layers.append((start,len(segments)-start,int(layer)))
    sokol(points,segments,road_sources)
    academic(points,segments,road_sources)
    decks(points,segments,road_sources,layers,BRIDGE,TUNNEL)
    mayakovsky(points,info,segments,road_sources)
    if current:
        from current_roads import replace_streets
        replace_streets(points,info,segments,labels,road_sources,road_attributes)
        length_by_type.clear()
        for a,b,n,attr in segments:
            kind=attr&15
            if kind==TECHNICAL:continue
            d=hypot(points[a][0]-points[b][0],points[a][1]-points[b][1])
            length_by_type[HIGHWAYS[kind]]+=d
            if n==labels.get('МКАД'):length_by_type['МКАД']+=d
    y = heights(points,segments)
    assert len(labels)<65536
    coords = b''.join(struct.pack('<ii', round(x*10),round(z*10)) for x,z in points)
    extra = b''.join(struct.pack('<BB',flag,h) for flag,h in zip(info,y)) + b'\0\0' * (len(points)%2)
    edges = b''.join(struct.pack('<IIHH', *s) for s in segments)
    stats = {k:round(v/1000,3) for k,v in length_by_type.items()}
    meta = dict(version=1,nodes=len(points),edges=len(segments),ways=len({w for w,_,_ in road_sources}),
                names=list(labels),bounds=BOUNDS,km=stats,layers=layers)
    pack(OUT/'roads.bin',with_header(meta,coords,extra,edges))
    # Сопоставление индексов игры с исходными линиями OSM хранится отдельно от игры.
    import orjson
    pack(OUT/'sources.bin',orjson.dumps(road_sources))
    print(len(points),'точек,',len(segments),'рёбер,',len(labels),'названий.',stats)
    print('Граф занимает', (OUT/'roads.bin').stat().st_size, 'байт')
    return points,segments


if __name__ == '__main__':
    build(load(),current='--current' in sys.argv)
