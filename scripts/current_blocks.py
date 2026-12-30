"""Современные кварталы Академического. На этапе подготовки карты
используем наружные стены и внутренние дворы из одного среза. Совпадающие
записи предыдущих срезов нужны только для пропущенных характеристик.
"""
import math
from collections import defaultdict
import orjson
from shapely.affinity import translate
from osm09 import CACHE,xy_list
from link_ages import address_fields,EXACT
import shapely as shp
from academic import bounds,BRICK,PANEL,PYRAMID,WINGS
from academic_items import current
from house_keys import dated, full,key
from scenery import exterior


# Те же биты в src/world/houses.ts. Назначение не зависит от высоты,
# возраста, цвета фасада или от того, сохранился ли адрес в реестре.
GARAGE,SCHOOL,NURSERY,COLLEGE,RETAIL,SKYBRIDGE=(1<<i for i in range(16,22))
EDUCATION={'school':SCHOOL,'kindergarten':NURSERY,'college':COLLEGE}


def open_below(row):
    # У АЗС 99234498 контур задаёт кровлю. Колонки и кассу учитывает
    # src/world/academic-fuel.ts, а проезд 314797474 проходит между ними.
    if row[7]&SKYBRIDGE:return True
    return row[2]==99234498%65536 and row[12]=='проспект 60-летия Октября' and row[13]=='19А'


def purpose(t):
    kind=t.get('building')
    # Галереи над проездами между корпусами на Вавилова, 21 и 23.
    if kind=='bridge':return SKYBRIDGE
    if kind in ('garage','garages','garage_boxes','parking') or t.get('parking')=='multi-storey':
        return GARAGE
    if kind in EDUCATION:return EDUCATION[kind]
    if t.get('amenity') in EDUCATION:return EDUCATION[t['amenity']]
    if kind in ('retail','shop'):return RETAIL
    return 0


def outlines():
    area=bounds()
    shp.prepare(area)
    records=[]
    data=current()
    ways=data['ways']
    # У Вавилова, 27 два внешних кольца одного отношения. Только
    # меньшее включает узел частного въезда в подземную стоянку.
    parking_entry=next(([x,z] for n,x,z,_ in data['nodes'] if n==10562995707),None)
    corners={k:shp.Polygon(pts) for k,_,pts,*_ in ways if k in WINGS}
    # У части школ и гаражных кооперативов подписан только земельный
    # участок. Хозяйственные пристройки и подстанции оставляем в покое.
    sites=[(shp.Polygon(s),t.get('amenity') or 'garages') for _,t,s,*_ in ways
           if s[0]==s[-1] and not t.get('building') and
           (t.get('amenity') in EDUCATION or t.get('landuse')=='garages')]
    for oid,t,loop,*rest in ways:
        if t.get('man_made')=='storage_tank':t={**t,'building':'storage_tank'}
        if oid==-15328274 and parking_entry in loop:
            t={**t,'building':'parking'}
            t.pop('building:flats',None)
        # На полигоне школы оказалась и соседняя контора, Гримау, 6.
        if oid==52879922:t={**t,'building':'office'}
        if oid in (230509282,230509286,230509287):t={**t,'building':'garages'}
        if oid in (785110851,785110853,387675279):t={**t,'building':'industrial'}
        kind=t.get('building')
        if not kind or kind in ('no','roof','proposed','construction','ruins','underground'):continue
        if t.get('location')=='underground' or t.get('layer')=='-1' or loop[0]!=loop[-1]:continue
        p=shp.Polygon(loop,rest[0] if rest else None)
        if not p.is_valid:p=p.buffer(0)
        if p.area<4 or not area.contains(p.centroid):continue
        assert p.geom_type=='Polygon',oid
        if kind=='yes' and not t.get('amenity') and not t.get('man_made'):
            for site,use in sites:
                if p.area<(80 if use=='garages' else 300) or not site.covers(p.centroid):continue
                if site.intersection(p).area<p.area*.9:continue
                t={**t,'building':use}
                break
        # Вторая оболочка над объёмом на Вавилова, 19 и часть перехода
        # у поликлиники. Не перекрываем нижний корпус вторым фундаментом.
        if oid in (344093546,403807289):continue
        # Адрес относится ко всему комплексу. Берём общий современный
        # контур центральной части, у четырёх крыльев своя этажность.
        if oid==-6026105:
            oid=next((k for k,q in corners.items() if q.contains(p.centroid)),PYRAMID)
            if oid!=PYRAMID:t={**t,'building:levels':'5','building':'commercial'}
        if oid==35574830:
            # Приводим высоту архива РАН по башне над двухэтажным основанием.
            t={**t,'building:levels':'8','height':'28'}
        records.append((oid,t,p))
    return records


def attributes(rows):
    # Результат привязываем к полигону, а не только к id. В сопоставленных
    # отношениях один id может соответствовать нескольким разным корпусам.
    tree=shp.STRtree([p for _,_,p in rows])
    parts=defaultdict(list)
    candidates=defaultdict(list)
    for line in (CACHE/'sections-2026.ndjson').open('rb'):
        _,_,tags,pts,holes=orjson.loads(line)
        if not (55.66<pts[0][1]<55.724 and 37.531<pts[0][0]<37.615):continue
        q=shp.Polygon(xy_list(pts),[xy_list(r) for r in holes]).buffer(0)
        if q.area<1:continue
        for j in tree.query(q):
            if q.intersection(rows[j][2]).area>=q.area*.9:parts[j].append((tags,q))
    for j,sections in parts.items():
        _,tags,base=rows[j]
        for field in ('building:levels','building:material','building:colour'):
            if tags.get(field):continue
            volumes=[(t[field],p) for t,p in sections if t.get(field)]
            if not volumes:continue
            values={v for v,_ in volumes}
            share=shp.union_all([p for _,p in volumes]).intersection(base).area/base.area
            if field=='building:levels':
                if share>=.95 and all(v.isdigit() for v in values):tags[field]=max(values,key=int)
            elif share>=.8 and len(values)==1:tags[field]=values.pop()

    for line in (CACHE/'ages.ndjson').open('rb'):
        fid,year,raw,ad,levels,design,apt,pts,holes=orjson.loads(line)
        if not (-5200<pts[0][0]<-500 and 4200<pts[0][1]<9500):continue
        q=shp.Polygon(pts,holes).buffer(0)
        pairs=[(j,area) for j in tree.query(q) if (area:=q.intersection(rows[j][2]).area)>.01]
        for j,area in pairs:
            candidates[j].append((len(pairs),fid,year,raw,ad,levels,design,apt,q,area))
    for j,hits in candidates.items():
        if len(hits)!=1:continue
        count,fid,age,raw,ad,n,design,apt,q,area=hits[0]
        _,t,p=rows[j]
        if count!=1 or not n or t.get('building:levels') or p.centroid.distance(q.centroid)>5:continue
        if age and dated(t) and abs(age-dated(t))>1:continue
        share=area/(p.area+q.area-area)
        street,no=address_fields(ad)
        if all(full(t)) and key(street,no)==full(t):
            if share<.30:continue
            if share<.60:
                v=translate(q,p.centroid.x-q.centroid.x,p.centroid.y-q.centroid.y)
                if p.intersection(v).area<.85*p.union(v).area:continue
        elif share>=.95 and not all(full(t)) and t['building'] in ('service','garages') and n==1:
            # Геометрия подтверждает этаж, адрес в этом случае не переносим.
            street=no=''
        else:continue
        estimate=bool(age and (age in (1900,1917) or not EXACT.fullmatch(raw.strip())))
        data=[fid,age,estimate,street,no,n,design.lower().strip(),apt]
        yield j,[round(share*1000),data,[],round(share*1000)]


class District:
    def __init__(self):
        self.area=bounds()
        shp.prepare(self.area)
        self.rows=outlines()
        self.ids={i for i,_,_ in self.rows}
        self.previous={}

    def replaces(self,x,z,v,supplement):
        if not (-4410<x<-1040 and 4720<z<8750):return False
        same=v and v[0][1] in self.ids
        if not same and not shp.contains_xy(self.area,x,z):return False
        if same:
            _,oid,t,_,_=v[0]
            self.previous[oid]=(x,z,t,supplement)
        return True

    def additions(self):
        found=dict(attributes(self.rows))
        for j,(oid,t,p) in enumerate(self.rows):
            x,z=p.centroid.coords[0]
            former=self.previous.get(oid)
            extra=found.get(j)
            if oid in BRICK|PANEL and dated(t)<=2012:
                t.setdefault('building:material','brick' if oid in BRICK else 'concrete')
            if 'building:colour' in t:t['building:colour']=t['building:colour'].split("'")[0]
            if former and math.hypot(x-former[0],z-former[1])<12:
                _,_,before,ages=former
                if dated(t)<=2012 and (not all(full(t)) or not all(full(before)) or full(t)==full(before)):
                    # Не переносим этажность и возраст на новый дом с тем же номером.
                    t={**{k:v for k,v in before.items() if k in ('addr:street','addr:housenumber',
                          'building:levels','height','building:material','start_date')},**t}
                    if not extra and ages and ages[1][1]<=2012:extra=ages
            holes=[list(r.coords)[:-1] for r in p.interiors]
            yield oid,t,exterior(p),holes,extra


def fallback_height(p,tag):
    """Дециметры. Не присваиваем этажность или признак обмера по оценке."""
    if tag in ('garage','garages','garage_boxes','service','shed','kiosk','carport') or p.area<65:return 33
    if tag in ('industrial','warehouse','manufacture','hangar'):return 90 if p.area>700 else 64
    if tag in ('school','college','university'):return 155
    if tag in ('apartments','residential','dormitory'):return 159
    return 40 if p.area<185 else 68 if p.area<900 else 104
