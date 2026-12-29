"""Ступенчатые объёмы. Сечение на каждой отметке строим один раз при
подготовке карты. Из вложенных полигонов получаем только наружные стены.
Для семи высоток последняя отметка здесь — основание шпиля."""
from collections import defaultdict, Counter
import math
import gzip
import orjson
import shapely as shp
from shapely import Polygon
from osm09 import CACHE,OUT,CHUNK,pack,xy_list
from scenery import numbers,parts,exterior
from complexes import GROUPS,SITES,SEVEN
from restore import REVIEW
from house_keys import dated
from housing import encode_loop, STUDY, CURRENT
from academic import bounds

# При отсутствии абсолютной высоты на плане яруса задаём масштаб этажа
# отдельно для каждой высотки. Венчающие шпили и фигуры строятся в игре.
FLOORS = {
    'red': {1:5,2:9,3:13,4:17,9:35,10:38,11:42,12:46,13:52,14:57,19:77,22:88,24:98},
    'hotel': {1:6,6:26,7:31,19:78,21:87,23:94,24:98},
    'kotel': {9:33,10:37,12:44,13:48,18:66,23:84,26:101,32:124},
}
LIMIT = {'red':98,'hotel':98,'kotel':124,'msu':180,'mid':138,'ukraina':132,'kudr':110}
PODIUM = {'msu':23,'mid':5,'ukraina':6,'red':12,'hotel':6,'kotel':32,'kudr':10}


def valid(p):
    return shp.set_precision(p if p.is_valid else p.buffer(0),.1)


def sections(year):
    area=bounds()
    data=[]
    for line in (CACHE/f'sections-{year}.ndjson').open('rb'):
        _,oid,t,raw,holes=orjson.loads(line)
        if len(raw)<4 or t.get('building:part')=='roof':continue
        if not (t.get('building:levels') or t.get('height')):continue
        p=valid(Polygon(xy_list(raw),[xy_list(a) for a in holes if len(a)>3]))
        if dated(t)>2009 and (year!=2026 or not area.contains(p.centroid)):continue
        if p.area>2:data.append((p,oid,t))
    return data


def stepped(volumes,minimum=3,tolerance=.28):
    # Идём сверху вниз, объединяя только проекции с собственным низом.
    # Одинаковые этажи храним одним интервалом.
    steps=sorted({h for lo,hi,_ in volumes for h in (lo,hi)})
    prev={}
    rows=[]
    for lo,hi in zip(steps,steps[1:]):
        all_faces=[p for a,b,p in volumes if a<=lo and b>=hi]
        if not all_faces:
            prev={}
            continue
        shape=shp.union_all(all_faces,grid_size=.1)
        cur={}
        for p in parts(shape):
            if p.area<minimum:continue
            if tolerance:p=p.simplify(tolerance)
            p=shp.normalize(p)
            identity=shp.to_wkb(p)
            if identity in prev:
                entry=prev[identity]
                entry[1]=hi
            else:
                entry=[lo,hi,p]
                rows.append(entry)
            cur[identity]=entry
        prev=cur
    return rows


def encode(rows,x=0,z=0):
    out=[]
    for bottom,top,poly in rows:
        fg=encode_loop(exterior(poly),x,z)
        holes=[encode_loop(list(h.coords)[:-1],x,z) for h in poly.interiors if Polygon(h).area>2]
        if len(fg)>=6:
            out.append([round(bottom*10),round(top*10),fg,*[h for h in holes if len(h)>=6]])
    return out


def towers():
    data=sections(2026)
    index=shp.STRtree([p for p,_,_ in data])
    records=defaultdict(list)
    for year,oid,t,pts,h,inside in orjson.loads(REVIEW.read_bytes())[1]:
        name=SITES.get(oid)
        if name in SEVEN:
            records[name].append((oid,t,valid(Polygon(pts,h))))
    result={}
    sources={}
    for name in sorted(SEVEN):
        blocks=records[name]
        assert len(blocks)==len(GROUPS[name].buildings)
        outline=shp.union_all([p for _,_,p in blocks])
        v=[(0,PODIUM[name],outline)]
        ids=set()
        if name=='msu':
            for oid,t,p in blocks:
                if oid!=-1822658:v.append((0,numbers(t['height']),p))
        if name=='ukraina':
            for oid,t,p in blocks:
                if oid!=-3889572:v.append((0,28,p))
        for j in sorted(index.query(outline,predicate='intersects')):
            p,num,t=data[j]
            h=numbers(t.get('height'))
            if not h:
                levels=int(numbers(t.get('building:levels')))
                h=FLOORS.get(name,{}).get(levels,0)
                if name=='mid' and 5<=levels<=8:h=round(3.55*levels)
            if h<3 or h>LIMIT[name]:continue
            cut=p.intersection(outline)
            if cut.area<max(.74*p.area,8):continue
            # Лестницы, колонны и завершения строим отдельно.
            if name=='msu' and num in (-3433546,-3433547):continue
            lo=numbers(t.get('min_height'))
            if not lo:lo=FLOORS.get(name,{}).get(int(numbers(t.get('building:min_level'))),0)
            if lo>=h:continue
            ids.add(num)
            v.append((lo,h,cut))
        # У «Ленинградской» нет отдельного контура для 22-го и 23-го этажей.
        if name=='hotel':
            up=next(p for lo,hi,p in v if hi==87)
            v.append((87,94,shp.affinity.scale(up,.69,.69)))
        if name=='ukraina':
            # Нижняя галерея соединяет крылья с центром.
            wings=[p for lo,hi,p in v if hi==28 and lo==0]
            if wings:v.append((0,10,outline))
        layers=stepped(v,4,.34)
        assert max(hi for _,hi,_ in layers)==LIMIT[name],name
        result[name]=encode(layers)
        sources[name]=sorted(ids)
        print(name,len(ids),'секций',len(layers),'объёмов',sum(len(r[2]) for r in result[name])//2,
              'вершин',sorted(set(hi for lo,hi,p in layers)))
    pack(OUT/'towers.bin',orjson.dumps(result))
    (OUT/'tower-sources.json').write_bytes(orjson.dumps(sources,option=orjson.OPT_INDENT_2))
    print('Семь высоток',(OUT/'towers.bin').stat().st_size,'байт')



def decode(loop,x,z):
    x,z=x*CHUNK*10,z*CHUNK*10
    a=[]
    for i in range(0,len(loop),2):
        x+=loop[i]
        z+=loop[i+1]
        a.append((x*.1,z*.1))
    return a


def neighbourhoods():
    """В остальном городе используем только части внутри существующего
    здания. Год должен подтверждаться данными или исходной картой 2009 г.
    Корпуса со спорной датой, перестройки, слишком мелкие и удалённые
    элементы отбрасываем. Не подменяем паспортную высоту оценкой."""
    from housing import DISPUTED, HAS_HEIGHT
    prepared=[]
    for year in (2026,2016):
        geometry=sections(year)
        prepared.append((year,geometry,shp.STRtree([p for p,_,_ in geometry])))
    def read(path):
        return orjson.loads(gzip.decompress(path.read_bytes())) if path.exists() else []
    stats=Counter()
    refs={}
    total=0
    catalog=orjson.loads((OUT/'catalog.json').read_bytes())
    for name in catalog['housing']['files']:
        file=name+'.bin'
        x,z=map(int,name.split('_'))
        raw=read(OUT/'housing'/file)
        profiles=[]
        layers=[read(OUT/'archive'/file),read(OUT/'infill'/file),raw[0]]
        for info in raw[1]:
            if len(info)<14:continue
            kind,idx,seed,ht,style,n,year,flags=info[:8]
            if flags&(STUDY|DISPUTED) or style==7 or (kind!=0 and not year and not flags&CURRENT):continue
            obj=layers[kind][idx]
            start=obj[4]*.1+x*CHUNK,obj[5]*.1+z*CHUNK
            # У архива первая вершина стилобата в 71 м от башни.
            # Проекция каждой из этих секций проверяется по всей площади.
            campus=name=='-2_3' and info[12:14] in (['Новочерёмушкинская улица','34'],
                                                     ['Новочерёмушкинская улица','11А'])
            if not campus and not any(len(tree.query(shp.Point(*start),predicate='dwithin',distance=30))
                                      for _,_,tree in prepared):continue
            p=valid(Polygon(decode(obj[4:],x,z),[decode(h,x,z) for h in (info[14] if len(info)>14 else [])]))
            if p.area<130:continue
            scale=(3.91,3.54,3.08,2.96,4.6,3.05,3.68)[style]
            if n and 2.7<=ht/(10*n)<=4.35:scale=ht/(10*n)
            for vintage,geo,tree in prepared:
                if flags&CURRENT and vintage!=2026:continue
                inside=[]
                oids=set()
                for j in sorted(tree.query(p,predicate='intersects')):
                    part,num,t=geo[j]
                    if part.area<max(32,p.area*.018):continue
                    a=part.intersection(p)
                    if a.area<.84*part.area:continue
                    if t.get('roof:shape') in ('onion','dome','pyramidal','cone','spire'):continue
                    top=numbers(t.get('height')) or numbers(t.get('building:levels'))*scale
                    if not (2.3<=top<=165) or (n or flags&HAS_HEIGHT) and top>ht*.157:continue
                    oids.add(num)
                    inside.append((0,round(top,1),a))
                # Одной секции недостаточно, кроме двух проверенных случаев.
                # У архива известна башня над двухэтажным основанием, у
                # школы № 197, наоборот, одноэтажное крыло основного корпуса.
                if campus and vintage==2026 and len(inside)==1:
                    if oids=={448139686} and seed==54318:
                        inside.append((0,7.2,p))
                    elif oids=={35667898} and seed in (16314,6178):
                        upper=p.difference(inside[0][2])
                        inside.append((0,ht*.1,max(parts(upper),key=lambda obj:obj.area)))
                if len(inside)<2 or len(inside)>36:continue
                heights=[v[1] for v in inside]
                if max(heights)-min(heights)<2.2:continue
                cover=shp.union_all([v[2] for v in inside])
                if cover.area<p.area*.78:continue
                # В остатках проекции достраиваем минимальную опорную часть.
                rows=stepped([(0,min(heights),p)]+inside,max(6,p.area*.004),.42)
                if len(rows)>20 or len(rows)<2 or sum(len(x[2].exterior.coords) for x in rows)>400:continue
                if max(v[1] for v in rows)-min(heights)<2:continue
                profiles.append([kind,idx,seed,encode(rows,x,z),vintage])
                refs.setdefault(name,[]).append([kind,idx,vintage,sorted(oids)])
                stats['buildings']+=1
                stats['sections']+=len(oids)
                stats[str(vintage)]+=1
                if math.hypot(*start)>5000:stats['outside5km']+=1
                break
        if profiles or len(raw)>2:
            dest=OUT/'housing'/file
            before=dest.stat().st_size
            pack(dest,orjson.dumps(raw[:2]+([profiles] if profiles else [])))
            total+=dest.stat().st_size-before
    catalog['housing']['sections']=stats
    (OUT/'catalog.json').write_bytes(orjson.dumps(catalog,option=orjson.OPT_INDENT_2))
    pack(OUT/'section-sources.bin',orjson.dumps(refs))
    print('Профили по секциям',dict(stats),'изменение',total,'байт')

if __name__=='__main__':
    towers()
    neighbourhoods()
