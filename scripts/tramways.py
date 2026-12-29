"""Одиночные пути, оборотные петли и путепроводы архива 30.12.2009."""
from math import hypot
from collections import Counter
from shapely import LineString,STRtree
from osm09 import load,CACHE
from current_tram import align

def routes():
    city=load()
    for key,(t,nodes) in city.ways.items():
        if t.get('railway')!='tram' or 'tunnel'in t:continue
        pos=[city.points[n] for n in nodes if n in city.points]
        if len(pos)>1:yield key,t,pos

def parallel(p,q):
    # На коротких участках Вавилова в радиус поиска попадают даже
    # продолжения той же улицы. Проекции должны идти вдоль второго пути.
    a,m,b=[p.interpolate(f,normalized=True) for f in (.22,.5,.78)]
    if not all(1.05<q.distance(v)<6.9 for v in (a,m,b)):return False
    span=.56*p.length
    return .8*span<abs(q.project(a)-q.project(b))<1.2*span

# Самостоятельные пролёты. Дистанции от начала размеченного моста,
# метры над уровнем моря. Отметки оценены по рельефу и просвету снизу.
# Конец профиля уходит чуть ниже поверхности, слияние происходит на склоне.
OVERPASSES=[
    # Малый Донбасский путепровод и эстакада над Варшавским шоссе.
    ([50203,18000,12062,12064,12306],1,
     [(0,175),(90,177),(215,178.5),(300,179.1),(450,178.6),(512,178.3),(592,176.1),(699,173.1)]),
    # Через Рижское направление у улицы Космонавта Волкова.
    ([7047,56536,56537,56538],2,
     [(-115,169),(-24,172.9),(16,173.9),(46,174.2),(87,173),(179,166.9)]),
    # Улица Панфилова, нижний трамвайный путь, затем Малое кольцо.
    ([56539,29407,31133,31132],2,
     [(-143,163.7),(-54,168.3),(8,170.8),(39,171.35),(70,170.94),(130,169.7),(196,168)]),
    # Старый Волоколамский путепровод у Покровского-Стрешнева.
    ([1455,37480,37481],1,
     [(-123,156.8),(-34,160.2),(16,161.4),(50,161.74),(98,161.2),(135,160.55)]),
    # 1-й Ростокинский мост через Яузу.
    ([36882,21414,21413],1,
     [(-35,135.1),(15,135.8),(48,136.02),(94,135.71),(151,134.58)]),
]


def viaducts(rows):
    paths={oid%65536:coords for oid,_,coords in rows}
    lines=['export const tramDecks=[']
    for ways,first,heights in OVERPASSES:
        axis=[]
        for i,k in enumerate(ways):
            if i==first:start=LineString(axis).length
            pts=paths[k]
            if axis:assert tuple(axis[-1])==tuple(pts[0])
            axis.extend(pts[1:] if axis else pts)
        path=LineString(axis)
        stations={d for d,_ in heights}
        dist=-start
        for a,b in zip(axis,axis[1:]):
            dist+=hypot(b[0]-a[0],b[1]-a[1])
            if heights[0][0]<dist<heights[-1][0] and min(abs(d-dist) for d in stations)>.45:
                stations.add(dist)
        lines.append('  {ways:['+','.join(map(str,ways))+'],axis:[')
        for d in sorted(stations):
            x,z=path.interpolate(start+d).coords[0]
            for (p,y),(q,h) in zip(heights,heights[1:]):
                if p<=d<=q:
                    lines.append(f'    [{x:.1f},{z:.1f},{y+(h-y)*(d-p)/(q-p):.2f}],')
                    break
        lines.append('  ]},')
    return '\n'.join(lines+ [']',''])

def write(rows):
    assert max(Counter(oid%65536 for oid,*_ in rows).values())==1
    paths=[LineString(v) for _,_,v in rows]
    tree=STRtree(paths)
    through={tuple(v) for _,_,pts in rows for v in pts[1:-1]}
    one_way={tuple(v) for _,t,pts in rows if t.get('oneway')=='yes' for v in (pts[0],pts[-1])}
    single=[]
    spans=[]
    for i,((oid,t,pts),p) in enumerate(zip(rows,paths)):
        if t.get('bridge')=='yes':spans.append(oid%65536)
        nearby=tree.query(p,predicate='dwithin',distance=6.9)
        paired=any(parallel(p,paths[j]) for j in nearby if j!=i)
        # Отдельные съезды и петли, в том числе у Черёмушкинского кольца.
        # У короткой перемычки один конец может продолжать односторонний путь.
        ends={tuple(pts[0]),tuple(pts[-1])}
        link=p.length<200 and 'highway' not in t and (
            ends<=through or p.length<25 and bool(ends&through) and (ends-through)<=one_way)
        if paired or link or t.get('oneway')=='yes' or t.get('service') in ('siding','yard') or p.is_ring:
            single.append(oid%65536)
    # Рассматриваем подходы только возле общего пролёта. Отдельная
    # длинная линия трамвая может успеть пересечь несколько развязок.
    separate={45384,*(k for ways,_,_ in OVERPASSES for k in ways)}
    shared=[tuple(round(z) for z in path.bounds) for (oid,_,_),path in zip(rows,paths)
            if oid%65536 in spans and oid%65536 not in separate]
    # На шоссе Энтузиастов у дороги есть тег моста, у линии 50980 его нет.
    # На Свободы подход к путепроводу продолжается ещё по линии 1447.
    shared.extend([(5460,-35,5580,61),(-10644,-8193,-10587,-7960)])
    print(len(paths),len(single),len(spans),round(sum(p.length for p in paths)/1000,1))
    out='// Москва 30.12.2009, Академический 26.12.2026, генератор scripts/tramways.py\n'
    for title,ids in [('singleTrack',single),('tramBridges',spans)]:
        out+='export const '+title+'=new Set([\n'
        for i in range(0,len(ids),15):
            out+='  '+','.join(map(str,sorted(ids)[i:i+15]))+',\n'
        out+='])\n'
    out+='export const sharedSpans=[\n'
    for box in sorted(shared):out+='  ['+','.join(map(str,box))+'],\n'
    out+=']\n'
    (CACHE.parent/'src/world/tramways.ts').write_text(out+viaducts(rows))

if __name__=='__main__':write(align(routes()))
