"""Номера типовых проектов и входы. Перенос только по уже связанному
идентификатору OSM. У входа проверяем близость к конкретной наружной стене.
Слои остаются локальными для каждого района, общий индекс нужен для поиска.
"""
from collections import Counter, defaultdict
import math
import gzip
import re
import orjson
from shapely import LineString, Point, STRtree
import academic_items
from osm09 import OUT,CACHE,CHUNK,pack
from housing import STUDY,DISPUTED,RESIDENTIAL,CURRENT
from volumes import decode

VINTAGES=(2009,2016,2026)


def designs():
    tables=[]
    for year in VINTAGES:
        db={}
        for line in (CACHE/f'designs-{year}.ndjson').open('rb'):
            k,series,doors=orjson.loads(line)
            # У многосекционного дома может быть несколько обозначений.
            s=' '.join(series.strip().split())
            if s.lower() in ('individual','индивидуальный','нет','индив','custom','no','yes','none') or len(s)>165:
                s=''
            if not re.fullmatch(r'[а-яА-ЯёЁa-zA-Z0-9._,()/ +;«»"№:–—-]+',s):
                s=''
            db[k]=(s,doors)
        tables.append(db)
    return tables


def read(key):
    path=OUT/key
    return orjson.loads(gzip.decompress(path.read_bytes())) if path.exists() else []


def entrances(loop,doors):
    # Стену выбираем по кратчайшему расстоянию, саму дверь ставим
    # в системе координат этой стены. Угол и положение остаются в пределах
    # фактического отрезка, лестница не выступает за угол корпуса.
    result=[]
    segments=None
    for px,pz in doors:
        best=None
        point=Point(px,pz)
        if segments is None:
            segments=[(i,LineString([loop[i-1],loop[i]])) for i in range(len(loop))]
        for i,s in segments:
            w=s.length
            if w<1.6:continue
            t=s.project(point)
            t=max(.77,min(w-.77,t))
            q=s.interpolate(t)
            diff=q.distance(point)
            if diff>2.65:continue
            score=diff+min(1.38,4/w)
            if best is None or score<best[0]:best=(score,q,i,t)
        if not best:continue
        _,q,i,t=best
        if any(q.distance(k)<1.76 for k,_,_ in result):continue
        result.append((q,i,round(t*10)))
    return [v for _,i,t in result for v in (i,t)]


def build():
    tables=designs()
    # На многоконтурных домах часть узлов принадлежит наружным стенам
    # без тега здания. Учитываем их только на совпадающей стене старого дома.
    items=academic_items.load()
    entry_index=STRtree([Point(x,z) for kind,_,x,z in items if kind=='door'])
    sources=read('house-sources.bin')
    catalog=orjson.loads((OUT/'catalog.json').read_bytes())
    summary=Counter()
    examples=defaultdict(list)
    by_address=defaultdict(list)
    change=0
    for name in catalog['housing']['files']:
        chunk=name+'.bin'
        x,z=map(int,name.split('_'))
        raw=read('housing/'+chunk)
        layers=[read('archive/'+chunk),read('infill/'+chunk),raw[0]]
        lookup={(r[0],r[1]):r for r in raw[1] if len(r)>3}
        extra=[]
        for layer,index,a,b,c,*_ in sources.get(name,[]):
            rec=lookup.get((layer,index))
            if not rec:continue
            seed,h,style,level,year,flags=rec[2:8]
            current=flags&CURRENT
            if flags&(STUDY|DISPUTED) or (not year and layer!=0 and not current):continue
            if style in (4,7) or level<2 and h<49:continue
            street,no=rec[12:14]
            us=[0,1,2] if layer==0 else [1,2,0] if layer==1 else [2,1,0]
            series=doors=None
            origin=source=0
            loop=None
            for i in us:
                k=(a,b,c)[i]
                maybe=tables[i].get(k)
                if k==0 or not maybe:continue
                label,entry=maybe
                if label and not series:
                    series,origin=label,VINTAGES[i]
                if not doors and entry:
                    if loop is None:loop=decode(layers[layer][index][4:],x,z)
                    doors=entrances(loop,entry)
                    if doors:source=VINTAGES[i]
            if (not doors and (current or flags&RESIDENTIAL and 0<year<=2012) and
                -3<=x<=-1 and 2<=z<=4):
                if loop is None:loop=decode(layers[layer][index][4:],x,z)
                outside=LineString([*loop,loop[0]])
                close=sorted(entry_index.query(outside,predicate='dwithin',distance=.55))
                if len(close):
                    doors=entrances(loop,[entry_index.geometries[j].coords[0] for j in close])
                    if doors:source=2026
            if not series and not doors:continue
            if loop is None:loop=decode(layers[layer][index][4:],x,z)
            extra.append([layer,index,seed,origin,series or '',source,doors or []])
            cx=sum(t[0] for t in loop)/len(loop)
            cz=sum(t[1] for t in loop)/len(loop)
            summary['buildings']+=1
            if math.hypot(cx,cz)>5000:summary['outside5km']+=1
            if doors:
                summary['entrances']+=len(doors)//2
                summary['withEntrance']+=1
            if series:
                summary['designs']+=1
                summary[str(origin)]+=1
                key=series.split(';')[0]
                examples[key].append([street,no,level,year,flags,round(cx),round(cz),len(doors or [])//2,seed])
            if street and no:
                by_address[(street,no)].append((cx,cz,series or '',origin,len(doors or [])//2,source))
        if extra or len(raw)>3:
            dest=OUT/'housing'/chunk
            before=dest.stat().st_size
            prefix=raw[:3]
            if extra:
                if len(prefix)<3:prefix.append([])
                prefix.append(extra)
            pack(dest,orjson.dumps(prefix))
            change+=dest.stat().st_size-before
    # Записи поиска по адресу и карточки при клике на карте согласованы.
    index=read('addresses.bin')
    for street,rows in index:
        for i,row in enumerate(rows):
            no,x,z,*_=row
            row[:]=row[:7]
            candidates=by_address.get((street,no))
            if not candidates:continue
            cx,cz,*info=min(candidates,key=lambda v:math.hypot(x-v[0],z-v[1]))
            if math.hypot(x-cx,z-cz)>50:continue
            row.extend(info)
            summary['address']+=1
    pack(OUT/'addresses.bin',orjson.dumps(index))
    catalog['housing']['designs']=summary
    (OUT/'catalog.json').write_bytes(orjson.dumps(catalog,option=orjson.OPT_INDENT_2))
    (CACHE/'examples.json').write_bytes(orjson.dumps(examples))
    print(dict(summary),'добавлено',change,'байт')
    print(Counter({key:len(v) for key,v in examples.items()}).most_common(26))


if __name__=='__main__':
    build()
