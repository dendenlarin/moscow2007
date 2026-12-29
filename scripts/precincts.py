"""Проверенные участки, где служебные адреса и высота более поздней
застройки не описывают срез 2009 года. В исходных слоях ничего не меняем.
Одно основание используется для карты, физики и отдельной объёмной модели."""
from typing import NamedTuple
from pathlib import Path
import math
from collections import defaultdict
import orjson
from shapely import Polygon
from osm09 import CACHE,xy_list
from scenery import exterior


class Site(NamedTuple):
    year:int
    oid:int
    height:float
    levels:int=0
    date:int=0
    street:str=''
    number:str=''
    building:bool=False
    known:bool=True


# Готовность площадок и основания для выбора высот в docs/history.md.
# Год основания плана нужно отличать от даты ввода. У строек оцениваем
# высоту каркаса, не выводим её в качестве измеренной в справочнике.
quay='Пресненская набережная'
SITES={
    'west':Site(2026,-20250734,243,63,2009,quay,'12'),
    'east':Site(2026,-20250737,242,64,0,quay,'12Б',True,False),
    'baseW':Site(2026,-20250733,23,known=False),
    'baseE':Site(2026,-20250736,23,known=False),
    'link':Site(2026,-20250735,39,known=False),
    'moscow':Site(2026,449533855,302,76,2009,quay,'8 с1'),
    'peter':Site(2026,37448944,257,0,2009),
    'hall':Site(2026,37448943,76,0,2009),
    'podium':Site(2026,454962877,25,0,2009,known=False),
    'quayA':Site(2026,-13560920,85,17,2004,quay,'10 блок А'),
    'quayB':Site(2026,-13560919,127,27,2005,quay,'10 блок Б'),
    'quayC':Site(2026,-13560918,268,57,2007,quay,'10 блок С'),
    'imperia':Site(2026,52929377,208,building=True,known=False),
    'eurasia':Site(2026,-20250745,21,building=True,known=False),
    'mercury':Site(2026,52929368,26,building=True,known=False),
    'center':Site(2016,39678570,28,building=True,known=False),
    'north':Site(2026,35543227,108,0,2008,'Тестовская улица','10'),
    'tower2k':Site(2026,52520573,104,0,2001,'набережная Тараса Шевченко','23А'),
    'lobby':Site(2016,62711002,18,0,1997,known=False),
}
# На вокзалах внешний край дебаркадера может быть размечен как стена.
# План для коллизий отделяем от крыши и передаём его же в рабочий поток.
square='Комсомольская площадь'
zastava='площадь Тверская Застава'
STATIONS={
    'pavelRail':Site(2016,160409263,32,0,0,'Павелецкая площадь','1',known=False),
    'kurskRail':Site(2016,-1395483,24,0,0,'улица Земляной Вал','29',known=False),
    'rigaRail':Site(2016,37905328,26,0,0,'Рижская площадь','1',known=False),
    'savelRail':Site(2016,-1519141,19,2,0,'площадь Савёловского Вокзала','2',known=False),
    'kazanRail':Site(2026,-1309225,73,3,0,square,'2'),
    'leningradRail':Site(2016,-1736667,41.64,0,1851,square,'3',known=False),
    'yaroslavRail':Site(2016,-1397947,38,0,0,square,'5',known=False),
    'komMetro':Site(2026,-5428216,46,0,1952,square,'5А'),
    'kievRail':Site(2026,-2261797,54,0,1918,'площадь Киевского Вокзала','1'),
    'belRail':Site(2016,-1440812,26,0,0,zastava,'7',known=False),
}
# У этих зданий есть собственные объёмные модели. Контуры используются
# для физических границ, плана города и адресного поиска. Середина
# пропилей Парка Горького открыта, на земле у них только опоры.
SIGHTS={
    'darwinMain':Site(2026,35575163,25.4,3,1994,'улица Вавилова','57',known=False),
    'darwinHall':Site(2026,35575165,35.6,6,2007,'улица Вавилова','57 с2',known=False),
    'das':Site(2026,-3029491,49.83,16,1971,'улица Шверника','19',known=False),
    'gorkyEast':Site(2026,-3106811,8.03,1,1956,'улица Крымский Вал','9 с1',known=False),
    'gorkyWest':Site(2026,-3106812,8.03,1,1956,'улица Крымский Вал','9 с2',known=False),
    'krymskyGallery':Site(2026,-549066,26,3,1979,'улица Крымский Вал','10',known=False),
    'pekinHotel':Site(2026,-2142863,74,15,1956,'Большая Садовая улица','5/1',known=False),
    'tchaikovskyHall':Site(2026,-16682984,29.4,6,1940,'Тверская улица','31/4',known=False),
    'tagankaOld':Site(2026,52564728,19,2,0,'улица Земляной Вал','76/21 с1',known=False),
    'tagankaNew':Site(2026,52564730,28,3,1980,'улица Земляной Вал','76/21',known=False),
    'tagankaWing':Site(2026,842443983,13.6,3,0,'Верхняя Радищевская улица','19/3 с2',known=False),
    'tagankaMetro':Site(2026,37770006,13.5,3,1950,'Верхняя Радищевская улица','22Б',known=False),
    'tecHall':Site(2026,90863721,48.23,6,1952,'улица Вавилова','13 с1',known=False),
    'tecGate':Site(2026,45743161,10.06,2,1954,'улица Вавилова','13 с5',known=False),
    'tecCool1':Site(2026,54147868,50),
    'tecCool2':Site(2026,54147869,50),
    'tecCool3':Site(2026,54147849,50),
    'tecCool4':Site(2026,54147850,50),
    'tecCool5':Site(2026,54147851,50),
    'tecCool6':Site(2026,54147852,50),
}
# Два примыкающих корпуса взамен прежнего объединённого пятна 5А.
ANNEX={
    'satire':Site(2026,-16682983,16,2,0,'Триумфальная площадь','2 с1',known=False),
    'belHall':Site(2016,-1441509,13,0,0,zastava,'5 к1'),
    'belWing':Site(2016,-1440819,14,0,0,zastava,'5А',known=False),
}


def station_plan(name,p):
    if name=='kazanRail':
        # Под кровлей 3657929 и секциями 3662115, 21916863 свободен
        # весь нижний габарит. Вход в выемку открыт с восточной стороны.
        def pt(x,z):
            c,s=math.cos(-2.814),math.sin(-2.814)
            return (2270+c*x+s*z,-2729-s*x+c*z)
        p=p.difference(Polygon([pt(-99,-191),pt(68.2,-191),pt(68.2,-29),pt(-99,-29)]))
    if name=='leningradRail':
        # Уточнение торца по обмерам с сохранением оси и глубины входа.
        def pt(x,z):
            c,s=math.cos(.355),math.sin(.355)
            return (2222+c*x+s*z,-2897-s*x+c*z)
        p=p.union(Polygon([pt(x+1,z) for x,z in [(-26.45,-10.39),(26.45,-10.39),
                                                    (26.45,9.3),(-26.45,9.3)]]))
    assert p.geom_type=='Polygon' and not p.interiors
    return p.simplify(.28)


# На этих участках достаточно уже имеющегося контура. Адрес, дату
# и оценочную отметку верха проверяем отдельно от современного здания.
# Ключ включает старый слой, поэтому у бассейна остаётся план до 2014 г.
SQUARE={
    (0,'1_-1',222,41654):(2002,33),  # ТК «Атриум», контур 27566774
    (0,'-1_-1',573,62146):(1993,33),
    (2,'0_-1',36,15232):(0,3),
}
VENUES={
    (0,'-3_1',118,36561):('24 с1',1956,48),
    (0,'-3_1',109,36562):('24 с2',1956,25),
    (0,'-3_1',112,36563):('24 с3',1956,22),
    (0,'-2_2',10,36977):('24 с4',1956,17),
    (1,'-2_2',32,17517):('24 с5',1979,22),
}

# Ключ (слой, блок, порядковый номер, сокращённый идентификатор OSM).
# Замены и исключения никогда не выбираются просто по высоте или радиусу.
OMIT={
    # Дарвиновский музей, ДАС и ТЭЦ-20. Позднее КРУЭ не показываем.
    (2,'-2_3',114,54651),(0,'-2_3',97,54653),(2,'-1_3',65,14835),
    (0,'-2_2',174,64569),(0,'-2_2',197,64585),
    *((1,'-2_2',i,s) for i,s in [(217,30825),(179,48995),(218,15132),(222,15133),(257,60943)]),
    *((1,'-1_2',i,s) for i,s in [(20,15113),(21,15114),(22,15115),(54,15116)]),
    # Парк Горького и ЦДХ, Триумфальная площадь, Таганка.
    (2,'-1_1',78,32055),(2,'-1_1',6,26619),(2,'-1_0',85,26620),(0,'-1_0',277,13258),
    (0,'-1_-1',100,39303),(0,'-1_-2',154,39302),(0,'-1_-2',209,56161),
    (0,'1_0',12,21270),(1,'1_0',19,4856),
    # Павелецкий, Курский, Рижский и Савёловский.
    (0,'0_1',183,30521),(0,'1_-1',241,40403),(0,'0_-3',110,25520),(0,'-1_-3',1,31311),
    # Казанский, вестибюль «Комсомольской», Ярославский, Ленинградский.
    *((0,'1_-2',i,s) for i,s in [(42,52204),(16,52208),(15,52206),(20,52212)]),
    (0,'-2_0',39,46205),(0,'-2_-2',245,34240),(0,'-2_-2',277,31022),
    # Контуры ансамбля с внутренними дворами. Второй четырёхугольник
    # старого Арсенала — бывшее отверстие, ошибочно принятое за дом.
    *((0,'-1_-1',i,s) for i,s in [(522,47934),(523,26385),(524,47932),
        (525,14489),(556,47936),(557,54380),(558,14486),(575,43639),(576,14487)]),
    # Кремль. Ось 2009 г., прясла и башни собраны в fortress.ts.
    # В позднем слое часть прясел размечена как обычные дома.
    *((2,'-1_-1',i,s) for i,s in [(5,49950),(6,45218),(7,48654),(8,51617),
        (97,48652),(100,49935),(111,46359),(112,49933),(113,49907),(114,49926),
        (115,48238),(119,49934),(121,45211),(124,45201)]),
    *((2,'0_-1',i,s) for i,s in [(12,45216),(13,49974),(48,45202),(49,45210)]),
    *((2,'-1_0',i,s) for i,s in [(4,45209),(5,45205),(6,45206),(84,49928),
        (86,18036),(87,49922),(89,49911)]),
    *((2,'0_0',i,s) for i,s in [(1,45204),(7,18303),(8,49940),(9,49931)]),
    # Воскресенские ворота, Иверская часовня, Мавзолей.
    (0,'-1_-1',571,29942),(1,'-1_-1',947,64007),(0,'-1_-1',574,44208),
    # Внутренний овал арены был размечен как отдельное здание.
    (0,'-3_1',119,36973),
    # Столицы, три корпуса на набережной, Федерация, центральное ядро.
    *((0,'-3_0',i,s) for i,s in [(64,27888),(74,27887),(57,22000),(56,21609),
        (63,49580),(61,15350),(62,15371),(55,29290)]),
    (0,'-3_-1',14,22715),
    # Планы Эволюции, IQ-квартала и ОКО ещё не соответствуют силуэту.
    (1,'-3_-1',231,5472),
    *((1,'-3_0',i,s) for i,s in [(101,43703),(119,20038),(120,48162),(129,23480),
        (144,30195),(155,20030),(156,22367),(157,20036),(167,58586),(183,26237)]),
}


def sight_plan(name,p):
    # Крыши в исходных планах выступают над открытыми входами.
    # Сквозные проходы между опорами задаём на уровне тротуара.
    def rect(x,z,a,left,top,right,bottom):
        c,s=math.cos(a),math.sin(a)
        return Polygon([(x+u*c+v*s,z-u*s+v*c)
                        for u,v in [(left,top),(right,top),(right,bottom),(left,bottom)]])
    if name=='das':
        return p.difference(rect(-1554.99,6660.5,-.514166,-39.2,9.24,36.6,15))
    if name=='tchaikovskyHall':
        return Polygon([(-1530.6,-2087.4),(-1504.3,-2059.3),(-1442.7,-2125),(-1470.9,-2151.4)])
    if name=='tagankaMetro':
        return rect(2092.53,841.92,1.225719,-9.19,-16.195,9.19,16.195)
    return p


def special():
    # Сначала берём постоянные контуры, затем отдельно стоящие секции.
    wanted=defaultdict(dict)
    sites=SITES|STATIONS|ANNEX|SIGHTS
    for name,item in sites.items():
        wanted[item.year][item.oid]=name
    # Градирни обозначены man_made=tower и отсутствуют в списке зданий.
    from academic_items import current
    data={wanted[2026][oid]:exterior(Polygon(loop)) for oid,t,loop,*_ in current()['ways']
          if t.get('man_made')=='tower' and wanted[2026].get(oid,'').startswith('tecCool')}
    holes={}
    for stamp,path in [(2026,'recent'),(2026,'courts-2026'),(2026,'sections-2026'),
                       (2016,'inventory'),(2016,'courts-2016')]:
        for raw in (CACHE/(path+'.ndjson')).open('rb'):
            k,num,t,pts,*inner=orjson.loads(raw)
            name=wanted[stamp].get(num)
            if not name or k not in ('home','part'):continue
            if name in data:continue
            p=Polygon(xy_list(pts))
            if not p.is_valid:p=p.buffer(0)
            if name in SIGHTS:p=sight_plan(name,p)
            assert p.geom_type=='Polygon' and p.area>50,(name,num)
            if name in SIGHTS and inner:
                holes[name]=[exterior(Polygon(xy_list(ring)).simplify(.18)) for ring in inner[0]
                             if len(ring)>3 and p.contains(Polygon(xy_list(ring)))]
            data[name]=exterior(station_plan(name,p) if name in STATIONS else p.simplify(.18))
    assert data.keys()==sites.keys(),sites.keys()-data.keys()
    entries=[]
    models={}
    terminals={}
    for name,site in sites.items():
        points=data[name]
        tags={'building':'office','height':str(site.height),'building:material':'glass'}
        if name not in SITES:
            kind='train_station'
            if name.startswith('tec'):kind='industrial'
            elif name=='das':kind='dormitory'
            elif name in SIGHTS or name=='satire':kind='public'
            tags={'building':kind}
            if site.known:tags['height']=str(site.height)
        if name=='das':tags.update({'building:material':'concrete','building:colour':'white'})
        if site.street and site.number:
            tags.update({'addr:street':site.street,'addr:housenumber':site.number})
        if site.date:tags['start_date']=str(site.date)
        if site.levels:tags['building:levels']=str(site.levels)
        entries.append([site.year,site.oid,tags,points,holes.get(name,[]),True])
        if name in ANNEX or name in SIGHTS:continue
        if name in STATIONS:
            terminals[name]={'ref':site.oid,'source':site.year,'height':site.height,
                             'p':[[round(x,1),round(z,1)] for x,z in points]}
            continue
        models[name]={'ref':site.oid,'source':site.year,'p':[q for pt in points for q in pt],
                      'height':site.height,'levels':site.levels,'construction':site.building}
    Path('src/models/sights/station-plans.json').write_bytes(orjson.dumps(terminals)+b'\n')
    return entries,models
