"""Блоки застройки, зелень и береговая линия. Запуск после извлечения .osm.

Архив и дополнения хранятся отдельно. В архивном слое остаются улицы, пути,
остановки, исторические здания и границы озеленения и воды. Дополнительный
слой даёт контуры домов без пересечения с архивными контурами и дорогами.
"""
import math
import sys
from pathlib import Path
from collections import defaultdict, Counter
import re
import numpy as np
import orjson
import shapely as shp
from shapely import Polygon, LineString, STRtree, MultiLineString, Point
from shapely.ops import polygonize
from osm09 import load, inside, OUT, CACHE, BOUNDS, CHUNK, CELL, xy_list, pack
from roads import road_attributes, TUNNEL, BRIDGE


def numbers(s):
    m = re.match(r'\s*(\d+(?:[.,]\d+)?)', str(s))
    return float(m[1].replace(',','.')) if m else 0


def exterior(p):
    return list(p.exterior.coords)[:-1]


def parts(p, kind=Polygon):
    if p.is_empty:
        return
    if isinstance(p,kind):
        yield p
    if hasattr(p,'geoms'):
        for g in p.geoms:
            yield from parts(g,kind)


def box_shape(coords):
    if len(coords)<4 or coords[0]!=coords[-1]:
        return
    p=Polygon(coords)
    if not p.is_valid:
        p = p.buffer(0)
    if p.is_empty or p.area<2:
        return
    return p


def rings(p):
    """Разбить сложную фигуру по прямым через её внутренние кольца."""
    if not p.interiors:
        yield p
        return
    x0,z0,x1,z1=p.bounds
    x, _ = p.interiors[0].coords[0]
    for b in [(x0,z0,x,z1),(x,z0,x1,z1)]:
        for piece in parts(p.intersection(shp.box(*b))):
            if len(piece.interiors)<len(p.interiors):
                yield from rings(piece)
            else:
                yield piece


# Код типа согласован с src/world/tiles.ts.
HOUSE, PARK, WATER, GRASS, WORKS, PAVING, RAIL, TRAM, PATH, WALL, PITCH, LOT, TREE, STOP, METRO, KIOSK, YARD = range(17)
TYPES = ['дома','парки','водоёмы','зелень','промзоны','площади','поезда','трамваи',
         'дорожки','стены','стадионы','стоянки','деревья','остановки','метро','киоски','дворовая обстановка']


def stop_name(t):
    return ' '.join((t.get('name:ru') or t.get('name') or '').replace('|',' ').split()) or 0


def form(t):
    if t.get('waterway') == 'riverbank' or t.get('natural') == 'water' or t.get('landuse') in ('reservoir','basin'):
        return WATER
    if t.get('natural') in ('wood','scrub','forest') or t.get('leisure') in ('garden','park','nature_reserve') or t.get('landuse') in ('forest','recreation_ground','cemetery'):
        return PARK
    if t.get('landuse') in ('grass','meadow','village_green','allotments') or t.get('natural') in ('grass','meadow'):
        return GRASS
    if t.get('landuse') in ('industrial','railway','construction','garages'):
        return WORKS
    if t.get('leisure') == 'pitch':
        return PITCH
    if t.get('amenity') == 'parking':
        return LOT
    if t.get('highway') in ('pedestrian','footway') and t.get('area')=='yes' or t.get('place')=='square':
        return PAVING


def building(p,t,seed):
    """Высота по OSM или повторяемая оценка по типу, удалённости и площади."""
    x,z = p.centroid.coords[0]
    d = math.hypot(x,z)
    a = p.area
    tag=t.get('building','yes').lower()
    h=numbers(t.get('height',0))
    n=numbers(t.get('building:levels',0))
    # 0 старый центр, 1 сталинки, 2 кирпич, 3 панели, 4 промышленность,
    # 5 малоэтажные, 6 офисы, 7 гаражи
    if tag in ('garage','garages','garage_boxes','shed','service','kiosk') or a<52:
        mode = 7
    elif tag in ('industrial','warehouse','hangar','manufacture','storage_tank') or (a>3500 and d>7200 and n<=2):
        mode = 4
    elif tag in ('house','detached','hut') or a<195 and d>5000 and n<3:
        mode = 5
    elif tag in ('office','commercial','retail','supermarket') or a>3500 and seed%5==1:
        mode = 6
    elif d < 3000:
        mode = 0 if seed%4 else 1
    elif d < 6100:
        mode = (1,1,1,2,2,3,0)[seed%7]
    else:
        mode = 3 if seed%3 or n>=9 else 2
    if not n and not h:
        options = [(2,3,3,4,4,5,5,6),(4,5,5,6,7,8,8),(3,4,5,5,7,9,9),
                   (5,5,9,9,9,12,12,14,16),(1,2,2,3),(1,1,1,2),(4,5,6,7,8,9,12),(1,)]
        choices=options[mode]
        n=choices[(seed//23)%len(choices)]
        if a<130:
            n=min(n,2)
        elif a<270:
            n=min(n,4)
        if tag in ('kindergarten','school','hospital'):
            n=min(n,3)
    if not (2 <= h <= 480):
        h=min(150,max(2.7,n*(3.65,3.55,3.05,2.95,4.7,3.1,3.6,2.7)[mode]+.65))
    return mode,round(h*10)


class Store:
    def __init__(self,layer):
        self.layer=layer
        self.tiles=defaultdict(list)
        self.count=Counter()

    def add(self,k,style,h,seed,points,center=None):
        x,z=center or points[0]
        if not inside(x,z, 90):
            return
        i,j=math.floor(x/CHUNK),math.floor(z/CHUNK)
        previous_x,previous_z=i*CHUNK*10,j*CHUNK*10
        raw=[k,style,h,seed%65536]
        for x,z in points:
            a,b=round(x*10),round(z*10)
            dx,dz=a-previous_x,b-previous_z
            if len(raw)==4 or dx or dz:
                raw.extend((dx,dz))
            previous_x,previous_z=a,b
        if k<=LOT and len(raw)<(8 if k in (RAIL, TRAM, PATH, WALL) else 10):
            return
        self.tiles[i,j].append(raw)
        self.count[TYPES[k]] += 1

    def polygon(self,k,p,seed,style=0):
        for poly in parts(p.simplify(.35 if k!=WATER else .22)):
            x0,z0,x1,z1 = poly.bounds
            if x1-x0<=240 and z1-z0<=240 and not poly.interiors:
                self.add(k,style,0,seed,exterior(poly),((x0+x1)/2,(z0+z1)/2))
                continue
            block=256
            for i in range(math.floor(max(x0,BOUNDS[0])/block),math.floor(min(x1,BOUNDS[2])/block)+1):
                for j in range(math.floor(max(z0,BOUNDS[1])/block),math.floor(min(z1,BOUNDS[3])/block)+1):
                    cropped=shp.clip_by_rect(poly,i*block,j*block,(i+1)*block,(j+1)*block)
                    if not cropped.is_valid:
                        cropped=cropped.buffer(0)
                    for sub in parts(cropped):
                        for cut in rings(sub):
                            if cut.area>2:
                                self.add(k,style,0,seed,exterior(cut),((i+.5)*block,(j+.5)*block))

    def line(self,k,pts,seed,style,*,width_dm=0):
        if len(pts)<2:
            return
        current=[pts[0]]
        for x,z in pts[1:]:
            a,b=current[-1]
            n=max(1,math.ceil(math.hypot(x-a,z-b)/95))
            for j in range(1,n+1):
                v=(a+(x-a)*j/n,b+(z-b)*j/n)
                current.append(v)
                head=current[0]
                if math.hypot(head[0]-v[0],head[1]-v[1])>95:
                    self.add(k,style,width_dm,seed,current,((head[0]+v[0])/2,(head[1]+v[1])/2))
                    current=[v]
        if len(current)>1:
            self.add(k,style,width_dm,seed,current)

    def save(self):
        path=OUT/self.layer
        path.mkdir(exist_ok=True)
        for (i,j),rows in sorted(self.tiles.items()):
            # Соседние и однотипные контуры хорошо сжимаются при записи дельт.
            rows.sort(key=lambda r:(r[0],r[4]//1280,r[5]//1280))
            pack(path/f'{i}_{j}.bin',orjson.dumps(rows))
        for f in path.glob('*.bin'):
            if tuple(map(int,f.stem.split('_'))) not in self.tiles:
                f.unlink()
        print(self.layer,len(self.tiles),'файлов,',sum(p.stat().st_size for p in path.glob('*.bin')),'байт',dict(self.count),flush=True)


def outlines(city,base):
    lands = defaultdict(list)
    houses, details, roads = [],[],[]
    def coords(ns):
        return [city.points[i] for i in ns if i in city.points]
    excluded = set()
    for rel,(t,refs) in city.relations.items():
        lines=[(r,k,coords(city.ways[k][1])) for r,k in refs if k in city.ways]
        k=form(t)
        if rel == 102269:
            border=[[[round(x),round(z)] for x,z in pts] for r,w,pts in lines]
            pack(OUT/'border.bin',orjson.dumps(border))
        if k is None or t.get('type')!='multipolygon':
            continue
        rings_by_role=[]
        for inner in (False,True):
            shapes=list(polygonize([LineString(pts) for r,w,pts in lines if (r=='inner')==inner and len(pts)>1]))
            rings_by_role.append(shp.union_all(shapes))
        if not rings_by_role[0].is_empty:
            area=rings_by_role[0].difference(rings_by_role[1])
            lands[k].append(area)
            excluded.update(w for r,w,_ in lines if r!='inner')

    from current_rail import REPLACED,align as align_rail
    rail={}
    trams=[]
    for i,(t,ns) in city.ways.items():
        pts=coords(ns)
        if len(pts)<2:
            continue
        b=t.get('building','no').lower() not in ('no','false','construction','remains','roof')
        k=form(t)
        if b or k is not None and i not in excluded:
            p=box_shape(pts)
            if p is not None:
                if b:
                    for part in parts(p):
                        if part.area>=15 and inside(*part.centroid.coords[0],150):
                            houses.append(part)
                            details.append((i,t))
                elif k is not None and k in (PARK, WATER, GRASS):
                    lands[k].append(p)
                elif k is not None:
                    base.polygon(k,p,i)
        if t.get('railway') in ('rail','siding','tram','light_rail') and 'tunnel' not in t:
            if t['railway']=='tram':trams.append((i,t,pts))
            elif i in REPLACED:rail[i]=pts
            else:base.line(RAIL,pts,i,0)
        if t.get('highway') in ('footway','path','cycleway','steps','bridleway') and t.get('area')!='yes' and 'tunnel' not in t:
            base.line(PATH,pts,i,1 if t['highway']=='footway' else 0)
        if t.get('barrier')=='city_wall' or t.get('man_made')=='city_wall':
            base.line(WALL,pts,i,0)
            print('Стена',i,pts)
        attr=road_attributes(t)
        if attr and not attr[1] & TUNNEL and (attr[1]&15)<10:
            roads.append(LineString(pts))
    for oid,pts in align_rail(rail):base.line(RAIL,pts,oid,0)
    from current_tram import align
    for oid,_,pts in align(trams):base.line(TRAM,pts,oid,0)
    for k,t in city.poi.items():
        p=city.points.get(k)
        if not p: continue
        if t.get('railway')=='subway_entrance':
            base.add(METRO,0,0,k,[p])
        elif t.get('highway')=='bus_stop' or t.get('railway')=='tram_stop':
            # Для остановки вместо номера варианта сохраняем название на дату карты.
            base.add(STOP,stop_name(t),0,k,[p])
        elif t.get('shop') in ('kiosk','florist','newsagent'):
            base.add(KIOSK,int(t['shop']=='florist'),0,k,[p])
        elif t.get('natural')=='tree':
            base.add(TREE,0,0,k,[p])
    return lands,houses,details,roads


def write_homes(store,houses,details,road_index):
    blocked=0
    kept=[]
    for p,(i,t) in zip(houses,details):
        if p.area<15 or p.area>220000 or p.is_empty:
            continue
        if len(road_index.query(p,predicate='intersects')):
            # На старой схеме оси улиц иногда задевали углы зданий.
            cut=p.difference(shp.union_all([road_index.geometries[j].buffer(3.2) for j in road_index.query(p,predicate='intersects')]))
            p=max(parts(cut),key=lambda poly:poly.area,default=None)
            if p is None or p.area<28:
                blocked+=1
                continue
        mode,h=building(p,t,i)
        p=p.simplify(.24)
        store.add(HOUSE,mode,h,i,exterior(p),p.centroid.coords[0])
        kept.append(p)
    print('Снято перекрытий дороги:',blocked,flush=True)
    return kept


def archive(city):
    base=Store('archive')
    lands,houses,details,roads=outlines(city,base)
    print('В архиве',len(houses),'домов',len(roads),'улиц',flush=True)
    for k,polygons in lands.items():
        for i,p in enumerate(polygons):
            base.polygon(k,p,i)
    road_index=STRtree(roads)
    kept=write_homes(base,houses,details,road_index)
    base.save()
    return base,lands,STRtree(kept),road_index


def fill(archive_index,road_index):
    store=Store('infill')
    batch=[]
    def emit():
        homes, details=[],[]
        for i,t,coords in batch:
            if len(coords)<4:
                continue
            if not inside(*xy_list([coords[0],coords[1]])[0],200): continue
            p=box_shape(xy_list(coords))
            if p is None or p.area<28: continue
            for part in parts(p):
                if part.area<28: continue
                homes.append(part)
                details.append((i,t))
        if not homes: return
        # Не дублируем ни один дом 2009 года. Вырезка позднее съёмки
        # не меняет ни дорожный граф, ни расположение архивных контуров.
        idx=np.ones(len(homes),dtype=bool)
        hits=archive_index.query(homes,predicate='intersects')
        if hits.shape[1]:
            areas=shp.area(shp.intersection(np.take(homes,hits[0]),archive_index.geometries.take(hits[1])))
            idx[hits[0,areas>2]]=False
        idx[road_index.query(homes,predicate='dwithin',distance=1.6)[0]]=False
        for j in np.nonzero(idx)[0]:
            p=homes[j].simplify(.4)
            i,t=details[j]
            if p.area>175000: continue
            mode,h=building(p,t,i)
            store.add(HOUSE,mode,h,i,exterior(p),p.centroid.coords[0])
    with (CACHE/'inventory.ndjson').open('rb') as data:
        for row in data:
            k,i,t,coords=orjson.loads(row)
            if k!='home': continue
            batch.append((i,t,coords))
            if len(batch)>=4000:
                emit()
                batch.clear()
    emit()
    store.save()
    return store


def overview(lands):
    shapes=[]
    for k in (PARK,WATER):
        for poly in lands[k]:
            if poly.area < (50000 if k==PARK else 3200):
                continue
            for p in parts(poly.simplify(12 if k==PARK else 4)):
                shapes.append([k,*[round(d) for c in exterior(p) for d in c]])
    pack(OUT/'terrain.bin',orjson.dumps(shapes))


def build():
    base,lands,houses,roads=archive(load())
    overview(lands)
    extra=fill(houses,roads) if '--archive-only' not in sys.argv else Store('infill')
    data={'version':1,'chunk':CHUNK,'bounds':BOUNDS,'layers':{}}
    for store in [base,extra]:
        data['layers'][store.layer]={'count':store.count,'files':sorted(f'{i}_{j}' for i,j in store.tiles)}
    (OUT/'catalog.json').write_bytes(orjson.dumps(data,option=orjson.OPT_INDENT_2))


if __name__ == '__main__':
    build()
