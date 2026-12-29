"""Въезды Академического. Уличный граф и его идентификаторы сохраняются.
У каждого выхода есть ребро улицы и точная доля вдоль него. Маршрут
внутри двора рассчитывается только для его жителей и посетителей.
"""
from collections import Counter, defaultdict
from heapq import heappush, heappop
import math
import gzip,struct
import numpy as np
import orjson
import shapely as shp
from shapely import STRtree, Point, LineString, Polygon
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from academic_survey import buildings, regions
from academic import bounds
from elevation import roads
from housing import INDUSTRIAL
from current_blocks import EDUCATION,GARAGE
from scenery import RAIL, TRAM, LOT, PATH, PITCH, WATER, PAVING
from roads import TUNNEL, BRIDGE, NO_TRAFFIC
from quays import half_width
from markings import street_paint
from profiles import read
from volumes import decode
from osm09 import OUT, CACHE, pack

SCHOOLS=sum(EDUCATION.values())
# У этих учреждений от двери идут несколько дорожек. Указываем только
# последний участок от калитки до проезда, с любым порядком вершин.
GATE_WALKS={
    ('Новочерёмушкинская улица','3'):(1153207998,(-1957.6,6691.8)),  # 10265134485
    ('Большая Черёмушкинская улица','14А'):(1297162394,(-1977.2,7249.7)),  # 10287264443
}


def main_roads(area,archways=False):
    pts,edges,names=roads()
    flags=edges['attr']
    # На подъезде к мосту отдельный высотный профиль начинается ещё до
    # первого пролёта. Земляной проезд в таком месте не является выездом.
    with gzip.open(OUT/'relief.bin') as src:
        head=orjson.loads(src.read(struct.unpack('<I',src.read(4))[0]))
    raised=np.zeros(len(pts),dtype=bool)
    raised[[n for n,cm in head['levels'] if cm]]=True
    raised[head.get('abutments',[])]=True
    usable=(flags&15)<11
    # Тупики допустимы, отдельные несвязанные проезды 2009 не считаем улицей.
    links=coo_matrix((np.ones(int(usable.sum()),dtype='i1'),
                      (edges['a'][usable],edges['b'][usable])),shape=(len(pts),len(pts)))
    _,groups=connected_components(links,directed=False)
    connected=groups==np.argmax(np.bincount(groups))
    attr=flags&15
    active=connected&shp.contains_xy(area,*pts.T)&~raised
    ground=flags&(BRIDGE|TUNNEL)==0
    # Дворовые арки в этом слое — сквозные проезды на уровне земли.
    # Их стены проверяются по опорам, а не по проекции верхних этажей.
    if archways:ground|=(attr==8)&(flags&(BRIDGE|TUNNEL)==TUNNEL)
    ids=np.flatnonzero(active[edges['a']]&~raised[edges['b']]&(attr<10)&(attr>=2)&ground&
                       ((flags&NO_TRAFFIC==0)|(attr==7)|(attr==8)))
    a,b=pts[edges['a'][ids]],pts[edges['b'][ids]]
    shape=shp.linestrings(np.stack((a,b),axis=1))
    widths=np.array([half_width(int(flags[i])) for i in ids])
    return ids,STRtree(shape),widths


def features(area,store=None):
    for i,j,key in regions(area):
        for layer in ('archive','infill','grounds'):
            rows=store.tiles.get((i,j),[]) if store and layer=='grounds' else read(layer+'/'+key+'.bin')
            for kind,style,size,seed,*loop in rows:
                if kind not in (PATH,PITCH,WATER,RAIL,TRAM,LOT) and not (kind==PAVING and style==1):continue
                points=decode(loop,i,j)
                geom=LineString(points) if kind in (PATH,RAIL,TRAM) else Polygon(points)
                if not area.contains(geom.centroid):continue
                if not geom.is_valid:geom=geom.buffer(0)
                yield kind,style,seed,geom,size


def crossing_ramps(lines,decks,tracks,streets):
    # Ось из исходного проезда ориентирована в сторону двора. Машина
    # сходит с бетона только за дальней кромкой обеих трамвайных ниток.
    result=[]
    for seed,deck in decks:
        axis=next(p for ref,p in lines if ref==seed and deck.contains(p.centroid))
        a,b=[np.array(axis.coords[i]) for i in (0,-1)]
        def gap(p):return Point(p).distance(streets.geometries[streets.nearest(Point(p))])
        if gap(a)>gap(b):a,b=b,a
        u=(b-a)/np.linalg.norm(b-a)
        curb=b
        for line in tracks:
            if not deck.intersects(line):continue
            zone=line.buffer(3.72).intersection(LineString([a,b+u*6]))
            for p in shp.get_coordinates(zone):
                if (p-curb)@u>0:curb=p
        result.append([seed,*[round(v*100) for v in [*a,*b,*curb,deck.area/axis.length]]])
    return result


def survey(store=None):
    area=bounds().buffer(46)
    homes=list(buildings(area.buffer(120),solid=True))
    solids=[g for _,g,_,_ in homes]
    lines=[]
    narrow_ends={}
    tracks=[]
    decks=[]
    # Подходы от крыльца записаны с ключом корпуса. Отбираем их при
    # чтении покрытия, вместе с проходами через размеченные ворота.
    walks={key[3]:[] for key,_,row,_ in homes if row[7]&SCHOOLS}
    for oid,_ in GATE_WALKS.values():walks[oid%65536]=[]
    for kind,style,seed,p,size in features(area,store):
        if kind==PATH and style==2:
            lines.append((seed,p))
            if size:
                # У тротуара раструб должен сходиться к ширине двора.
                # Ключ в той же сетке дециметров, что и узлы графа.
                for x,z in (p.coords[0],p.coords[-1]):
                    narrow_ends[round(x*10),round(z*10)]=size/20
        if kind==PATH and style==4 and seed in walks:walks[seed].append(p)
        if kind in (WATER,PITCH):solids.append(p)
        if kind==RAIL:solids.append(p.buffer(1.7))
        if kind==TRAM:tracks.append(p)
        if kind==PAVING and style==1:decks.append((seed,p))
    ramps=[]
    if decks:
        ramps=crossing_ramps(lines,decks,tracks,main_roads(area)[1])
        # Из зоны запрета вырезаем место настила. С учётом зазора 2,58 м
        # это оставляет на переезде коридор ±0,63 м для оси машины.
        openings=shp.union_all([p for _,p in decks]).buffer(1.05)
        tracks=[p.difference(openings) if p.intersects(openings) else p for p in tracks]
    return area,[p for _,p in lines],STRtree(solids),STRtree(tracks),ramps,walks,narrow_ends


def segments(lines):
    pieces=shp.get_parts(shp.union_all(lines,grid_size=.1))
    seen=set()
    for piece in pieces:
        coords=list(piece.coords)
        for a,b in zip(coords,coords[1:]):
            if a==b:continue
            key=(a,b) if a<b else (b,a)
            if key not in seen:
                seen.add(key)
                yield key


def make_graph(area,lanes,solids,tracks):
    ids,streets,widths=main_roads(area.buffer(100),archways=True)
    def clear(line,road=None):
        if len(solids.query(line,predicate='dwithin',distance=1.47)):return False
        for k in tracks.query(line,predicate='dwithin',distance=2.58):
            # Въезд с края проезжей части с совмещённым трамвайным путём.
            # Через обособленные рельсы новую связь не прокладываем.
            if road is None or streets.geometries[road].distance(tracks.geometries[k])>widths[road]-1.4:
                return False
        return True
    plain=[ab for ab in segments(lanes) if clear(LineString(ab))]
    pieces=[LineString(ab) for ab in plain]
    edges=STRtree(pieces)
    neighbours=defaultdict(set)
    for a,b in plain:
        neighbours[a].add(b)
        neighbours[b].add(a)
    gates={}
    ties=[]
    # При небольшом несовпадении планов концы с покрытием шириной
    # 4,32 м могут соприкасаться, даже если их осевые линии не пересеклись.
    for q,out in neighbours.items():
        n=len(out)
        p=Point(q)
        close=streets.query(p,predicate='dwithin',distance=14)
        matches=[]
        for i in close:
            line=streets.geometries[i]
            gap=p.distance(line)
            if gap>widths[i]+(2.07 if n==1 else .27):continue
            s=line.project(p,normalized=True)
            at=line.interpolate(s,normalized=True)
            if gap<.06 or clear(LineString([p,at]),i):
                matches.append((gap,int(ids[i]),round(s,6)))
        if matches:
            _,road,t=min(matches)
            gates[q]=(road,t)
            continue
        if n>2:continue
        near=[]
        for j in edges.query(p,predicate='dwithin',distance=3.92):
            line=pieces[j]
            dist=p.distance(line)
            if dist<.06 or n==2 and dist>1.3 or any(end in out for end in line.coords):continue
            a=line.interpolate(line.project(p))
            if clear(LineString([p,a])):near.append((dist,a.coords[0]))
        if near:ties.append(LineString([q,min(near)[1]]))
    # Разрезаем и те пересечения с улицей, где на плане двора не было узла.
    for j,line in enumerate(pieces):
        split=[]
        for i in streets.query(line,predicate='crosses'):
            road=streets.geometries[i]
            p=line.intersection(road)
            q=tuple(round(v,1) for v in p.coords[0])
            if not any(math.dist(q,end)<3.1 and end in gates for end in line.coords):
                gates[q]=(int(ids[i]),round(road.project(p,normalized=True),6))
                split.append((line.project(p),q))
        if split:pieces[j]=LineString([line.coords[0],*[q for _,q in sorted(split)],line.coords[-1]])
    adjacent=defaultdict(list)
    for a,b in segments(pieces+ties):
        if not clear(LineString([a,b])):continue
        length=math.dist(a,b)
        adjacent[a].append((b,length))
        adjacent[b].append((a,length))
    # Связные части без подтверждённого выезда остаются только видимым покрытием.
    dist={}
    queue=[]
    for node in sorted(gates):
        if node in adjacent:heappush(queue,(0,node,node))
    while queue:
        cost,src,node=heappop(queue)
        if node in dist:continue
        dist[node]=(cost,src)
        for nxt,m in adjacent[node]:
            if nxt not in dist:heappush(queue,(cost+m,src,nxt))
    by_node={p:i for i,p in enumerate(sorted(dist))}
    ports={q:i for i,q in enumerate(sorted(gates.keys()&dist.keys()))}
    nodes=[[round(x*10),round(z*10),ports[dist[x,z][1]]] for x,z in by_node]
    # Продольное направление при переносе машины — в сторону выезда.
    routes=[[i,by_node[b]] if dist[a][0]>dist[b][0] else [by_node[b],i]
            for a,i in by_node.items() for b,_ in adjacent[a] if a<b]
    exits=[[by_node[p],*gates[p]] for p in ports]
    length=sum(t for a in dist for _,t in adjacent[a])*.5
    print('узлы',len(nodes),'рёбра',len(routes),'стыки',len(ties),'выезды',len(exits),
          'доступно',round(length),'из',round(sum(p.length for p in lanes)))
    lost=[(p,q) for p in adjacent if p not in by_node for q,_ in adjacent[p] if p<q]
    return dict(nodes=nodes,edges=routes,gates=exits),lost


def entrances_at_curb(data,area,narrow_ends):
    """Проекция дворового проезда на край проезжей части. Общая ось
    нужна и для плавного раструба во дворе, и для выреза в бордюре.
    """
    pts,edges,_=roads()
    flags=edges['attr']
    doors=[]
    ways=defaultdict(list)
    nodes=[(x/10,z/10) for x,z,_ in data['nodes']]
    for a,b in data['edges']:
        ways[a].append(b)
        ways[b].append(a)
    def add(i,p,q,width,node=None,other=None):
        start,end=pts[edges[i]['a']],pts[edges[i]['b']]
        r=end-start
        length=math.hypot(*r)
        if length<.1:return
        x,z=r/length
        a,b=p-start
        dx,dz=q[0]-p[0],q[1]-p[1]
        d=x*dz-z*dx
        if abs(d)<max(.09,.18*math.hypot(dx,dz)):return
        side=1 if d>0 else -1
        half=half_width(int(flags[i]))
        t=(half*side-(x*b-z*a))/d
        slope=max(-1.6,min(1.6,(x*dx+z*dz)/abs(d)))
        # На очень коротких звеньях следующий участок часто продолжает
        # тот же проезд. Оставляем центр ворот на фактической линии.
        at=x*a+z*b+(x*dx+z*dz)*t
        if t< -1.5 or at< -half-4 or at>length+half+4:return
        # Если оба узла лежат на улице, продолжение этого звена до
        # противоположного тротуара даёт несуществующий зеркальный въезд.
        if other in ports and (t-1)*abs(d)>.015:return
        # Не растягиваем короткий тупик через весь тротуар до стены дома.
        depth=0
        if other is not None:
            tail=[j for j in ways[other] if j!=node]
            end=q if not tail else nodes[tail[0]] if len(tail)==1 and len(ways[tail[0]])==1 else None
            if end is not None:
                run=side*(x*(end[1]-start[1])-z*(end[0]-start[0]))-half
                if run<5.8:depth=round(max(1.6,run)*10)
        doors.append([int(i),side,round(at*10),round(slope*100),round(width*10),depth])
    ports={k for k,_,_ in data['gates']}
    for k,i,_ in data['gates']:
        if flags[i]&TUNNEL:continue
        x,z,_=data['nodes'][k]
        half=narrow_ends.get((x,z),2.16)
        for other in ways[k]:add(i,np.array(nodes[k]),nodes[other],half,k,other)
    # Часть проездов входит непосредственно в граф улиц, включая въезд
    # напротив Ферсмана. Их нет среди конечных точек дворового графа.
    ids,_,_=main_roads(area.buffer(25))
    main=defaultdict(list)
    for i in ids:
        if flags[i]&15>=7:continue
        for n in (edges[i]['a'],edges[i]['b']):main[n].append(i)
    for k in ids:
        if flags[k]&15 not in (7,8):continue
        a,b=edges[k]['a'],edges[k]['b']
        for u,v in ((a,b),(b,a)):
            if u not in main:continue
            i=min(main[u],key=lambda j:-(flags[j].item()>>4&15))
            add(i,pts[u],pts[v],half_width(int(flags[k])))
    # У бордюра могут стыковаться два звена улицы. Одну воронку
    # рисуем один раз, но разрыв нужен на всех пересекаемых кромках.
    unique=[]
    for row in sorted(doors):
        if unique and unique[-1][:2]==row[:2] and row[2]-unique[-1][2]<19:continue
        unique.append(row)
    lips=[]
    keys=[]
    def at(i,side):
        a,b=pts[[edges[i]['a'],edges[i]['b']]]
        u=(b-a)/math.dist(a,b)
        return a,u,np.array([-u[1],u[0]])*side
    for i in set(ids)|{row[0] for row in unique}:
        if flags[i]&15>=7:continue
        for side in (-1,1):
            a,u,v=at(i,side)
            off=v*(half_width(int(flags[i]))+.16)
            lips.append(LineString([a+off,pts[edges[i]['b']]+off]))
            keys.append((int(i),side))
    borders=STRtree(lips)
    centers=[]
    cuts=[]
    for i,side,t,r,w,depth in unique:
        a,u,v=at(i,side)
        p=Point(a+u*(t*.1)+v*half_width(int(flags[i])))
        centers.append(p)
        fan=p.buffer(w*.1*math.hypot(1,r*.01)+1.62)
        for j in borders.query(fan,predicate='intersects'):
            line=lips[j]
            part=line.intersection(fan)
            lo,hi=sorted(line.project(Point(q)) for q in (part.coords[0],part.coords[-1]))
            if hi-lo>.01:cuts.append([*keys[j],math.floor(lo*10),math.ceil(hi*10)])
    # Между двумя близкими раструбами оставляем общее покрытие.
    tree=STRtree(centers)
    for row,p in zip(unique,centers):
        if len(tree.query(p,predicate='dwithin',distance=4.8))>1:row.append(1)
    print('Въезды',len(unique),'прерывания бордюра',len(cuts))
    return unique,sorted(cuts)

def address_stops(data,area,solids,walks):
    # За ключ берём целочисленные координаты из справочника игры.
    by_address=defaultdict(list)
    for street,rows in read('addresses.bin'):
        for no,x,z,*_ in rows:
            if -4400<x<-1180 and 4600<z<8750:by_address[street,no].append((x,z))
    points=[(x/10,z/10) for x,z,_ in data['nodes']]
    lanes=STRtree([LineString([points[a],points[b]]) for a,b in data['edges']])
    def school_stop(geom,row):
        # Поиск от ближайшей стены уводит за глухую ограду. Берём конец
        # прохода только на доступной оси. Ключ проверяем по положению.
        oid,gate=GATE_WALKS.get((row[12],row[13]),(row[2],None))
        for path in walks.get(oid%65536,()):
            start=Point(path.coords[0])
            tip=Point(path.coords[-1])
            if gate:
                marker=Point(gate)
                if tip.distance(marker)<=.1:tip=start
                elif start.distance(marker)>.1:continue
            elif geom.distance(start)>3.6:continue
            if len(solids.query(tip,predicate='dwithin',distance=2.4)):continue
            line=lanes.geometries[lanes.nearest(tip)]
            if line.distance(tip)<.08:
                # Последний флаг отличает подход к калитке от обычной
                # проекции на ближайший к центру дома проезд.
                return [round(tip.x*10),round(tip.y*10),1]
    entrances={}
    for i,j,file in regions(area):
        houses=read('housing/'+file+'.bin')
        if len(houses)<4:continue
        layers=[read('archive/'+file+'.bin'),read('infill/'+file+'.bin'),houses[0]]
        for layer,index,seed,_,_,_,doors in houses[3]:
            if not doors:continue
            loop=decode(layers[layer][index][4:],i,j)
            for k,t in zip(doors[0::2],doors[1::2]):
                wall=LineString([loop[k-1],loop[k]])
                entrances.setdefault((layer,file,index,seed),[]).append(wall.interpolate(t*.1))
    result={}
    identified=0
    for key,geom,row,_ in buildings(area):
        # Адрес нужен и у входа в школу, библиотеку или музей. Не заводим
        # игрока к техническим сараям. Для гаража с адресом остановку
        # выбираем на проезде у ворот по тому же правилу, что у дома.
        if not row[12] or not row[13] or row[7]&INDUSTRIAL or row[4]==7 and not row[7]&GARAGE:continue
        center=geom.centroid
        house=min(by_address[row[12],row[13]],key=lambda v:center.distance(Point(v)),default=None)
        if not house or center.distance(Point(house))>12:continue
        if row[7]&SCHOOLS:
            stop=school_stop(geom,row)
            if stop:
                result[house]=stop
                identified+=int(key in entrances)
                continue
        # Сначала берём выход в полуплоскости реального подъезда. Если
        # дверей нет, ищем короткий свободный подход от края дома.
        candidates=[]
        doors=entrances.get(key)
        for door in doors or [geom]:
            for i in lanes.query(door,predicate='dwithin',distance=32 if doors else 23):
                line=lanes.geometries[i]
                if line.length<6.4:continue
                q=shp.shortest_line(door,line)
                t=max(3.1,min(line.length-3.1,line.project(Point(q.coords[1]))))
                stop=line.interpolate(t)
                walk=shp.shortest_line(door,stop)
                if walk.length<1.6 or walk.length>33:continue
                # Обрезаем первые 65 см у порога для проверки просвета.
                step=walk.interpolate(.65)
                path=LineString([step,stop])
                if len(solids.query(path,predicate='dwithin',distance=.29)):continue
                score=walk.length+.13*stop.distance(center)
                candidates.append((score,round(stop.x*10),round(stop.y*10)))
        if not candidates:continue
        _,x,z=min(candidates)
        result[house]=[x,z]
        identified+=int(bool(doors))
    print('остановки у домов',len(result),'из них у размеченных входов',identified)
    return [[*key,*v] for key,v in sorted(result.items())]


def bake(store=None):
    area,lanes,solids,tracks,ramps,walks,narrow_ends=survey(store)
    data,lost=make_graph(area,lanes,solids,tracks)
    data['ramps']=ramps
    data['houses']=address_stops(data,area,solids,walks)
    data['entries'],data['curbs']=entrances_at_curb(data,area,narrow_ends)
    data['paint'],data['fills']=street_paint()
    pack(OUT/'access.bin',orjson.dumps(data))
    (CACHE/'access-lost.json').write_bytes(orjson.dumps(lost))
    print('access.bin',(OUT/'access.bin').stat().st_size,'байт')


if __name__=='__main__':bake()
