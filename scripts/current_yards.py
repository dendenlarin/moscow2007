"""Мебель, ограды и заполнение дворов. Одна подготовка при сборке.

Положения объектов OSM отделены от примерных посадок и карманов.
Для последних проверяем площади, входы, коридоры движения и зазоры.
"""
from collections import Counter,defaultdict
from pathlib import Path
import orjson
from math import hypot,floor,cos,sin
from zlib import crc32
import numpy as np
import shapely as shp
from shapely import LineString,Point,STRtree
from shapely.ops import substring
from academic import bounds
from academic_survey import buildings
from courtyard_detail import avoid,lines,touches
from district_access import main_roads,features
from scenery import PATH,PAVING,PITCH,RAIL,TRAM,LOT,WATER,TREE,YARD,PARK,WORKS
from volumes import decode
from housing import CURRENT,INDUSTRIAL,RESIDENTIAL,STUDY
from current_blocks import EDUCATION
from osm09 import CHUNK
from residents import residents

BENCH,BIN,LAMP,WASTE,PARKED,EMPTY,FENCE,BIKES=range(1,9)
SCHOOL_FENCE,LAWN_FENCE,CONCRETE,GATE,BARRIER=range(9,14)
FURNITURE={'bench':BENCH,'waste_basket':BIN,'lamp':LAMP,
           'waste_disposal':WASTE,'bicycle_parking':BIKES}
SPACE={BENCH:1.04,BIN:.3,LAMP:.24,WASTE:1.6,BIKES:1.19}

# Мощение перед общественными зданиями. Границы приблизительные по фото,
# встраиваем между видимой кромкой стены, тропинками и краем проезда.
# Внутри не ставим случайные ограждения, парковочные ряды и растительность.
FORECOURTS={
    # «Севастополец», включая проход от крыльца к подъездной дороге.
    9368:[(-2490.2,7932.3),(-2462.3,7915.7),(-2456.2,7925.8),(-2464.6,7930.8),
          (-2462.8,7933.7),(-2469.1,7937.4),(-2470.8,7934.5),(-2484.1,7942.5)],
    # К ступеням музея подводит тротуар с левой стороны.
    40213:[(-2251.2,7588.2),(-2276.4,7573.8),(-2275.1,7571.6),(-2263.9,7579.1),
           (-2255.2,7581.2),(-2249.2,7584.6)],
    4841:[(-3289.4,7223),(-3300.4,7216.3),(-3297.4,7211.5),(-3294.1,7213.6),
          (-3292,7210.1),(-3287.7,7212.7),(-3289.8,7216.2),(-3286.5,7218.2)],
    54101:[(-3246.5,7740.3),(-3258.6,7733),(-3255.6,7728),(-3243.5,7735.4)]
}

# Для дворов без внутренней сети восстановлены короткие подходы от
# свободного края здания к ближайшей дорожке. У офиса на Гримау, 6,
# у учебного корпуса 6А, на Ивана Бабушкина, 15 к5 и у подписанных ниже
# проходов есть точки ворот. Остальные калитки предполагаемые. Ключ —
# seed корпуса для основного входа, номер узла для отдельной калитки.
SCHOOL_WALKS={
    10:[(-3041.5,6534.9),(-3057.1,6493.3)],
    17473:[(-2510.7,6245.7),(-2506.5,6256.5)],
    17482:[(-2948.8,6240.5),(-2939.8,6218)],
    17485:[(-2885.4,6164.4),(-2901.2,6176.4)],
    # Вавилова, 51. Общие ворота 13049517749 школы и ограды 218839299.
    17987:[(-3414.6,6409.6),(-3428.8,6395.7),(-3431.4,6393.2)],
    24191:[(-3479.5,7333.2),(-3446.1,7353),(-3444.1,7354.2)],
    24192:[(-3388.5,7389.8),(-3362.8,7405.6)],
    # Новочерёмушкинская, 39 к3. От западных ворот 3614945794 к тротуару.
    24349:[(-2757,8351.5),(-2760.7,8347.1),(-2766,8344.4),(-2780.9,8343.8)],
    28615:[(-2452.3,7056.8),(-2447.6,7067.1)],
    28620:[(-2507.3,7007.5),(-2508.8,6995.8)],
    28622:[(-2230.1,6628.9),(-2230.9,6620.7)],
    28623:[(-2251.5,6615.8),(-2243.6,6612.6)],
    29295:[(-2506.1,6566.2),(-2495.0,6549.7)],
    30015:[(-3895,7508.7),(-3886.3,7514)],
    30017:[(-3864.6,7457.5),(-3855.4,7463.1)],
    30024:[(-3730.1,7606),(-3717.2,7582)],
    38789:[(-2588.3,8363.5),(-2599.8,8383.1)],
    39099:[(-2785.2,7708.1),(-2791.1,7717.9)],
    40574:[(-3481.2,6833.4),(-3474.9,6837.1)],
    42523:[(-1686.6,6587.9),(-1670.4,6565.4)],
    # Винокурова, 13А. Ворота 1710194095 напротив крыльца.
    42538:[(-1773.4,6922.9),(-1776.8,6913.8),(-1781.7,6910.8)],
    # От боковой калитки до стыка 100006375 и 158895380. Иначе низкая
    # газонная ограда встаёт сразу за проёмом в основном заборе.
    1710194093:[(-1746.9,6927.1),(-1744.6,6923)],
    42540:[(-1856.7,6717.5),(-1867.1,6711.1)],
    57904:[(-2549.6,6500.8),(-2590.2,6512),(-2591.4,6511.2)],
    57906:[(-2487.6,6537.6),(-2494.0,6534.1),(-2500.4,6546.2)],
    63979:[(-2654.3,8242.1),(-2669,8227.1)],
}


def along(line,d):
    p=line.interpolate(max(0,d-.5))
    q=line.interpolate(min(line.length,d+.5))
    dx,dz=q.x-p.x,q.y-p.y
    length=hypot(dx,dz) or 1
    return dx/length,dz/length


def door_paths(homes,paths,lanes,streets,barriers,gaps,estimated):
    """От дверей к дорожке или проезду. Ось пешеходной полосы нужна
    и для покрытия, и для выреза в газонной ограде."""
    from profiles import read
    from shapely.ops import nearest_points
    porches=orjson.loads(Path('src/world/academic-porches.json').read_bytes())
    school=sum(EDUCATION.values())
    dest=STRtree([*paths,*lanes,*streets])
    roadside=STRtree(streets)
    drives=STRtree(lanes)
    by_file={}

    def approach(origin,u,v,inferred):
        candidates=[]
        for j in dest.query(origin,predicate='dwithin',distance=27):
            if inferred and j>=start_street:continue
            q=nearest_points(dest.geometries[j],origin)[0]
            distance=origin.distance(q)
            if distance<1.53:return 0,None
            front=(q.x-origin.x)*u+(q.y-origin.y)*v
            if front<=.38*distance:continue
            # Если координат нет, отдаём предпочтение дворовому проезду.
            # Никогда не тянем воображаемую тропу до середины улицы.
            cost=distance*1.38-front*.38
            if inferred and j<start_lane:cost+=3
            candidates.append((cost,q))
        for cost,target in sorted(candidates,key=lambda v:v[0]):
            route=LineString([origin,target])
            if not touches(barriers,route,.98):return cost,route
        return 40,None

    start_lane=len(paths)
    start_street=start_lane+len(lanes)
    for (layer,key,index,seed),home,t,n in homes:
        if not t[7]&CURRENT or home.geom_type!='Polygon':continue
        education=t[7]&school
        entries=None
        if n:
            if key not in by_file:
                by_file[key]={(r[0],r[1]):r[-1] for r in read('housing/'+key+'.bin')[3]}
            entries=by_file[key][layer,index]
        elif education:
            entries=porches.get(str(seed),[])
            if not entries:continue
        elif not t[7]&RESIDENTIAL or t[7]&(STUDY|INDUSTRIAL) or t[3]<85 or t[5]==1:continue
        outline=list(home.exterior.coords)[:-1]
        sign=1 if home.exterior.is_ccw else -1
        walls=[]
        for i,(bx,bz) in enumerate(outline):
            x,z=outline[i-1]
            dx,dz=bx-x,bz-z
            length=hypot(dx,dz)
            walls.append((x,z,dx/max(.01,length),dz/max(.01,length),length))

        def step(i,offset):
            x,z,dx,dz,_=walls[i]
            u,v=sign*dz,-sign*dx
            depth=2.12 if education else 1.35
            p=Point(x+dx*offset*.1+u*depth,z+dz*offset*.1+v*depth)
            return p,u,v

        if entries is not None:
            for i,offset in zip(entries[::2],entries[1::2]):
                if i>=len(walls) or walls[i][4]<1:continue
                p,u,v=step(i,offset)
                if education:
                    gaps.append(p.buffer(3.55))
                    if seed in SCHOOL_WALKS:continue
                _,route=approach(p,u,v,False)
                if route is not None:yield seed,route
            continue

        # Сравниваем продольные фасады. Точки в одном ряду, с прежним
        # шагом модели. В списке подъездов с карты их нет.
        longest=max(w[-1] for w in walls)
        best=None
        for i,(*_,length) in enumerate(walls):
            if length<7:continue
            groups=min(7,max(1,floor(length/26+.5)))
            costs,doors,routes=[],[],[]
            for k in range(groups):
                offset=round(length*10*(k+.5)/groups)
                p,u,v=step(i,offset)
                if touches(barriers,p,1.12) or touches(drives,p,2.25) or touches(roadside,p,.34):continue
                cost,route=approach(p,u,v,True)
                if cost>=40:continue
                doors.extend((i,offset))
                # Со стороны главной улицы обычно витрины. У коротких
                # крыльев бывает выход только на торец, оставляем его запасным.
                front=LineString([p,(p.x+u*42,p.y+v*42)])
                costs.append(cost+(14 if touches(roadside,front) else 0))
                if route is not None:routes.append(route)
            if not doors:continue
            score=(sum(costs)+30*(groups-len(costs)))/groups+16*(1-length/longest)
            if length<.45*longest:score+=21
            if best is None or score<best[0]:best=(score,doors,routes)
        if best:
            _,doors,routes=best
            estimated[key].append([layer,index,seed,doors])
            for route in routes:yield seed,route


def save_estimates(estimated):
    # Отдельная секция той же ячейки. Навигатор, статистика и справка
    # о доме по-прежнему используют только входы, отмеченные на карте.
    from osm09 import OUT,pack
    from profiles import read
    for key,rows in estimated.items():
        name='housing/'+key+'.bin'
        data=read(name)
        while len(data)<5:data.append([])
        pack(OUT/name,orjson.dumps([*data[:5],rows]))
    return sum(len(row[3])//2 for rows in estimated.values() for row in rows)


def decorate(store,src):
    area=bounds()
    zone=area.buffer(26)
    count=Counter()
    homes=list(buildings(zone.buffer(40)))
    walls=[p for _,p,_,_ in homes]
    flats=STRtree([p for _,p,t,_ in homes if not t[7]&INDUSTRIAL and t[3]>=85])
    streets,road_tree,widths=main_roads(zone.buffer(60))
    asphalt=list(shp.buffer(road_tree.geometries,widths,quad_segs=3))
    paths=[]
    lanes=[]
    clearance=[]
    courts=[]
    for kind,style,seed,p,size in features(zone,store):
        if kind==PATH and style in (5,6):
            # Это беговая дорожка, без кустов и дворовых ламп вдоль бровки.
            courts.append(p.buffer(1.65))
        elif kind==PATH and style==2:
            lanes.append(p)
            # У 23 к4 на Новочерёмушкинской ограда 111093381 идёт вдоль
            # проезда в 2,35 м от оси. С учётом 0,24 м в fence оставляем
            # 2,30 м, иначе пропадает вся секция между двумя поворотами.
            if size:clearance.append(size/20)
            elif seed==35036203%65536 and p.distance(Point(-2492,7724))<1:clearance.append(2.06)
            else:clearance.append(2.64)
        elif kind==PATH:paths.append(p)
        elif kind in (PITCH,LOT,WATER):courts.append(p)
        elif kind in (RAIL,TRAM):asphalt.append(p.buffer(2.7))
    for seed,loop in FORECOURTS.items():
        pad=shp.Polygon(loop)
        store.polygon(PAVING,pad,seed)
        courts.append(pad)
    # Вставляем до вырезания проходов в оградах и посадки кустов.
    for seed,points in SCHOOL_WALKS.items():
        store.line(PATH,points,seed,4)
        paths.append(LineString(points))
    # На пути к двери не создаём новые калитки сквозь уже размеченные
    # капитальные стены. Автоматы с парковкой и кустами увидят проход.
    borders=[LineString(loop) for _,t,loop,*_ in src['ways']
             if t.get('barrier') in ('fence','wall','retaining_wall') and len(loop)>1]
    barriers=STRtree([*walls,*courts,*borders,*asphalt[len(widths):]])
    # У кафе на проспекте, 8А современная ограда 323887780 пересекает
    # восстановленную дорожку. Оставляем калитку до тротуара.
    gaps=[Point(-2663.58,5495.42).buffer(2.62)]
    estimated=defaultdict(list)
    for seed,walk in door_paths(homes,paths,lanes,asphalt[:len(widths)],barriers,gaps,estimated):
        store.line(PATH,list(walk.coords),seed,4)
        paths.append(walk)
        count['approaches']+=1
        count['approachMetres']+=round(walk.length)
    main=STRtree(asphalt)
    walks=STRtree(paths)
    drives=STRtree(lanes)
    open_space=STRtree([*walls,*courts,*asphalt])
    paving=STRtree([*walls,*asphalt])
    trees=[]
    green=[]
    for (i,j),rows in store.tiles.items():
        if not zone.intersects(shp.box(i*CHUNK,j*CHUNK,(i+1)*CHUNK,(j+1)*CHUNK)):continue
        for kind,style,_,_,*loop in rows:
            if kind==TREE and style!=8:trees.append(Point(decode(loop,i,j)[0]))
            if kind in (PARK,WORKS):
                poly=shp.Polygon(decode(loop,i,j))
                green.append(poly if poly.is_valid else poly.buffer(0))
    furniture=[]
    lamps=[]
    gates=[]
    def place(typ,seed,p,dx,dz):
        pts=[(p.x-dx,p.y-dz),(p.x+dx,p.y+dz)]
        store.add(YARD,typ,0,seed,pts,p.coords[0])
        count[typ]+=1
    for oid,x,z,t in src['nodes']:
        if not shp.contains_xy(zone,x,z):continue
        p=Point(x,z)
        barrier=t.get('barrier')
        if barrier in ('gate','lift_gate','entrance','wicket_gate','kissing_gate','sliding_beam'):
            # У школы на Новочерёмушкинской обе точки помечены gate,
            # но проход 10265134485, в отличие от 2983674654, пешеходный.
            foot=barrier in ('wicket_gate','kissing_gate') or t.get('motor_vehicle',t.get('vehicle'))=='no'
            gaps.append(p.buffer(2.15 if foot else 3.1))
            if not foot and barrier in ('lift_gate','gate'):gates.append((p,oid,barrier))
        if t.get('entrance'):gaps.append(p.buffer(2.45))
        typ=FURNITURE.get('lamp' if t.get('highway')=='street_lamp' else t.get('amenity'))
        if not typ:continue
        space=SPACE[typ]
        if touches(paving,p,space) or touches(drives,p,2.2+space):continue
        if typ==WASTE and touches(walks,p,1.89):
            # Сохраняем контейнерную площадку рядом с меткой, на газоне.
            normal=walks.geometries[walks.nearest(p)]
            u,v=along(normal,normal.project(p))
            options=[Point(x+v*h,z-u*h) for h in (1.35,-1.35,2.28,-2.28,3.54,-3.54)]
            p=next((q for q in options if not touches(walks,q,1.89) and not touches(drives,q,3.95)
                    and not touches(open_space,q,1.84)),None)
            if p is None:continue
            x,z=p.x,p.y
        near=walks if typ in (BENCH,BIN,BIKES) else drives
        line=near.geometries[near.nearest(p)]
        d=line.project(p)
        dx,dz=along(line,d)
        q=line.interpolate(d)
        if (q.y-z)*dx<(q.x-x)*dz:dx,dz=-dx,-dz
        place(typ,oid,p,dx,dz)
        furniture.append(p.buffer(space))
        if typ==LAMP:lamps.append(p)
    # Не запираем ворота. Даже при отсутствии отдельной точки калитки
    # дорожка или проезд проходят сквозь ограду.
    strips=shp.buffer(np.array(lanes,dtype=object),clearance,quad_segs=3).tolist()
    pathsides=shp.buffer(np.array(paths,dtype=object),1.26,quad_segs=2).tolist()
    fences=[]
    unsafe=STRtree([*gaps,*strips,*pathsides,*asphalt,*furniture,*walls])
    def fence(oid,line,style):
        for run in lines(avoid(unsafe,line.simplify(.23),.24)):
            if run.length<2.2:continue
            fences.append(run)
            store.line(YARD,list(run.coords),oid,style)
            count['fenceMetres']+=round(run.length)
            count[{SCHOOL_FENCE:'schoolFence',LAWN_FENCE:'lowFence',CONCRETE:'wall'}.get(style,'railings')]+=round(run.length)
    # Отношение школы и набор линий той же ограды могут совпадать.
    # Первой сохраняем её внешнюю границу, общую сторону рисуем один раз.
    campus=[]
    schoolyards=[]
    other=[]
    for oid,t,loop,*_ in src['ways']:
        if t.get('indoor') or t.get('building'):continue
        school=t.get('amenity') in EDUCATION and loop[0]==loop[-1]
        if not school and t.get('barrier') not in ('fence','wall','retaining_wall'):continue
        line=LineString(loop)
        if not area.contains(line.centroid):continue
        if school or oid==161171209:
            for run in lines(avoid(STRtree(campus),line,.43)):
                if run.length>2:fence(oid,run,SCHOOL_FENCE)
            campus.append(line)
            if loop[0]==loop[-1]:schoolyards.append(shp.Polygon(loop).buffer(0))
            continue
        style=FENCE
        if t.get('barrier') in ('wall','retaining_wall') or t.get('fence_type')=='concrete':style=CONCRETE
        elif t.get('height') in ('2','2.5','3') or t.get('leisure')=='pitch':style=SCHOOL_FENCE
        elif t.get('fence_type') in ('railing','split_rail') or t.get('leisure')=='playground':style=LAWN_FENCE
        other.append((oid,line,style))
    border=STRtree(campus)
    for oid,line,style in other:
        for run in lines(avoid(border,line,1.15)):
            if run.length>2:fence(oid,run,style)
    # Открытые створки или поднятая стрела в местах реальных въездов.
    posts=STRtree([*walls,*asphalt,*furniture,*courts])
    for p,oid,kind in gates:
        if not area.contains(p):continue
        if touches(drives,p,1.65):
            line=drives.geometries[drives.nearest(p)]
        else:
            # Подходы к аркам уже входят в граф улиц. Для них нужна
            # точная привязка узла ворот и место под обе стойки.
            i=road_tree.nearest(p)
            line=road_tree.geometries[i]
            if widths[i]>2.4 or line.distance(p)>.08:continue
        s=line.project(p)
        for ds in (0,-.85,.85,-1.75,1.75):
            if not 0<=s+ds<=line.length:continue
            dx,dz=along(line,s+ds)
            q=line.interpolate(s+ds)
            ends=[Point(q.x-j*dz,q.y+j*dx) for j in (-2.77,2.77)]
            if any(touches(posts,v,.36) or touches(drives,v,2.38) or touches(walks,v,.61) for v in ends):continue
            place(BARRIER if kind=='lift_gate' else GATE,oid,q,dx,dz)
            furniture.extend(v.buffer(.25) for v in ends)
            break
    # Лёгкие ограждения по краям площадок, с разрывами там, где подходят
    # дорожки. Пропускаем уже ограждённые места и не перекрываем стоянки.
    mapped=STRtree(fences)
    for oid,t,loop,*_ in src['ways']:
        if t.get('leisure')!='playground' or t.get('barrier') or loop[0]!=loop[-1]:continue
        poly=shp.Polygon(loop)
        if not area.contains(poly.centroid) or poly.area<50:continue
        edge=poly.buffer(.42,quad_segs=2).boundary
        for run in lines(avoid(mapped,edge,2)):
            if run.length<5:continue
            # Оставляем второй проход, даже когда его нет на плане.
            for part in lines(run.difference(run.interpolate(.34,normalized=True).buffer(1.7))):
                if part.length>3.1:fence(oid,part,LAWN_FENCE)
    # Для разметки пропускаем уже нанесённые стоянки, пешеходные входы,
    # ответвления проездов и участки вдоль глухой промзоны.
    # На территории школы оставляем только стоянки, нанесённые на карту.
    # Фонари и деревья не зависят от того, для кого закрыт въезд.
    schools=STRtree(schoolyards)
    fixed=STRtree([*walls,*courts,*gaps,*asphalt,*pathsides,*trees,*furniture,*fences])
    bays=[]
    cells=defaultdict(list)
    def occupied(p,r,bins=cells,size=8):
        i,j=floor(p.x/size),floor(p.y/size)
        return any(p.distance(q)<r for x in range(i-1,i+2) for z in range(j-1,j+2)
                   for q in bins.get((x,z),()))
    def reserve(p):
        cells[floor(p.x/8),floor(p.y/8)].append(p)
    for drive in lanes:
        if drive.length<13 or not touches(flats,drive,34):continue
        # Изменение одного въезда не меняет цвет и место машин по всему району.
        x,z=drive.coords[0]
        rng=np.random.default_rng([1281220,abs(round(x*10)),abs(round(z*10))])
        for j in np.arange(6.6,drive.length-4.1,21.6):
            pos=drive.interpolate(j)
            if not area.contains(pos):continue
            dx,dz=along(drive,j)
            sign=1 if rng.random()<.5 else -1
            if rng.random()>.44:continue
            for side in (sign,-sign):
                found=0
                for m in (-1,0,1,2):
                    d=j+m*5.74
                    if d<3.6 or d>drive.length-3.6:continue
                    axis=drive.interpolate(d)
                    if abs((axis.x-pos.x)*dz-(axis.y-pos.y)*dx)>.32:continue
                    p=Point(axis.x-dz*side*3.47,axis.y+dx*side*3.47)
                    if occupied(p,5.55):continue
                    route=LineString([(p.x-dx*1.77,p.y-dz*1.77),(p.x+dx*1.77,p.y+dz*1.77)])
                    if touches(drives,route,3.28) or touches(fixed,route,1.39) or touches(schools,route,1.4):continue
                    reserve(p)
                    bays.append(route.buffer(1.34,quad_segs=2))
                    typ=PARKED if rng.random()<.66 else EMPTY
                    place(typ,int(rng.integers(65536)),p,dx*side*2.88,dz*side*2.88)
                    found+=1
                if found:break
    # Светильники ставим у края проезда. Расстановка на улицах отдельная.
    light_spots=STRtree(lamps)
    extras=[]
    lights=defaultdict(list)
    # При добавлении проезда не переставляем заборы в остальных дворах.
    lane_keys=[crc32(drive.wkb) for drive in lanes]
    for i,drive in zip(lane_keys,lanes):
        if drive.length<23:continue
        for d in np.arange(11,drive.length-4,38):
            dx,dz=along(drive,d)
            q=drive.interpolate(d)
            p=Point(q.x+dz*2.85,q.y-dx*2.85)
            if not area.contains(p) or occupied(p,3.8) or touches(light_spots,p,26):continue
            if touches(fixed,p,.47) or touches(main,p,8) or touches(drives,p,2.52):continue
            if not touches(flats,p,36):continue
            if occupied(p,29,lights,30):continue
            lights[floor(p.x/30),floor(p.y/30)].append(p)
            extras.append(p)
            place(LAMP,i,p,dx,dz)
    # Укладываем короткие секции вдоль проездов. Сначала выделяем
    # реальную стоянку, входы и тропинки, затем заполняем свободный край.
    lawn=STRtree([*fences,*bays,*extras,*courts,*trees,*furniture,*gaps])
    for i,drive in zip(lane_keys,lanes):
        if drive.length<18 or not touches(flats,drive,39) or i%3==1:continue
        side=1 if i%2 else -1
        for row in lines(drive.offset_curve(side*3.02,quad_segs=2)):
            if not area.contains(row.centroid):continue
            for run in lines(avoid(lawn,row,1.08)):
                if run.length<7:continue
                for piece in lines(avoid(unsafe,run,.25)):
                    if piece.length<7:continue
                    fence(i+517,substring(piece,1.5,min(27,piece.length-1.6)),LAWN_FENCE)

    # Берёзы, липы и тополя в жилых кварталах. Сетка с нерегулярным
    # шагом, свободные полосы под тротуары и входы. Пропускаем готовые
    # парки и промышленные площадки. Вычисляем маски целыми массивами.
    x,z,r,t=area.bounds
    rng=np.random.default_rng(1281220)
    step=10
    xy=np.mgrid[x:r:step,z:t:step].reshape(2,-1).T
    xy+=rng.uniform(-3.35,3.35,xy.shape)
    xy=xy[shp.contains_xy(area,*xy.T)]
    points=shp.points(xy)
    def contains(idx,padding,samples=points):
        mask=np.zeros(len(samples),dtype=bool)
        mask[idx.query(samples,predicate='dwithin',distance=padding)[0]]=True
        return mask
    safe=contains(flats,49)&~contains(open_space,2.45)&~contains(drives,3.2)&~contains(walks,1.56)
    safe&=~contains(STRtree([*green,*fences,*furniture,*gaps,*bays,*extras]),.85)
    safe&=~contains(STRtree(trees),4.4)
    seeds=rng.integers(65536,size=len(xy))
    for (x,z),key in zip(xy[safe],seeds[safe]):
        seed=int(key)
        # Группы деревьев одного вида с отдельными вкраплениями.
        family=(floor(x/34)*13+floor(z/45)*31)%12
        if seed%3==0:family=seed//11%12
        style=(1,1,1,2,2,2,3,3,4,4,5,6)[family]
        store.add(TREE,style,0,seed,[(x,z)])
        count['planted']+=1
    # Сирень и низкие кусты. Сохраняем проход перед крыльцами и обзор
    # у выездов. В исходнике есть и проезды без отдельного PATH.
    edges=list(fences)
    occupied_areas=[*bays,*courts,*furniture,*gaps]
    reserved=[*shp.buffer(walls,3.65,quad_segs=3),*shp.buffer(asphalt,7.25,quad_segs=3)]
    seats=('bench','table','picnic_table')
    leisure=('pitch','fitness_station','playground','picnic_table','outdoor_seating')
    parking=('parking','parking_space','parking_entrance')
    for _,tags,loop,*_ in src['ways']:
        if tags.get('indoor') or tags.get('tunnel') or tags.get('bridge'):continue
        road=tags.get('highway')
        if tags.get('landuse') in ('grass','meadow','village_green'):
            edges.append(LineString(loop))
        elif (tags.get('landuse')=='flowerbed' or tags.get('leisure') in leisure
              or tags.get('amenity') in parking or (road and tags.get('area')=='yes')):
            if len(loop)>=4 and loop[0]==loop[-1]:occupied_areas.append(shp.Polygon(loop))
        elif road in ('service','living_street'):
            reserved.append(LineString(loop).buffer(2.64,quad_segs=3))
        elif road in ('footway','path','pedestrian','steps','cycleway'):
            reserved.append(LineString(loop).buffer(1.26,quad_segs=2))
        elif tags.get('amenity') in seats or tags.get('barrier')=='hedge':
            reserved.append(LineString(loop).buffer(1.25))
    for _,x,z,tags in src['nodes']:
        if tags.get('leisure') in leisure or tags.get('amenity') in parking:
            reserved.append(Point(x,z).buffer(4))
        elif tags.get('amenity') in seats or tags.get('man_made')=='planter':
            reserved.append(Point(x,z).buffer(1.35))
    shrubs=STRtree([*fences,*extras,*trees,*pathsides,*strips,*reserved,
                    *shp.buffer(occupied_areas,1.3,quad_segs=3)])
    inside=area.buffer(-.55)
    shp.prepare(inside)
    rows=[]
    for walk in paths:
        if walk.length<12:continue
        # Одна и та же сторона при перестановке и развороте дорожек.
        walk=walk.normalize()
        key=crc32(walk.wkb)
        if key%7==0:continue
        side=1 if key%2 else -1
        for line in lines(walk.offset_curve(side*2.52,quad_segs=2)):
            if not area.contains(line.centroid):continue
            for run in lines(avoid(shrubs,line,.82)):
                if run.length<5.4:continue
                n=max(1,int(run.length//18))
                for j in range(n):
                    offset=(j+.12)*run.length/n
                    end=min(offset+6+(key*31+j*19)%12,(j+.92)*run.length/n)
                    if end-offset<3:continue
                    span=substring(run,offset,end).simplify(.34)
                    if not inside.contains(span):continue
                    rows.append(span)
                    store.line(TREE,list(span.coords),key*97+j,9)
                    count['shrubsMetres']+=round(span.length)
    # Отдельные кусты и группы по 2–4 у торцов домов, палисадников и оград.
    # Между центрами не меньше 7 м. Вся короткая ось должна уместиться
    # с запасом на крону, округление координат и разброс побегов в land.ts.
    x,z,r,t=area.bounds
    rng=np.random.default_rng([1281220,9])
    centres=np.mgrid[x+step/2:r:step,z+step/2:t:step].reshape(2,-1).T
    centres+=rng.uniform(-1.35,1.35,centres.shape)
    samples=shp.points(centres)
    near=contains(flats,35,samples)
    near&=contains(flats,21,samples)|contains(STRtree(edges),8,samples)
    planted=STRtree([*green,*rows,*points[safe]])
    angles=rng.uniform(0,2*np.pi,len(centres))
    keys=rng.integers(65536,size=len(centres))
    for (x,z),angle,key in zip(centres[near],angles[near],keys[near]):
        seed=int(key)
        n=(1,2,2,3,3,4,4)[seed%7]
        dx,dz=cos(angle),sin(angle)
        # Шаг TREE 9 равен 1,66 м. На изломе оставляем 2+1 или 2+2 куста.
        d=.83*n
        cluster=[(x-d*dx,z-d*dz),(x+d*dx,z+d*dz)]
        if n>2:
            shift=.83*(n%2)
            cluster.insert(1,(x+shift*dx-1.2*dz,z+shift*dz+1.2*dx))
        span=LineString(cluster)
        if not inside.contains(span) or touches(shrubs,span,2.15) or touches(planted,span,2.35):continue
        rows.append(span)
        store.line(TREE,cluster,seed,9)
        count['shrubGroups']+=1
        count['shrubsMetres']+=round(span.length)
    # У метро на уровне земли есть верхняя ступень, середина марша
    # проходит ниже тротуара. Исключаем всю ширину спуска из путей
    # жителей, не закрывая обычные ступени на рельефе.
    exits=STRtree([Point(x,z) for _,x,z,t in src['nodes'] if t.get('railway')=='subway_entrance'])
    stairs=[]
    for _,t,p,*_ in src['ways']:
        if t.get('highway')!='steps':continue
        line=LineString(p)
        if touches(exits,line,.65):stairs.append(line.buffer(3.64,cap_style='flat'))
    count.update(residents(store,area,paths,(streets,road_tree,widths),
        [*walls,*asphalt,*strips,*fences,*furniture,*bays,*extras,*trees,*points[safe],*rows,*stairs],courts,fences))
    count['lampsAdded']=len(extras)
    count['estimatedDoors']=save_estimates(estimated)
    print('Обустройство дворов',dict(count),flush=True)
    return {f'yard_{k}':v for k,v in count.items()}
