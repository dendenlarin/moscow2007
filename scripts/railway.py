"""Перроны и оси путей на привокзальных участках."""
from pathlib import Path
import orjson
import osmium as osm
import sys
import re
import math
from shapely import LineString,Polygon,box,Point
from shapely.ops import substring
from osm09 import CACHE,xy_list


def extract(stamp,path):
    stream=(osm.FileProcessor(path).with_locations('sparse_mem_array')
            .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
            .with_filter(osm.filter.KeyFilter('railway','public_transport')))
    with (CACHE/f'rail-{stamp}.ndjson').open('wb') as out:
        count=0
        for o in stream:
            if len(o.nodes)<2:continue
            t=o.tags
            typ=t.get('railway') or t.get('public_transport')
            if typ not in ('rail','siding','platform') or 'tunnel' in t:continue
            if 'bus' in t or 'subway' in t or 'tram' in t:continue
            dt=re.match(r'(\d{4})',t.get('start_date',''))
            if dt and int(dt[1])>2009:continue
            p=o.nodes[0].location
            if not p.valid() or not (55.66<p.lat<55.85 and 37.47<p.lon<37.73):continue
            if any(not n.location.valid() for n in o.nodes):continue
            xy=xy_list([(n.lon,n.lat) for n in o.nodes])
            desc={k:t[k] for k in ('name','ref','service','bridge','tracks','width') if k in t}
            out.write(orjson.dumps([o.id,typ,desc,xy],option=orjson.OPT_APPEND_NEWLINE))
            count+=1
        print(stamp,count)


# В 2009-м одни платформы заданы осью, другие в более позднем
# срезе уже есть площадями. Внутренние размеры путей не подгоняем
# под современную схему МЦД. Выбираем только подходящие к вокзалу пути.
PLANS={
    'pavelRail':{
        2009:[],
        2016:[143768990,143768986,42231091,143768982,146021980,146021984,143775471,
              143775460,143775477,143775461,143868795,143868806,143868809,143868804,
              143868799,77501842,143868803]
    },
    'savelRail':{
        2009:[32930393,32930404,32930398],
        2016:[100876968,106514380,100877064,100877266,100877204,106514346,100877211,100877108]
    },
    'rigaRail':{
        2009:[],
        2016:[133164649,133164663,265273485]
    },
    'kurskRail':{
        2009:[],
        2016:[286856706,286856617,286856621,286856679,286856653,286856684,286856674,286856666,
              286856610,286856613,286856720,140917110,286856662,286856645,286856695,286856651,
              286856717,286856724,286856735]
    },
    'kazanRail':{
        2009:[],
        2016:[78549989,78549987,78608604,78549994,78608603,78537602,78532910,78537594,
              78532913,78537606,78532911,78549990,78549992,78549993,78549975,78549977,
              78741266,78741232,78741299,78741289,78741282,78741238,78741248,78741254]
    },
    'leningradRail':{
        2009:[4412180,30795403,39550567,39550570,39550566,39550561],
        2016:[88452329,88452326]
    },
    'yaroslavRail':{
        2009:[39545217,39545189,30795410,39550573,39550575,39545194,30795409,
              39550580,39545201,39550582,39545206,39545205,39545204,39545193,
              39545195,39545198,39551265,39545208,39545202,39545207,39551266],
        2016:[]
    },
    'kievRail':{
        2009:[],
        2016:[169913161,169913164,169913166,40847678,169913162,169913165,169913167,100796558]
    },
    'belRail':{
        2009:[33850281,33850277],
        2016:[169436505,100814227,55814854,100814219,158520952,158520949]
    }
}
CENTER={'pavelRail':(1305,2287),'savelRail':(-1968,-4991),
        'rigaRail':(761,-4718),'kurskRail':(2650,-848),
        'kazanRail':(2288,-2621),'leningradRail':(2181,-3021),
        'yaroslavRail':(2346,-2973),'kievRail':(-3386,775),'belRail':(-2508,-2855)}


def platform(coords):
    # Берём медиану между продольными сторонами перрона в пределах
    # каждой поперечной секции. Перронные пути Казанского близки к прямой.
    p=Polygon(coords).buffer(0)
    corners=list(p.minimum_rotated_rectangle.exterior.coords)
    a,b=max(zip(corners,corners[1:]),key=lambda v:math.dist(*v))
    length=math.dist(a,b)
    u,v=(b[0]-a[0])/length,(b[1]-a[1])/length
    mid=[]
    for i in range(math.ceil(length/15)+1):
        dist=.5+(length-1)*i/math.ceil(length/15)
        x,z=a[0]+u*dist,a[1]+v*dist
        section=p.intersection(LineString([(x-v*19,z+u*19),(x+v*19,z-u*19)]))
        if section.length>3:mid.append(section.centroid.coords[0])
    return LineString(mid),round(min(p.area/length-.78,5.1),1)


def riga_platform(p):
    # Обе платформы и торцевой проход нанесены одной буквой П.
    # Выделяем ветвь между первым и вторым путём до начала кривой.
    x,z,s,c=792.87,-4776.03,math.sin(1.63429),math.cos(1.63429)
    def world(u,v):return x+u*c+v*s,z-u*s+v*c
    poly=Polygon(p).buffer(0)
    pts=[]
    for u in range(-50,268,12):
        line=LineString([world(u,-37),world(u,-26.44)])
        island=poly.intersection(line)
        if island.length>3:pts.append(island.centroid.coords[0])
    return LineString(pts),4.8


def compile_plans():
    table={}
    for stamp in (2009,2016):
        by_id={}
        for name,plan in PLANS.items():
            for n in plan[stamp]:by_id[n]=name
        for line in (CACHE/f'rail-{stamp}.ndjson').open('rb'):
            ref,kind,t,p=orjson.loads(line)
            if ref not in by_id:continue
            label=by_id[ref]
            x,z=CENTER[label]
            g=LineString(p)
            width=0
            if kind=='platform':
                if ref==265273485:g,width=riga_platform(p)
                elif p[0]==p[-1]:g,width=platform(p)
                else:width=3.5
            if label=='kurskRail':g=g.intersection(Point(x,z).buffer(183))
            if math.dist((x,z),g.coords[0])>math.dist((x,z),g.coords[-1]):g=g.reverse()
            limit={78741289:218,143868795:249,143868806:235}.get(ref,340)
            g=substring(g,0,min(g.length,limit))
            # Концы поздних путей и ранних перронов совмещаем только
            # поперёк пути. В продольном направлении сохраняются оси.
            if ref==32930393:
                g=g.offset_curve(-1.36)
                width=3.14
            if ref in (286856724,286856735):width=4.02
            if ref==33850281:g=g.offset_curve(3.25)
            if ref==33850277:g=g.offset_curve(4.14)
            if ref in (78741282,78741248):width=3.94
            if ref==78741254:width=3.36
            if label=='belRail':
                # За концом перронов находится путепровод. Не создавать
                # наземную площадку в уровне подъезда к нему.
                g=g.intersection(box(-2702,-3090,-2346,-2620))
            g=g.simplify(.28)
            assert g.geom_type=='LineString' and g.length>10,(ref,g.geom_type)
            table[ref]={'ref':ref,'source':stamp,'width':width,
                        'p':[[round(a,1),round(b,1)] for a,b in g.coords]}
    plans={}
    for name,layers in PLANS.items():
        ids=layers[2009]+layers[2016]
        plans[name]=[table[k] for k in ids]
        if name=='kievRail':
            # Расчётный остров между путями 2 и 3. Оставляем по 2,7 м
            # с каждой стороны между осью соседнего пути и краем.
            a=LineString(table[169913164]['p'])
            b=LineString(table[169913166]['p'])
            pts=[]
            for t in (0,1):
                u,v=a.interpolate(t,normalized=True).coords[0]
                x,z=b.interpolate(t,normalized=True).coords[0]
                pts.append([round((u+x)/2,1),round((v+z)/2,1)])
            plans[name].append({'ref':0,'source':2016,'width':8.3,'p':pts})
        print(name,len(ids),'перронов',sum(row['width']>0 for row in plans[name]))
    Path('src/world/platforms.json').write_bytes(orjson.dumps(plans)+b'\n')


if __name__=='__main__':
    if len(sys.argv)>1:
        extract(2009,'.cache/moscow-091230.osm')
        extract(2016,sys.argv[1])
    compile_plans()
