"""Исправление застройки Академического района по соседним срезам.

Идентификатор линии сам по себе не доказывает тождество домов. На Гримау
два номера старых пятиэтажек перешли к новостройкам 2015 года.
"""
from collections import Counter
import math
import orjson
import shapely as shp
from shapely import Polygon
from shapely.affinity import translate
from osm09 import CACHE, xy_list
from scenery import exterior,parts
from house_keys import full,dated
from pair_houses import MATCHES

# Дома из муниципального реестра, появившиеся между 2009 и 2012 годами.
# У «Пирамиды» оставляем один общий план, ступени делает объёмная модель.
PYRAMID=92339611
WINGS=(351694016,351694017,351694018,351694019)
RENOVATED={227617106,227617105,177265919,PYRAMID,*WINGS}
QUARTER={36455490,30350946,30350945,35604176,30350938,30350937,30350939,
         30350940,30350933,30350932,30350931,35604142,30350958}
REPLACE={30350948:227617106,30350949:227617105,35560091:107575338,
         35560092:107575336}
# Отдельные привязки для зданий, где сменилась запись адреса или назначение.
# Проверенные решения см. в docs/academic.md.
ADDRESSES={
    # Архив дважды перепутал Ивана Бабушкина с Лётчика Бабушкина на севере.
    35575084:('улица Ивана Бабушкина','3 к1'),
    40607358:('улица Ивана Бабушкина','6'),
    35560034:('улица Дмитрия Ульянова','24'),
    35560090:('Профсоюзная улица','2/22'),
    30350966:('улица Гримау','5/1 к1'),30350950:('улица Гримау','11 к2'),
    35559799:('улица Кржижановского','13 к3'),
    35667913:('улица Дмитрия Ульянова','35 с2'),
    29128005:('Профсоюзная улица','22/10 к1'),
    30385895:('улица Винокурова','13 к1'),94611626:('улица Винокурова','4 к1'),
    35575108:('улица Дмитрия Ульянова','10/1 к2'),
    35559695:('улица Кржижановского','15 к6'),
    39129708:('Нахимовский проспект','30/43'),
    30385599:('Новочерёмушкинская улица','1/14 к3'),
    30385620:('Большая Черёмушкинская улица','8 к1'),
    34235547:('Большая Черёмушкинская улица','12 к1'),
    35036437:('Большая Черёмушкинская улица','24 к3'),
    35667855:('Большая Черёмушкинская улица','24 с1'),
    39129833:('улица Кедрова','8 к1'),
    35604071:('улица Ферсмана','13 к1'),
    35574963:('улица Кедрова','14 к3'),35574966:('улица Кедрова','14 к2'),
}
# Большая Черёмушкинская, 28. Конный двор и парковый фасад усадьбы.
# Восточная голубятня и флигель вместо единой постройки над улицей.
ESTATE=(36507990,36508120,36508144,1395940863,1396049448,1396049454,1396049455)
# Уточнения по паспортам старых домов. Там, где секции разные,
# это этажность самой высокой жилой секции. Ссылки в docs/academic.md.
FLOORS={35559666:14,35575133:12,39129816:14,35575080:16,35036956:6,35036957:6,
        30385574:17,44859559:14,35574963:5,35574966:5,
        35575084:2,40607358:2,30385898:5,35559674:3,36455492:14,
        36455484:16,30350699:16,35575020:5,35667913:5,35574830:8,
        325817225:1,35044092:2,35559799:5,288740115:5,92340234:3,35667898:5,
        230509282:1,230509286:1,230509287:1,387675269:2,387675263:2,387675279:1,39129833:5}
BRICK={35036437,288740115,40607358,35559674,30415233,30415234,36455497,35604073,35604071}
PANEL={92340234,30350699,36455484,30350947,30350951,30350955,30350956}
# Даты относятся к корпусу. Год открытия школы и год основания колледжа иные.
BUILT={30350950:1958,288740115:1953,35559799:1953,35574830:1984,35667898:1958,
       94611626:1960}
INSTITUTIONS={35559799:'dormitory',35044092:'office',288740115:'office',
              40607358:'kindergarten',30385898:'school',35559674:'office',
              230509282:'garages',230509286:'garages',230509287:'garages',
              54148161:'storage_tank',54148159:'storage_tank',54148160:'storage_tank',
              387675269:'office',387675263:'office',387675279:'industrial',
              94611626:'retail',39129833:'office',35036437:'public',35398808:'civic'}
# Оценки по функции и фотографиям. Не записывать как измеренную высоту.
# В INDUSTRY ключи OSM 2016, в PLANT идентификаторы адресной базы.
INDUSTRY={54148161:14,54148159:12,54148160:12,387675279:6}
PLANT={3062857:11,3062932:6.5,3062935:7,3062821:8.5}
# На Профсоюзной несколько павильонов заходят на полосу старого графа.
KIOSKS={99229976:(2.55,1.52),387678250:(1.5,.92),264359050:(1.47,.85)}
# В ранней съёмке несколько соседних домов обведены одной линией,
# а отдельные длинные здания разбиты на куски. Заменяем только всю группу.
BLOCKS={
    (44856831,):(44856831,90863711),
    (35604040,35604046):(35604040,387160223,387160224,35604046),
    (30350517,):(30350517,89489528), (30350519,):(30350519,316629895),
    (35574649,):(35574649,), (35036224,35036225):(35036224,),
    (35559727,35559736):(35559736,), (30350964,):(97795502,),
    (29705378,):(29705378,107518771), (35036762,):(35036762,),
    (35667831,):(35667831,), (35680217,30385576):(35680217,30385576,99241323),
    (46657143,35560442):(123425269,), (35559740,35559743):(466005085,),
    (35574748,):(-6706558,), (35604070,):(35604070,),
    (40607104,):(40607104,), (36507990,36508003,36508120,36508144):ESTATE,
    ():(109503861,94611626)
}
# Школа и общественные здания не входят в жилищный реестр.
# Контуры 2016 года подтверждают разбиение уже застроенных мест
# на Вавилова, Шверника, Губкина, Кржижановского, проспекте 60-летия.
CAMPUS={
    (44856809,):(44856809,99228346), (36455508,):(36455508,),
    (30385908,30385688):(123113457,), (35604029,):(35604029,94501541),
    (45743164,):(45743164,180058731), (37786994,37786995):(290248760,290248761),
    (35036962,):(126318340,117406921), (44859559,):(44859559,),
    (30415231,):(30415231,382946047), (46657135,46657149):(46657149,),
    (35575058,):(35575058,), (36455499,):(36455499,314660986),
    # Замена старых детсадов одним на проспекте и совмещение старых
    # прямоугольников с реальными крыльями школ, архива и колледжа.
    (36379198,36455481):(92340234,), (35559804,):(288740115,),
    (35667898,):(35667898,), (35667913,35667910):(35667913,),
    (35574830,):(35574830,), (35044092,):(35044092,), (45845918,):(325817225,),
    (44856811,):(44856811,382901038),
    # Стадион, наземная стоянка и участок подземного гаража с коробкой.
    # По меткам building=yes прежний генератор строил стены до 36 м.
    (29128010,35559619,35036218):()
}
# Сохраняем старые корпуса за площадью в старой конфигурации.
LEGACY={30350947,30350950,30350951,30350953,30350955,30350956}
# Связь между архивным ключом и уточнёнными атрибутами.
LINKS=CACHE/'academic-links.json'


def bounds():
    rid,loop=orjson.loads((CACHE/'academic-boundary.json').read_bytes())
    region=Polygon(loop)
    assert rid==1281220 and region.is_valid and 5.67e6<region.area<5.74e6
    return region


def nearby(path,region):
    result={}
    with (CACHE/(path+'.ndjson')).open('rb') as src:
        for line in src:
            kind,oid,t,pts,*_=orjson.loads(line)
            if kind!='home' or len(pts)<4:continue
            lon,lat=pts[0]
            if not (55.665<lat<55.713 and 37.543<lon<37.608):continue
            p=Polygon(xy_list(pts))
            if not p.is_valid:p=p.buffer(0)
            if p.geom_type!='Polygon' or p.area<15 or not region.contains(p.centroid):continue
            result[oid]=(p,t)
    return result


def detail(region,regs,paths,keys,old,index,skip,corrections):
    buffer=region.buffer(85)
    early=nearby('inventory',buffer)
    latest=nearby('recent',buffer)
    reserved=shp.STRtree([Polygon(v[3]) for v in corrections if buffer.contains(shp.Point(v[3][0]))])
    assigned={v[1] for v in corrections}
    stats=Counter()
    links={}
    extra=[]
    groups=BLOCKS|CAMPUS
    grouped={k:None for block in groups for k in block}
    # Во время отбора соседние корпуса, даже принадлежащие той же улице,
    # считаем самостоятельными препятствиями.
    with MATCHES.open('rb') as src:
        for j,line in enumerate(src):
            ly,file,i,seed,style,ht,x,z,moscow,v=orjson.loads(line)
            if not v or j in skip or not (-4400<x<-1040 and 4740<z<8750):continue
            if ly:
                if ly==1 and v[0][1] in KIOSKS:
                    year,oid,t,_,_=v[0]
                    shape=translate(old[j],*KIOSKS[oid])
                    corrections.append([year,oid,t,exterior(shape),[],True])
                    skip.add(j)
                continue
            if not shp.contains_xy(buffer,x,z):continue
            assert keys[j]==[ly,file,i,seed]
            year,oid,t,_,_=v[0]
            if year!=2009:continue
            if oid in grouped:
                grouped[oid]=j
                continue
            if oid in LEGACY:continue
            dest=REPLACE.get(oid,oid)
            if dest not in early or dest in assigned:continue
            p,tags=early[dest]
            modern,new=latest.get(dest,(None,{}))
            # Между тротуаром и торцом у излома Ферсмана оставляем проход.
            if dest==35604073:p=translate(p,.7,4.14)
            limit=2012 if dest in RENOVATED else 2009
            if max(dated(tags),dated(new),regs.get(full(tags),(0,0))[0])>limit:continue
            x0,z0=old[j].centroid.coords[0]
            cx,cz=p.centroid.coords[0]
            dist=math.hypot(x0-cx,z0-cz)
            score=translate(p,x0-cx,z0-cz).intersection(old[j]).area/max(p.area,old[j].area)
            if dest not in RENOVATED and (dist>16 or score<(.47 if oid in REPLACE or oid==35575044 else .68)):continue
            later=[]
            if modern is not None:
                overlap=modern.intersection(p).area/max(p.area,modern.area)
                if overlap>.732:later.append([2026,dest,new,[],round(100*overlap)])
            # Берём исходную форму там, где она точна. В противном случае
            # исправляем смещение вместе с основой для коллизий и поиска.
            move=dist>1.45 or score<.93 or dest!=oid
            if move:
                clash=[]
                for n in index.query(p,predicate='intersects'):
                    if n!=j and n not in skip and p.intersection(old[n]).area>1:clash.append(old[n])
                for n in reserved.query(p,predicate='intersects'):
                    clash.append(reserved.geometries[n])
                for n in paths.query(p,predicate='dwithin',distance=3.12):
                    clash.append(paths.geometries[n].buffer(3.12,quad_segs=3))
                clash.extend(o for o in extra if p.intersects(o))
                cut=p.difference(shp.union_all(clash)) if clash else p
                shape=max(parts(cut),key=lambda obj:obj.area,default=None)
                if shape is None or shape.area<.92*p.area or shape.interiors:move=False
            if move:
                shape=shape.simplify(.18)
                extra.append(shape)
                corrections.append([2016,dest,tags,exterior(shape),[],True])
                skip.add(j)
                assigned.add(dest)
                links['plan:'+str(dest)]=later
                stats['shift']+=1
            elif oid==dest:
                links['way:'+str(oid)]=[[2016,dest,tags,[],round(100*score)],*later]
                stats['kept']+=1
    latest.update(nearby('courts-2026',buffer))
    for block,identifiers in groups.items():
        retired={grouped[i] for i in block}
        assert None not in retired and not retired&skip,block
        for oid in identifiers:
            assert oid not in assigned,oid
            year=2016 if oid in early else 2026
            p,tags=(early if year==2016 else latest)[oid]
            # У д. 9 на Ивана Бабушкина высота переменная. Для целого
            # дома используем максимум 16 этажей по паспорту и OSM.
            if oid==40607104 or oid in ESTATE or oid==94611626:
                p,tags=latest[oid]
                year=2026
                if oid==40607104:assert tags['building:levels']=='16'
            if oid==94611626:
                # Стена универсама в плане 2016 совпадает с осью кольца 2009.
                # Прямоугольник основного объёма без пристроек. Отступ по
                # нормали к улице оставляет 4,5 м тротуара перед витринами.
                p=translate(p,-3.43,5.64)
            stamp=BUILT.get(oid,regs.get(full(tags),(0,0))[0])
            if block in CAMPUS:
                assert year==2016 and stamp<=2012,(oid,stamp)
            else:
                assert stamp and stamp<=2012 or oid==35680217 or oid in ESTATE,(oid,full(tags))
            assert dated(tags)<=2012
            # При расхождении в пару метров оставляем место для проезда.
            clash=[old[j] for j in index.query(p,predicate='intersects') if j not in skip and j not in retired]
            clash.extend(reserved.geometries[j] for j in reserved.query(p,predicate='intersects'))
            clash.extend(o for o in extra if o.intersects(p))
            clash.extend(paths.geometries[j].buffer(3.35,quad_segs=3)
                         for j in paths.query(p,predicate='dwithin',distance=3.35))
            cut=p.difference(shp.union_all(clash)) if clash else p
            shape=max(parts(cut),key=lambda obj:obj.area,default=None)
            assert shape is not None and shape.area>.88*p.area and not shape.interiors,(oid,p.area,cut.area)
            extra.append(shape)
            corrections.append([year,oid,tags,exterior(shape.simplify(.12)),[],True])
            assigned.add(oid)
            stats['group']+=1
            if year==2016 and oid in latest:
                modern,new=latest[oid]
                overlap=modern.intersection(p).area/max(p.area,modern.area)
                if overlap>.73 and dated(new)<=2012:
                    links['plan:'+str(oid)]=[[2026,oid,new,[],round(100*overlap)]]
        skip.update(retired)
    LINKS.write_bytes(orjson.dumps(links))
    print('Академический район',dict(stats),flush=True)


def variants(v,links):
    if not v:return v
    date,oid,t,holes,score=v[0]
    if oid in BRICK or oid in PANEL or oid in INSTITUTIONS or oid in BUILT:
        t=t.copy()
        if oid in BUILT:t['start_date']=str(BUILT[oid])
        if oid in BRICK:t['building:material']='brick'
        if oid in PANEL:t['building:material']='concrete'
        if oid in INSTITUTIONS:t['building']=INSTITUTIONS[oid]
        v=[[date,oid,t,holes,score],*v[1:]]
    if date==2009 and oid in LEGACY:
        if oid in ADDRESSES:t={**t,'addr:street':ADDRESSES[oid][0],'addr:housenumber':ADDRESSES[oid][1]}
        return [[date,oid,{**t,'building':'apartments','building:levels':'5'},holes,score]]
    if date==2009 and 'way:'+str(oid) in links:
        additions=links['way:'+str(oid)]
        v=[v[0],*additions,*[q for q in v[1:] if q[0] not in {a[0] for a in additions}]]
    elif date==2016 and len(v)==1 and 'plan:'+str(oid) in links:
        v=[v[0],*links['plan:'+str(oid)]]
    if oid in ADDRESSES:
        street,no=ADDRESSES[oid]
        v=[[date,oid,{**t,'addr:street':street,'addr:housenumber':no},holes,score],*v[1:]]
    return v
