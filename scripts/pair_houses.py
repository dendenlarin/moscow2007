"""Сопоставление корпусов. Линии 2009 и 2016 годов остаются неизменными.

На входе готовые блоки карты и инвентаризации OSM. Подбор по площади
пересечения обеих фигур. Центр ближайшего объекта совпадением не считается.
Кэш для независимой проверки адресов и настройки художественных решений.
"""
from collections import Counter
import gzip
import struct
import numpy as np
import orjson
import shapely as shp
from shapely import Polygon, STRtree, LineString
from shapely.ops import polygonize
from osm09 import OUT, CACHE, CHUNK, inside, xy, xy_list
from scenery import parts, exterior
from inventory import candidates
from roads import TUNNEL
from house_keys import dated, full, register

SOURCES = ((2009,'old'),(2016,'inventory'),(2026,'recent'))
LAYERS = ('archive','infill')
MATCHES = CACHE/'matches.ndjson'
EXTRAS = CACHE/'additions.ndjson'


def road_index():
    data = gzip.decompress((OUT/'roads.bin').read_bytes())
    off = struct.unpack_from('<I',data)[0]+4
    meta = orjson.loads(data[4:off])
    n = meta['nodes']
    points = np.frombuffer(data,'<i4',2*n,off).reshape(-1,2)/10
    edges = np.frombuffer(data, [('a','<u4'),('b','<u4'),('name','<u2'),('attr','<u2')],
                          meta['edges'],off+10*n+2*(n%2))
    seg = edges[((edges['attr'] & TUNNEL)==0) & ((edges['attr']&15)<10)]
    return STRtree(shp.linestrings(np.stack((points[seg['a']],points[seg['b']]),axis=1)))


def border():
    lines = orjson.loads(gzip.decompress((OUT/'border.bin').read_bytes()))
    city = shp.union_all(list(polygonize(LineString(x) for x in lines)))
    assert 1050 < city.area/1e6 < 1130
    shp.prepare(city)
    return city


def decoded(layer):
    for path in sorted((OUT/layer).glob('*.bin')):
        ox, oz = (int(t)*CHUNK*10 for t in path.stem.split('_'))
        for i,row in enumerate(orjson.loads(gzip.decompress(path.read_bytes()))):
            if row[0] != 0:
                break
            x,z = ox,oz
            pts = []
            for j in range(4,len(row),2):
                x+=row[j]
                z+=row[j+1]
                pts.append((x/10,z/10))
            p = Polygon(pts)
            if not p.is_valid:
                p = max(parts(p.buffer(0)),key=lambda g:g.area)
            yield [path.stem,i,row[3],row[1],row[2]],p


def read_houses(path):
    with path.open('rb') as file:
        for line in file:
            item = orjson.loads(line)
            if item[0]!='home':
                continue
            _,num,tags,coords,*inner = item
            if len(coords)<4 or not inside(*xy(*coords[0]),350):
                continue
            p = Polygon(xy_list(coords))
            if not p.is_valid:
                p = p.buffer(0)
            for part in parts(p):
                if part.area<12 or part.area>230000:
                    continue
                holes = []
                if inner:
                    for ll in inner[0]:
                        hole = Polygon(xy_list(ll))
                        if hole.is_valid and hole.area>=20 and part.contains_properly(hole):
                            holes.append(hole)
                yield part, num, tags, holes


def trails(holes, poly):
    return [exterior(p.simplify(.28)) for p in holes if poly.contains_properly(p)]


def pair():
    regs = register()
    city = border()
    graphs = road_index()
    old = CACHE/'old.ndjson'
    if not old.exists():
        with old.with_suffix('.next').open('wb') as file:
            for src in candidates(CACHE/'moscow-091230.osm'):
                if src[0]=='home':
                    file.write(orjson.dumps(src,option=orjson.OPT_APPEND_NEWLINE))
        old.with_suffix('.next').replace(old)
    keys,polys = [],[]
    for layer,name in enumerate(LAYERS):
        for record,p in decoded(name):
            keys.append([layer,*record])
            polys.append(p)
    index = STRtree(polys)
    cen = shp.get_coordinates(shp.centroid(index.geometries))
    in_moscow = shp.contains_xy(city,cen[:,0],cen[:,1])
    groups = [{} for _ in keys]
    additions = []
    stats = Counter()
    print(len(polys),'исходных зданий,',int(sum(in_moscow)),'в границе Москвы',flush=True)

    def visit(batch, year):
        query = np.asarray([o[0] for o in batch])
        ids, homes = index.query(query, predicate='intersects')
        intersects = shp.area(shp.intersection(query.take(ids),index.geometries.take(homes)))
        covered = np.zeros(len(query),dtype=bool)
        covered[ids[intersects>2]]=True
        share = intersects / np.maximum(shp.area(query.take(ids)),shp.area(index.geometries.take(homes)))
        for k in np.nonzero(share>.36)[0]:
            j = homes[k]
            layer,_,_,seed,_,_ = keys[j]
            i = ids[k]
            p,num,t,holes = batch[i]
            same_layer = year==SOURCES[layer][0] and num>=0 and num%65536==seed
            if not same_layer and (year==2009 and layer==1 or share[k]<.737):
                continue
            old = groups[j].get(year)
            value = float(share[k]) + int(same_layer)*2
            if old and old[0]>=value:
                continue
            groups[j][year] = (value, num, t, trails(holes,polys[j]))
        eligible = []
        for i in np.nonzero(~covered)[0]:
            p,num,t,holes = batch[i]
            if year!=2026 and num>0:
                continue
            if not (28<=p.area<150000):
                continue
            x,z=p.centroid.coords[0]
            if not inside(x,z):
                continue
            known = dated(t)
            municipal = bool(shp.contains_xy(city,x,z))
            city_year = regs.get(full(t),(0,0))[0] if municipal else 0
            if max(known,city_year)>2009:
                continue
            if year==2026 and not (known or city_year):
                continue
            if len(graphs.query(p,predicate='dwithin',distance=1.65)):
                continue
            eligible.append([p,year,num,t,holes,municipal])
        additions.extend(eligible)
        stats[year]+=len(batch)

    for year,name in SOURCES:
        for path in [CACHE/(name+'.ndjson'),CACHE/f'courts-{year}.ndjson']:
            pending = []
            for row in read_houses(path):
                pending.append(row)
                if len(pending)>=6000:
                    visit(pending,year)
                    pending.clear()
            if pending:
                visit(pending,year)
        print(year,stats[year], 'проверено,',sum(year in g for g in groups),'совпало,',
              len(additions),'всего кандидатов на дополнение',flush=True)

    with MATCHES.with_suffix('.next').open('wb') as file:
        for i,g in enumerate(groups):
            row = [*keys[i],round(float(cen[i,0]),1),round(float(cen[i,1]),1),bool(in_moscow[i]),
                   [[year,num,t,h,round(v%2*100)] for year,(v,num,t,h) in g.items()]]
            file.write(orjson.dumps(row,option=orjson.OPT_APPEND_NEWLINE))
    MATCHES.with_suffix('.next').replace(MATCHES)
    tree = STRtree([v[0] for v in additions])
    used=set()
    counts=Counter()
    with EXTRAS.with_suffix('.next').open('wb') as file:
        for j,(poly,year,num,t,holes,municipal) in enumerate(additions):
            if any(k in used and poly.intersection(tree.geometries[k]).area>2
                   for k in tree.query(poly,predicate='intersects')):
                continue
            poly=poly.simplify(.29)
            row = [year,num,t,exterior(poly),trails(holes,poly),municipal]
            file.write(orjson.dumps(row,option=orjson.OPT_APPEND_NEWLINE))
            counts[year]+=1
            used.add(j)
    EXTRAS.with_suffix('.next').replace(EXTRAS)
    print('Дополнительно',dict(counts))


if __name__ == '__main__':
    pair()
