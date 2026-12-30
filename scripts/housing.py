"""Профили домов для локальной подгрузки и отдельный поисковый индекс.

Блоки housing не заменяют публичные исходные слои. Индексы контуров
проверяются по исходным seed, включая те, что исключены из показа.
"""
from collections import defaultdict, Counter
from pathlib import Path
import csv
import math
import re
import orjson
from PIL import ImageColor
from shapely import Polygon
from osm09 import OUT, CACHE, CHUNK, pack
from scenery import numbers, building
from pair_houses import MATCHES, EXTRAS
from restore import REVIEW, TVERSKAYA
from complexes import SITES, MAIN, SEVEN, HEIGHTS
from ensembles import CORE, models as central_models
from precincts import OMIT, VENUES, SQUARE, SITES as PLANS, STATIONS, SIGHTS, special
from house_keys import dated, full, register, key
from link_ages import LINKED,MORE
import petro
from current_blocks import District, fallback_height, purpose, GARAGE, SCHOOL, NURSERY, COLLEGE
from academic_era import period_buildings
from academic import INDUSTRY, PLANT, LINKS, RENOVATED, LEGACY, QUARTER, PYRAMID, FLOORS, variants

CITY_YEAR, HAS_HEIGHT, LATER, STUDY, DISPUTED, RESIDENTIAL, INDUSTRIAL = 4,8,16,32,64,128,256
AGES, APPROX, AGES_YEAR, AGES_FLOORS = 512,1024,2048,4096
TOWER,WORKSITE,CURRENT=8192,16384,32768
PLAN_2012=4194304
MATERIAL={'brick':1,'concrete':2,'plaster':3,'glass':4,'wood':5,'metal':6,
          'metal_plates':6,'cement_block':2,'stone':7,'sandstone':7}
ROOF={'flat':1,'hipped':2,'gabled':3,'pyramidal':4,'mansard':5,'skillion':1,'half-hipped':2}
# Детали из справочника в docs/history.md. Высота карниза — художественная
# оценка в дециметрах, отдельно от измеренных в OSM высот.
SPECIAL={
    31560937:(0,257,6,1909),
    -85639:(0,274,5,1782), -451292:(1,306,0,1927),
    31560940:(1,281,7,0), 49151821:(1,280,7,0),
    31550345:(1,310,8,0), 31560831:(0,210,5,0),
    -4042346:(0,162,3,0), -2669535:(1,299,8,0),
    -2669533:(1,274,7,0), -2669547:(1,254,6,0),
    -19186198:(1,305,8,0), -2669519:(1,280,7,0), 52933367:(1,257,6,0),
    -9569689:(0,211,0,0), -2669508:(1,321,9,0),
}
# Два младших бита указывают срез контура.
KIND = {2009:0,2016:1,2026:2,2023:3}


def encode_loop(pts,i,j):
    x,z=i*CHUNK*10,j*CHUNK*10
    out=[]
    for xx,zz in pts:
        u,v=round(xx*10),round(zz*10)
        if not out or x!=u or z!=v:
            out.extend((u-x,v-z))
        x,z=u,v
    return out


def color(name):
    if not name:
        return 0
    name = name.split(';')[0].strip().lower().replace('_','')
    try:
        r,g,b=ImageColor.getrgb(name)[:3]
        return (r<<16)+(g<<8)+b or 1
    except (ValueError,TypeError):
        return 0


def style_for(style,t,year,levels,mat,flags,d):
    tag=t.get('building')
    arch=t.get('building:architecture','')
    if flags&INDUSTRIAL:
        return 4
    if tag in ('garage','garages','garage_boxes','shed','service','kiosk'):
        return 7
    if mat==4:
        return 6
    if year and year<1918:
        return 0
    if 'stalin' in arch or (year and 1933<=year<=1957 and levels>=4):
        return 1
    if tag in ('house','detached','hut') or mat==5:
        return 5
    if flags&RESIDENTIAL:
        if mat==1 and (year>=1958 or not year):
            return 2
        if year and year<1958:
            return 1
        if year>=1958 or d>4400:
            return 3 if levels>=8 or mat==2 or year>=1965 else 2
        if style in (4,5,6,7):
            return 1 if d<3300 else 3
    if mat==1 and style==3:
        return 2
    if style==6 and (year and year<1988 or d<2300 and tag!='office'):
        return 1
    if style in (4,7) and levels>3:
        return 3 if d>5000 else 1
    return style


def collect(variants,outline,official,stats,end=2009):
    tags={}
    sources=[0,0,0,0,0]
    flags = KIND[outline]
    address = ('','')
    holes=[]
    limit=2027
    for date,oid,t,h,_ in variants:
        if dated(t)>end:
            if outline!=2009:
                return None
            # В архиве дом уже есть, но поздние характеристики могут
            # описывать другой дом на том же месте.
            limit=min(limit,date)
            stats['protected']+=1
    for date,oid,t,h,_ in sorted(variants,reverse=True):
        if date>=limit:
            continue
        if date!=2023:
            sources[KIND[date]]=oid
        if date>outline:
            flags|=LATER
        if h:
            holes=h
        if all(full(t)):
            address=(t['addr:street'].strip(),t['addr:housenumber'].strip())
        use=t.get('building','yes')
        if use in ('yes','building') and tags.get('building'):
            t={k:v for k,v in t.items() if k!='building'}
        tags.update(t)
    stamp=dated(tags)
    if official and address[0]:
        city_year,row=official.get(full({'addr:street':address[0],'addr:housenumber':address[1]}),(0,0))
        if city_year>end:
            if outline!=2009:
                return None
            flags|=DISPUTED
            stats['protected']+=1
        elif city_year:
            if stamp and stamp!=city_year:
                flags|=DISPUTED
            stamp=city_year
            sources[3]=row
            flags|=CITY_YEAR
    return tags,stamp,address,flags,holes,sources


def supplement(values,record,outline,official,studied,end=2009):
    tags,year,(street,no),flags,holes,refs=values
    share,(fid,age,estimate,other,number,floors,style,apartment),inner,raw=record
    if age>end:
        if outline!=2009 and not studied and not year:
            return None
        # В архиве дом зафиксирован. Поздняя запись не описывает его прежнее состояние.
        return tags,year,(street,no),flags|DISPUTED,holes,refs
    if street and other and key(street,no)!=key(other,number):
        return tags,year,(street,no),flags|DISPUTED,holes,refs
    if not street and other and not studied:
        street,no=other,number
        if official:
            city_year,row=official.get(key(street,no),(0,0))
            if city_year>end:
                if outline!=2009 and not year:return None
                return values
            if city_year:
                if year and year!=city_year:flags|=DISPUTED
                year,refs[3]=city_year,row
                flags|=CITY_YEAR
    if age and not year and not studied:
        year=age
        flags|=AGES_YEAR
    elif age and year and abs(age-year)>1:
        flags|=DISPUTED
    if year and (year in (1900,1917) or estimate and age==year and flags&AGES_YEAR):
        flags|=APPROX
    if not studied:
        if apartment:flags|=RESIDENTIAL
        if floors and not numbers(tags.get('building:levels','')):
            tags['building:levels']=str(floors)
            flags|=AGES_FLOORS
        if not holes and inner:holes=inner
        if not tags.get('building:architecture') and style:
            tags['building:architecture']='stalin' if 'сталин' in style else style
    refs[4]=[fid,raw,share]
    return tags,year,(street,no),flags|AGES,holes,refs


def build():
    district=District()
    # Полные номера контуров OSM из плана 2009 года. В таблицу попали
    # только проверенные пропуски этажности. Координаты остаются исходными.
    with Path(__file__).with_name('levels-2012.csv').open() as stream:
        floors={int(r['way']):int(r['levels']) for r in csv.DictReader(stream)}
    regs=register()
    links=orjson.loads(LINKS.read_bytes())
    ages={}
    for row in LINKED.read_bytes().splitlines():
        lookup,*values=orjson.loads(row)
        ages[tuple(lookup)]=values
    changes=defaultdict(list)
    extras=defaultdict(list)
    addresses=defaultdict(list)
    sources=defaultdict(list)
    rejected,rev=orjson.loads(REVIEW.read_bytes())
    removals={tuple(rec) for rec in rejected}|OMIT
    projects,models=special()
    details={v.oid:v for v in (PLANS|STATIONS|SIGHTS).values()}
    complexes={record[1]:k for k,record in CORE.items()}
    replaced=set()
    stats=Counter()
    local=Counter()

    def process(ly,file,i,seed,style,ht,x,z,moscow,v,outline,reviewed=False,supplemental=None,current=None):
        if (ly,file,i,seed) in removals:
            replaced.add((ly,file,i,seed))
            changes[file].append([ly,i,seed])
            stats['replaced']+=1
            return
        if current is None and not reviewed and district.replaces(x,z,v,supplemental):
            # Ссылки на модели музея и ДАС адресуют исходные индексы.
            changes[file].append([ly,i,seed])
            stats['replaced']+=1
            return
        if current is None:v=variants(v,links)
        if v and -3920<x<-1680 and -10720<z<-8520:v=petro.attributes(v)
        # На Гримау, 11 к2 в реестре стоит новый дом 2013 года.
        # Его год не относится к старой пятиэтажке под тем же номером.
        end=2012 if current is not None or (v and v[0][1] in RENOVATED and outline!=2009) else 2009
        attrs=collect(v,outline,regs if moscow else None,stats,end)
        if attrs and supplemental:
            attrs=supplement(attrs,supplemental,outline,regs if moscow else None,reviewed,end)
        if attrs is None:
            stats['excludedLater']+=1
            assert ly!=0
            changes[file].append([ly,i,seed])
            return
        tags,year,(street,no),flags,holes,refs=attrs
        if current is not None:flags|=CURRENT
        idx=next((n for n in refs[:3] if n in SPECIAL),None)
        if not reviewed and idx not in (-4042346,31560937):
            idx=None
        if idx==31560937:
            # Строение 1 гостиницы «Центральная» на исходном контуре.
            # В акте указано семь этажей, в том числе один подземный.
            street,no='Тверская улица','10 с1'
        tag=tags.get('building','')
        actual=numbers(tags.get('height',''))
        level=int(numbers(tags.get('building:levels','')))
        if v and v[0][1] in FLOORS and (current is None or not level and year<=2012):level=FLOORS[v[0][1]]
        if v and outline!=2023 and v[0][1] in petro.FLOORS:level=petro.FLOORS[v[0][1]]
        if not 0<level<125:
            level=0
        if ly==0 and refs[0] in floors:
            oid=refs[0]
            if level or actual or not moscow or seed!=oid%65536 or flags&(LATER|STUDY|DISPUTED|WORKSITE):
                raise ValueError(f'Требуется повторная сверка этажности OSM {oid}')
            level=floors.pop(oid)
            flags|=PLAN_2012
        material=MATERIAL.get(tags.get('building:material'),0)
        roof=ROOF.get(tags.get('roof:shape'),0)
        walls=color(tags.get('building:colour'))
        if current is not None and tags.get('building:material')=='porcelain_stoneware':material=7
        cover=color(tags.get('roof:colour'))
        if tag in ('apartments','residential','dormitory') or 'building:flats' in tags or flags&CITY_YEAR:
            flags|=RESIDENTIAL
        if current is not None:
            flags|=purpose(tags)
            if flags&(GARAGE|SCHOOL|NURSERY|COLLEGE) or tag in ('service','office') or tags.get('man_made')=='heat_exchange_station':
                flags&=~RESIDENTIAL
        if tag in ('industrial','warehouse','manufacture','storage_tank','hangar'):
            flags|=INDUSTRIAL
        style=style_for(style,tags,year,level,material,flags,math.hypot(x,z))
        if idx:
            style,ht,n,stamp=SPECIAL[idx]
            if n:
                level=n
            year=stamp or year
            flags|=STUDY
        elif flags&GARAGE and not actual:
            ht,style=round(28*max(1,level)+3),7
        elif 2<=actual<=480 and (not level or 2.15<=actual/level<=8.4):
            ht=round(actual*10)
            flags|=HAS_HEIGHT
        elif level:
            scale=(3.91,3.54,3.08,2.96,4.6,3.05,3.68,2.8)[style]
            ht=round(10*(scale*level+(.84 if style not in (4,7) else .34)))
        elif current is not None:
            ht=fallback_height(current,tag)
        if current is not None and tag in ('storage_tank','industrial'):
            style=4
            if tag=='storage_tank' and not actual and not level:ht=64
        # Средний шаг в опытных четырёхэтажных домах меньше, чем в
        # сталинских домах того же года. Измеренные высоты не меняем.
        if v and not flags&HAS_HEIGHT:
            oid=v[0][1]
            if oid in QUARTER and level==4:ht=132
            elif oid in LEGACY and outline==2009 and level==5:ht=158
            elif outline==2023 and oid in PLANT:
                ht=round(PLANT[oid]*10)
                style=4
                flags|=STUDY|INDUSTRIAL
            elif outline in (2016,2026) and oid in INDUSTRY:
                ht=INDUSTRY[oid]*10
                flags|=STUDY
            # Кедрова, 5А. Оценка до карниза по пропорциям портика
            # и окон бывшего ДК. Отдельно поднимается треугольный фронтон.
            elif oid==35575059:
                ht=108
                flags|=STUDY
            # Верх музейного зала над входом, без подвала. Ориентир —
            # пропорции двойных дверей, колонн и консоли на фото 2012 года.
            elif oid==35036437:
                ht=143
                flags|=STUDY
            elif oid==35604169:ht=118
            elif oid==35574830 and level==8:ht=280
            elif oid==PYRAMID:ht=752
        if reviewed:
            flags|=STUDY
            oid=refs[2]
            site=SITES.get(oid)
            if site in SEVEN:
                style=1
                flags|=TOWER
            if oid in MAIN and site in HEIGHTS:
                ht=round(HEIGHTS[site]*10)
                flags|=HAS_HEIGHT
            if site=='kotel' and oid in MAIN:
                if year and year!=1953:flags|=DISPUTED
                year,level=1953,33
            if site=='red':flags|=DISPUTED
        if ly==2 and reviewed and v[0][1] in details:
            plan=details[v[0][1]]
            flags|=TOWER
            if not plan.known:flags&=~HAS_HEIGHT
            if plan.building:flags|=WORKSITE
            ht=round(plan.height*10)
        if ly==2 and reviewed and v[0][1] in complexes:
            flags|=TOWER
            if complexes[v[0][1]] not in ('arsenal','fourteen','ivan','grand'):
                flags&=~HAS_HEIGHT
            ht=round(CORE[complexes[v[0][1]]][2]*10)
        square=SQUARE.get((ly,file,i,seed))
        if square:
            stamp,meters=square
            year=stamp or year
            ht=meters*10
            flags=(flags|STUDY|TOWER)&~HAS_HEIGHT
        venue=VENUES.get((ly,file,i,seed))
        if venue:
            no,year,meters=venue
            street='улица Лужники'
            ht,level=meters*10,0
            flags=(flags|STUDY|TOWER)&~(HAS_HEIGHT|APPROX)
            if no=='24 с1':
                # Контур проёма кровли перед обновлением для ЧМ.
                holes=next(h for stamp,oid,_,h,_ in v if stamp==2016 and oid==-4112951)
        if v and -3920<x<-1680 and -10720<z<-8520:
            override=(petro.AUXILIARY if outline==2023 else petro.SHAPES).get(v[0][1])
            if override:
                style,ht,stamp=override
                year=stamp or year
                flags=(flags|STUDY)&~HAS_HEIGHT
        if year in (1900,1917):flags|=APPROX
        xx,zz=map(int,file.split('_'))
        raw_holes=[encode_loop(q,xx,zz) for q in holes]
        raw_holes=[q for q in raw_holes if len(q)>=6]
        sources[file].append([ly,i,*refs])
        if current is not None or level or year or street or material or roof or walls or cover or raw_holes or flags&~(LATER|3):
            values=[ly,i,seed,ht,style,level,year,flags,material,roof,walls,cover,street,no]
            if raw_holes:
                values.append(raw_holes)
            changes[file].append(values)
        if street and no:
            addresses[street].append([no,round(x),round(z),year,level,flags,ht if flags&HAS_HEIGHT else 0])
        for bucket in (stats,local) if moscow else (stats,):
            bucket['total']+=1
            bucket['outline'+str(outline)]+=1
            for key,yes in {'address':street and no,'year':year,'levels':level,'municipal':flags&CITY_YEAR,
                            'hoith':flags&AGES,'hoithYear':flags&AGES_YEAR,'hoithLevels':flags&AGES_FLOORS,
                            'estimate':flags&APPROX,'height':flags&HAS_HEIGHT,'material':material,'roof':roof,'wallColor':walls,
                            'roofColor':cover,'courtyards':raw_holes,'disputed':flags&DISPUTED}.items():
                if yes:
                    bucket[key]+=1

    with MATCHES.open('rb') as file:
        for record in file:
            ly,key,i,seed,style,ht,x,z,moscow,v=orjson.loads(record)
            if key=='-2_-5' and v:
                oid=v[0][1]
                # Дмитровское шоссе, 24А. У слоя 2016 та же линия,
                # смещённая на ширину корпуса. Оставляем магазин 2009 г.
                if ly==1 and oid==46038250:
                    changes[key].append([ly,i,seed])
                    stats['replaced']+=1
                    continue
                if oid in petro.SHIFTS:
                    raw=petro.shift(ly,key,i,seed,oid)
                    changes[key].append([ly,i,seed])
                    process(2,key,len(extras[key]),seed,style,ht,x,z,moscow,v,v[0][0],
                            supplemental=ages.pop((ly,key,i,seed),None))
                    extras[key].append(raw)
                    continue
            process(ly,key,i,seed,style,ht,x,z,moscow,v,2009 if ly==0 else 2016,
                    supplemental=ages.pop((ly,key,i,seed),None))

    additions=[orjson.loads(row) for row in EXTRAS.read_bytes().splitlines()]+rev
    for row in MORE.read_bytes().splitlines():
        data,pts,holes=orjson.loads(row)
        fid,_,_,street,no,*_=data
        # Проходная ТЭЦ-20 и западная голубятня уже включены по планам OSM.
        if fid in (3062917,3063614):continue
        t={'addr:street':street,'addr:housenumber':no,'building':'yes'}
        x,z=Polygon(pts).centroid.coords[0]
        ages[2023,fid,round(x*10),round(z*10)]=[1000,data,[],1000]
        additions.append([2023,fid,t,pts,holes,True])
    for date,oid,t,pts,h,municipal in additions+projects+list(central_models()):
        p=Polygon(pts)
        x,z=p.centroid.coords[0]
        u,b=math.floor(x/CHUNK),math.floor(z/CHUNK)
        file=f'{u}_{b}'
        style,ht=building(p,t,abs(oid))
        seed=abs(oid)%65536
        i=len(extras[file])
        raw=[0,style,ht,seed,*encode_loop(pts,u,b)]
        assert len(raw)>=10
        extras[file].append(raw)
        extra=ages.pop((date,oid,round(x*10),round(z*10)),None)
        process(2,file,i,seed,style,ht,x,z,municipal,[[date,oid,t,h,100]],date,
                date!=2023 and (oid in TVERSKAYA or oid in SITES or oid in details or oid in complexes),extra)
    # Последним пишем район, для которого есть полный подробный срез.
    for date,oid,t,pts,holes,extra in period_buildings(district.additions()):
        if oid in details:continue
        p=Polygon(pts,holes)
        x,z=p.centroid.coords[0]
        u,b=math.floor(x/CHUNK),math.floor(z/CHUNK)
        file=f'{u}_{b}'
        style,ht=building(p,t,abs(oid))
        seed=abs(oid)%65536
        i=len(extras[file])
        extras[file].append([0,style,ht,seed,*encode_loop(pts,u,b)])
        process(2,file,i,seed,style,ht,x,z,True,[[date,oid,t,holes,100]],date,
                supplemental=extra,current=p)
    assert OMIT<=replaced, OMIT-replaced
    if floors:
        raise ValueError(f'Не найдены проверенные контуры 2009 года {sorted(floors)}')
    assert not ages, len(ages)
    print('Вся игровая область',dict(stats))
    print('Граница 2009 г.',dict(local))
    path=OUT/'housing'
    path.mkdir(exist_ok=True)
    names=sorted(changes.keys()|extras.keys())
    for file in names:
        pack(path/(file+'.bin'),orjson.dumps([extras[file],changes[file]]))
    for file in path.glob('*.bin'):
        if file.stem not in names:
            file.unlink()
    catalog=orjson.loads((OUT/'catalog.json').read_bytes())
    catalog['models']=models
    catalog['housing']={'files':names,'all':stats,'moscow':local}
    (OUT/'catalog.json').write_bytes(orjson.dumps(catalog,option=orjson.OPT_INDENT_2))
    index=[]
    for street in sorted(addresses):
        seen=set()
        rows=[]
        for row in sorted(addresses[street]):
            number,x,z,*_=row
            # Несколько частей одного дома по сторонам проездной арки.
            if street=='Тверская улица' and number in ('4','6 с1','15','17') and any(num==number for num,u,v in seen):
                continue
            if any(num==number and (x-u)**2+(z-v)**2<105**2 for num,u,v in seen):
                continue
            seen.add((number,x,z))
            rows.append(row)
        index.append([street,rows])
    pack(OUT/'addresses.bin',orjson.dumps(index))
    pack(OUT/'house-sources.bin',orjson.dumps(sources))
    print(len(names),'блоков',sum((path/(n+'.bin')).stat().st_size for n in names),'байт')
    print(len(index),'улиц,',sum(len(rows) for name,rows in index),'результатов')


if __name__ == '__main__':
    build()
