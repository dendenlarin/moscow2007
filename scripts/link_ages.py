"""Строгое сопоставление how-old-is-this.house и отобранных контуров.

Материалы для производного слоя ODbL. Таблицы адресов и годов
сохраняются отдельно от слоя улиц и исходной геометрии 2009 года.
"""
from collections import Counter,defaultdict
from scipy.spatial import cKDTree
import re
import numpy as np
import orjson
import shapely as shp
from shapely import STRtree,Polygon
from age_inventory import AGES
from osm09 import CACHE,inside
from pair_houses import LAYERS, EXTRAS, MATCHES, border, road_index, decoded, trails
from restore import REVIEW
from scenery import exterior,parts
from house_keys import key,register,full

LINKED=CACHE/'linked-ages.ndjson'
MORE=CACHE/'dated-houses.ndjson'
ADDRESS=re.compile(r'^(?:г[.]? Москва, )?([^,]+), (?:дом |владение )?([\dА-Яа-я/-]+)'
                   r'(?:, корпус ([\dА-Яа-я/-]+))?(?:, строение ([\dА-Яа-я/-]+))?$')
EXACT=re.compile(r'^(?:строение )?(\d{4})(?: г\.?| года)?$')


def address_fields(address):
    # Не смешиваем соседние города и владения с одноимёнными улицами.
    m=ADDRESS.fullmatch(address.strip())
    if not m or ', владение ' in address:return '',''
    street,no,block,unit=m.groups()
    if not no[0].isdigit() or len(street)<3:return '',''
    return street,no+(' к'+block if block else '')+(' с'+unit if unit else '')


def records():
    with AGES.open('rb') as src:
        for line in src:
            idx,year,raw,ad,n,arch,apt,pts,inner=orjson.loads(line)
            street,no=address_fields(ad)
            # Условные 1917 и 1900 год встречаются при неизвестной точной дате.
            estimate=bool(year and (year in (1900,1917) or not EXACT.fullmatch(raw.strip())))
            if not (year or n or street or arch):continue
            p=Polygon(pts)
            if not p.is_valid:
                p=max(parts(p.buffer(0)),key=lambda g:g.area,default=None)
            if p is None or p.area<12:continue
            yield p,[idx,year,estimate,street,no,n,arch.lower().strip(),apt],inner


def identifiers():
    keys={}
    with MATCHES.open('rb') as f:
        for line in f:
            rec=orjson.loads(line)
            for _,_,t,_,_ in rec[-1]:
                addr=full(t)
                if all(addr):
                    keys[tuple(rec[:4])]=addr
                    break
    return keys


def current():
    removed,rev=orjson.loads(REVIEW.read_bytes())
    dropped={tuple(k) for k in removed}
    addresses=identifiers()
    for l,name in enumerate(LAYERS):
        for rec,p in decoded(name):
            entry=[l,*rec[:3]]
            if tuple(entry) not in dropped:
                yield entry,p,addresses.get(tuple(entry))
    for date,oid,t,pts,h,m in [orjson.loads(r) for r in EXTRAS.read_bytes().splitlines()]+rev:
        p=Polygon(pts)
        if not p.is_valid:p=p.buffer(0)
        x,z=p.centroid.coords[0]
        addr=full(t)
        yield [date,oid,round(x*10),round(z*10)],p,addr if all(addr) else None


def alignment(keys,addresses,centres):
    # Строгое совпадение полного адреса. Оцениваем сдвиг отдельно для каждой
    # подложки по медиане соседей. Исходные дома и дороги не двигаем.
    candidates=defaultdict(list)
    for i,k in enumerate(addresses):
        if k:candidates[k].append(i)
    anchors=defaultdict(list)
    for p,attrs,_ in records():
        _,_,_,street,no,*_=attrs
        if not street:continue
        targets=candidates.get(key(street,no))
        if not targets or len(targets)!=1:continue
        j=targets[0]
        x,z=p.centroid.coords[0]
        u,v=centres[j]
        if (x-u)**2+(z-v)**2<12**2:
            anchors[min(2,keys[j][0])].append([x,z,u-x,v-z])
    models={}
    for layer,values in anchors.items():
        data=np.asarray(values)
        tree=cKDTree(data[:,:2])
        models[layer]=tree,data[:,2:]
        print(layer,len(data),'опорных пар, медиана',np.median(data[:,2:],axis=0).round(2),flush=True)
    return models


def shifts(model,centres):
    tree,values=model
    distances,idx=tree.query(centres,11)
    offsets=np.median(values[idx],axis=1)
    offsets[distances[:,-1]>700]=0
    return offsets


def translate(shapes,offsets):
    coords,groups=shp.get_coordinates(shapes,return_index=True)
    return shp.set_coordinates(shapes.copy(),coords+offsets[groups])


def pair():
    city,regs,roads=border(),register(),road_index()
    keys,all_shapes,addresses=zip(*current())
    index=STRtree(all_shapes)
    centres=shp.get_coordinates(shp.centroid(index.geometries))
    models=alignment(keys,addresses,centres)
    layers=np.asarray([min(2,k[0]) for k in keys])
    print(len(keys),'контуров до проверки',flush=True)
    stats=Counter()
    links={}
    extra=[]

    def assign(batch):
        candidates=np.asarray([v[0] for v in batch])
        ids,hits=index.query(candidates,predicate='intersects')
        c,old=candidates.take(ids),index.geometries.take(hits)
        common=shp.area(shp.intersection(c,old))
        shares=common/np.maximum(shp.area(c),shp.area(old))
        occupied=np.zeros(len(batch),dtype=bool)
        occupied[ids[common>1]]=True
        cc=shp.get_coordinates(shp.centroid(candidates))
        adjusted=shares.copy()
        local_keys=[key(row[1][3],row[1][4]) if row[1][3] else None for row in batch]
        matching=np.array([bool(addresses[j]) and addresses[j]==local_keys[i] for i,j in zip(ids,hits)])
        for layer,model in models.items():
            pos=np.flatnonzero((layers[hits]==layer)&(shares>=.34)&(shares<.925))
            if not len(pos):continue
            shift=shifts(model,cc[ids[pos]])
            moved=translate(c.take(pos),shift)
            nearby=old.take(pos)
            global_share=shp.area(shp.intersection(moved,nearby))/np.maximum(shp.area(moved),shp.area(nearby))
            better=global_share>adjusted[pos]
            adjusted[pos[better]]=global_share[better]
        # Контуры, снятые по разным картам, могут смещаться на несколько метров.
        # При совпадении полного адреса и площади отдельно проверяем форму.
        pos=np.flatnonzero(matching&(shares>=.34)&(adjusted<.78))
        if len(pos):
            shift=centres[hits[pos]]-cc[ids[pos]]
            moved=translate(c.take(pos),shift)
            nearby=old.take(pos)
            ratio=shp.area(shp.intersection(moved,nearby))/np.maximum(shp.area(moved),shp.area(nearby))
            better=(ratio>adjusted[pos])&(np.linalg.norm(shift,axis=1)<12)
            adjusted[pos[better]]=ratio[better]

        viable=(shares>=.737)|((shares>=.34)&(adjusted>=.78))
        for offset in np.flatnonzero(viable):
            i,j=ids[offset],hits[offset]
            q,attrs,inner=batch[i]
            if local_keys[i] and addresses[j] and local_keys[i]!=addresses[j] and shares[offset]<.9:continue
            overlap=int(round(1000*adjusted[offset]))
            score=overlap+int(matching[offset])*600+int(shares[offset]*150)
            if j in links and links[j][0]>=score:continue
            # Внутренние дворы переносим только с геометрически совпадающих форм.
            holes=[Polygon(r) for r in inner] if shares[offset]>.89 else []
            holes=trails([h for h in holes if h.is_valid and h.area>20],all_shapes[j])
            links[j]=(score,overlap,attrs,holes,int(round(1000*shares[offset])))

        for i in np.flatnonzero(~occupied):
            p,attrs,inner=batch[i]
            fid,year,estimate,street,no,levels,arch,apt=attrs
            if not 1200<year<=2009 or not street or p.area<38 or p.area>128000:continue
            x,z=p.centroid.coords[0]
            if not inside(x,z) or not shp.contains_xy(city,x,z):continue
            date=regs.get(key(street,no),(0,0))[0]
            if date>2009:continue
            if len(roads.query(p,predicate='dwithin',distance=2.7)):continue
            # Защита от второй копии небольшого корпуса из сдвинутого слоя.
            if len(index.query(p,predicate='dwithin',distance=2.35)):continue
            poly=p.simplify(.28)
            holes=[Polygon(r) for r in inner]
            extra.append((poly,attrs,trails([h for h in holes if h.is_valid and h.area>20],poly)))

    batch=[]
    for rec in records():
        batch.append(rec)
        if len(batch)==4800:
            assign(batch)
            batch.clear()
    if batch:assign(batch)
    with LINKED.open('wb') as out:
        seen=set()
        # На дублирующихся контурах оценки бывают равны. Порядок обхода
        # STRtree меняется даже при уточнении зданий на другом краю Москвы.
        ranked=sorted(links.items(),key=lambda entry:(-entry[1][0],keys[entry[0]]))
        for i,(score,share,attrs,holes,raw) in ranked:
            if attrs[0] in seen:continue
            seen.add(attrs[0])
            out.write(orjson.dumps([keys[i],share,attrs,holes,raw])+b'\n')
            if raw<737:stats['aligned']+=1
            stats['linked']+=1
            if attrs[1]:stats['dated']+=1
            if attrs[2]:stats['estimated']+=1
            if attrs[1]>2009:stats['later']+=1
            if attrs[3]:stats['address']+=1
            if attrs[5]:stats['levels']+=1
    tree=STRtree([p for p,_,_ in extra])
    used=set()
    with MORE.open('wb') as out:
        for i,(p,data,holes) in enumerate(extra):
            if any(j in used and p.intersection(extra[j][0]).area>1 for j in tree.query(p)):continue
            out.write(orjson.dumps([data,exterior(p),holes])+b'\n')
            used.add(i)
    print('Профили',dict(stats),'новых',len(used))


if __name__=='__main__':
    pair()
