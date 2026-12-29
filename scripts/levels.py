"""Продольные профили путепроводов и их подходов.

В выгрузке есть расположение и связность мостов, но высотных отметок нет.
Считаем приближённую отметку полотна в узлах графа, отдельно от земли.
"""
from collections import defaultdict
from heapq import heappush,heappop
import numpy as np
from scipy import ndimage as nd
from roads import BRIDGE,TUNNEL,TECHNICAL


def samples(grid,points,origin,step):
    # Та же диагональ, что в Relief.ground, включая округление до дм.
    x,z=((points-origin)/(step*.5)).T
    i,j=np.floor(x),np.floor(z)
    u,v=x-i,z-j
    def vertex(a,b):
        return nd.map_coordinates(grid,[b*.5,a*.5],order=3,prefilter=False)
    return (1-np.maximum(u,v))*vertex(i,j)+np.minimum(u,v)*vertex(i+1,j+1)+abs(u-v)*vertex(i+(u>=v),j+(v>u))


def spread(graph,start,rates):
    best=dict(start)
    q=[]
    for node,cost in start.items():heappush(q,(cost,node))
    while q:
        value,node=heappop(q)
        if value>best[node]+1e-8:continue
        for other,length,edge in graph[node]:
            d=value+length*rates[edge]
            if d<best.get(other,np.inf):
                best[other]=d
                heappush(q,(d,other))
    return best


def approaches(points,edges,mask,forbidden,base,rates,underground):
    # Выход на обычное полотно выносим за пределы пролёта и не
    # поднимаем поперечные улицы в соседнем перекрёстке.
    a,b=edges['a'],edges['b']
    lengths=np.linalg.norm(points[a]-points[b],axis=1)
    public=(edges['attr']&15)!=TECHNICAL
    all_ids=np.concatenate((a,b))
    ends=np.argsort(all_ids)
    total=np.bincount(all_ids,minlength=len(points))
    first=total.cumsum()-total
    count=np.bincount(np.concatenate((a[public],b[public])),minlength=len(points))
    graph=defaultdict(list)
    chosen=set()
    def add(idx):
        x,y=int(a[idx]),int(b[idx])
        graph[x].append((y,lengths[idx],idx))
        graph[y].append((x,lengths[idx],idx))
        chosen.add(idx)
    for idx in np.flatnonzero(mask):add(int(idx))
    marked=set(graph)
    for start in sorted(marked):
        if len(graph[start])!=1:continue
        n=start
        used=rise=0
        # На спуске к Лужнецкому метромосту сама земля теряет высоту.
        # Оставляем запас под перекрытие с учётом этого перепада. Съезд
        # может начинаться раньше, но не за развилкой и не на мосту.
        while total[n]==2 and len(graph[n])==1:
            if underground:
                if used>=430 or used>=142 and rise+base[n]-base[start]>=6.2:break
            elif used>=96:break
            left,right=ends[first[n]:first[n]+2]%len(a)
            idx=int(right if left in chosen else left)
            if idx in chosen or forbidden[idx]:break
            prev=graph[n][0][0]
            other=int(b[idx] if a[idx]==n else a[idx])
            delta=(points[n]-points[prev])@(points[other]-points[n])
            if delta<.36*lengths[idx]*graph[n][0][1]:break
            add(idx)
            rise+=lengths[idx]*rates[idx]
            used+=lengths[idx]
            n=other
    fixed={i:0 for i,adj in graph.items() if len(adj)<=1 or len(adj)<count[i]}
    return graph,fixed,marked,chosen


# Уточнения над руслом. Координаты центра между урезами по схеме
# 2009, высота судоходного пролёта над НПУ и расчётная толщина с
# подъёмом свода. Сами профили дорожного полотна остаются оценочными.
OVER_WATER={
    'Бережковский мост':(-4577,2456,14.1,2.1),
    'Крымский мост':(-1315,1790,9.7,1.52),
    'Большой Каменный мост':(-485,362,8.8,2.58),
    'Большой Москворецкий мост':(284,109,8.6,2.5),
    'Большой Устьинский мост':(1170,333,8.6,2.4),
    'Большой Краснохолмский мост':(1703,1475,10.7,2.61),
    'Новоспасский мост':(2157,2356,9.36,2.26),
}


def river_targets(points,edges,names,chosen,target):
    for e in chosen:
        a,b,key,f=edges[e].tolist()[:4]
        if not (f&BRIDGE):continue
        name=names[key]
        for j in (a,b):
            x,z=points[j]
            # Вторая сторона Новоспасского моста в архиве без названия.
            title=name or ('Новоспасский мост' if abs(x-2157)<260 and abs(z-2356)<210 else '')
            if title not in OVER_WATER:continue
            u,v,clearance,deck=OVER_WATER[title]
            d=np.hypot(x-u,z-v)
            if d>172:continue
            y=120.2+clearance+deck-.033*max(0,d-35)
            target[j]=max(target[j],y)

def structure(heights,points,edges,names,underground,other):
    sign=-1 if underground else 1
    base=sign*heights
    flags=edges['attr']
    types=flags&15
    corridors=(flags&(TUNNEL if underground else BRIDGE))!=0
    # Короткие арки под домами и дворовые проезды тоже размечались
    # как tunnel. У них оставляем уровень улицы.
    if underground:
        corridors&=types<5
        a,b=edges['a'],edges['b']
        degree=np.bincount(np.concatenate((a[corridors],b[corridors])),minlength=len(points))
        corridors&=(degree[a]>1)|(degree[b]>1)
    forbidden=(flags&(BRIDGE if underground else TUNNEL))!=0
    if other:forbidden[list(other)]=True
    # Расхождение с боковой полосой в начале Маяковского тоннеля.
    if underground and len(forbidden)>142210:forbidden[142210]=True
    rates=np.select([types<1,types<3,types<5],[.053,.06,.067],default=.078)
    # Укороченные рампы между двумя примыканиями на Ленинградском шоссе.
    if not underground:rates[edges['layer']==1]=.072
    graph,fixed,marked,chosen=approaches(points,edges,corridors,forbidden,base,rates,underground)
    ids=np.array(sorted(graph))
    distance=spread(graph,fixed,np.ones(len(edges)))
    target={}
    for i in ids:
        d=distance.get(i,200)
        # Половина косинусоиды исключает резкий излом в начале подъёма.
        rate=min(rates[e] for j,l,e in graph[i])
        layer=min(edges['layer'][e] for _,_,e in graph[i])
        if underground:
            # У Сокола по меткам архива Волоколамский тоннель
            # ниже Ленинградского, максимальная глубина около 20 м.
            deep=layer<=-2
            sokol=deep and any(names[edges[e]['name']].startswith('Волоколамск') for _,_,e in graph[i])
            clearance=19.75 if sokol else 15.3 if deep else 7.65
        else:clearance=7.65 if layer==1 else 5.75
        rise=.5-.5*np.cos(np.pi*min(1,d*rate/(1.44*clearance)))
        target[i]=base[i]+clearance*rise
    if not underground:river_targets(points,edges,names,chosen,target)
    # Перепад высоты между соседними точками ограничен длиной ребра.
    # При крутых берегах недостающую высоту набираем над водой.
    upper=spread(graph,{i:base[i] for i in fixed},rates)
    if underground:
        # Только на коротких подходах, где до следующей развилки не
        # набирается просвет, допускаем до 7,6% вместо обычных 5–6,7%.
        short={i:0 for i in marked if upper.get(i,np.inf)-base[i]<5.86
               and all(edges['layer'][k]>=-1 for _,_,k in graph[i])}
        for i,d in spread(graph,short,np.ones(len(edges))).items():
            if d<136:
                for _,_,k in graph[i]:rates[k]=max(.076,rates[k])
        upper=spread(graph,{i:base[i] for i in fixed},rates)
    lo=spread(graph,{i:-target[i] for i in ids},rates)
    value={i:base[i] if i in fixed else max(base[i],min(-lo[i],upper.get(i,np.inf))) for i in ids}
    # На всём размеченном подземном участке оставляем место для
    # перекрытия. Иначе сглаживание выдвигает портал под поперечную улицу.
    # У коротких въездов глубина ограничена уклоном подхода и перекрёстком.
    required=({i:-base[i]-5.86 for i in marked} if underground else
              {i:-base[i]-6.85 for i in marked if any(edges['layer'][k]==1 for _,_,k in graph[i])})
    envelope=spread(graph,required,rates)
    floor={i:min(-v,upper.get(i,np.inf)) for i,v in envelope.items()}
    for i,v in floor.items():value[i]=max(value[i],v)
    for _ in range(10):
        smoothed={}
        for i in ids:
            if i in fixed:continue
            neighbors=graph[i]
            w=sum(1/max(1,length) for j,length,_ in neighbors)
            avg=sum(value[j]/max(1,length) for j,length,_ in neighbors)/w
            h=.44*value[i]+.56*avg
            lower_bound=max(base[i],floor.get(i,base[i]),max(value[j]-length*rates[idx] for j,length,idx in neighbors))
            ceiling=min(value[j]+length*rates[idx] for j,length,idx in neighbors)
            smoothed[i]=min(ceiling,max(lower_bound,h)) if lower_bound<ceiling else value[i]
        value.update(smoothed)
    changes=[]
    for i in ids:
        height=round((value[i]-base[i])*100)
        if height>0:changes.append((int(i),int(height)*sign))
    slopes=[]
    for i in chosen:
        a,b=edges[i]['a'],edges[i]['b']
        slopes.append((abs(value[a]-value[b])/np.linalg.norm(points[a]-points[b]),i))
    print('Тоннели' if underground else 'Мосты',len(marked),'узлов',len(changes),'с подходами, от земли до',max(abs(h) for _,h in changes)/100)
    print('Уклоны в %',np.percentile([s*100 for s,i in slopes],[50,95,99,99.9,100]).round(2),
          'более 9%',sum(s>.09 for s,i in slopes))
    for grade,i in sorted(slopes,reverse=True)[:6]:
        print(' ',round(grade*100,2),i,names[edges[i]['name']],points[edges[i]['a']])
    return changes,chosen


def profiles(grid,points,edges,names,origin,step):
    heights=samples(np.round(grid*10).astype(np.int16)*.1,points,origin,step)
    overhead,above=structure(heights,points,edges,names,False,set())
    underground,under=structure(heights,points,edges,names,True,above)
    assert not above&under
    assert not set(dict(overhead))&set(dict(underground))
    return sorted(overhead+underground)
