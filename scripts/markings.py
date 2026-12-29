"""Разметка Академического. Вычисляем в метрах при сборке, до разрезания на тайлы."""
from collections import defaultdict
from math import ceil
import numpy as np
import shapely as shp
from academic_items import current
from current_roads import envelope
from elevation import roads
from quays import half_width
from roads import ONEWAY, BRIDGE, TUNNEL, LINK


def turnaround_gaps(lines,width,ids,flags):
    """Между встречными дугами иногда остаются узкие клинья тротуара.
    Убираем лишь замкнутые щели на пересечениях съездов, не островки.
    """
    coverage=shp.buffer(lines,width,quad_segs=6)
    links=np.flatnonzero(flags[ids]&LINK)
    network=shp.union_all(coverage)
    gaps=[]
    for area in shp.get_parts(network):
        for loop in area.interiors:
            if loop.length>8:continue
            hole=shp.Polygon(loop)
            if not .02<hole.area<2.5:continue
            around=links[shp.dwithin(coverage[links],hole,.06)]
            if len(around)<3:continue
            x,z=hole.centroid.coords[0]
            radius=np.max(np.linalg.norm(shp.get_coordinates(loop)-[x,z],axis=1))
            if radius<2.25:
                gaps.append([int(ids[around].min()),round(x*10),round(z*10),ceil((radius+.27)*100)])
    return sorted(gaps)


def street_paint():
    pts,edges,_=roads()
    flags=edges['attr']
    inside=shp.contains_xy(envelope(),*pts.T)
    ids=np.flatnonzero((inside[edges['a']]|inside[edges['b']])&((flags&15)<7)&
                       ((flags&(BRIDGE|TUNNEL))==0))
    roads_at=defaultdict(list)
    a,b=edges['a'][ids],edges['b'][ids]
    start,end=pts[a],pts[b]
    width=np.array([half_width(int(flags[i])) for i in ids])
    length=np.linalg.norm(end-start,axis=1)
    axis=(end-start)/length[:,None]
    for i,(u,v) in enumerate(zip(a,b)):
        roads_at[u].append(i)
        roads_at[v].append(i)
    tags={(round(x,1),round(z,1)):t for _,x,z,t in current()['nodes']
          if t.get('highway') in ('crossing','traffic_signals')}
    signs={n:t for n in roads_at if (t:=tags.get(tuple(pts[n])))}
    lights={n for n,t in signs.items() if t.get('highway')=='traffic_signals' or t.get('crossing')=='traffic_signals'}
    crossings={n for n,t in signs.items() if t.get('crossing')!='unmarked' and
               (t.get('highway')=='crossing' or 'crossing' in t)}
    # На повороте реальное пересечение полос может выходить далеко за
    # условную половину ширины улицы. Находим край наложения покрытий
    # с небольшим запасом под бордюр. Скосы соседних звеньев допустимы.
    lines=shp.linestrings(np.stack((start,end),axis=1))
    strips=shp.buffer(lines,width+.33,cap_style='flat')
    tree=shp.STRtree(strips)
    trims=np.zeros((len(ids),2))
    inset=np.zeros_like(trims)
    # На Нахимовском встречные оси местами ближе, чем две типовые
    # полуширины. Согласуем разделительную по расстоянию между ними,
    # не двигая наружные бордюры и не прерывая три полосы посередине.
    def divide(i,j):
        if not (int(flags[ids[i]])&int(flags[ids[j]])&ONEWAY):return False
        for s,p in enumerate((start[i],end[i])):
            dx,dz=p-start[j]
            t=(p-start[j])@axis[j]
            if t<-.5 or t>length[j]+.5:continue
            d=axis[j,1]*dx-axis[j,0]*dz
            if d<.5*(width[i]+width[j]):continue
            missing=width[i]+width[j]-d
            inset[i,s]=max(inset[i,s],missing*width[i]/(width[i]+width[j]))
        # В расходящихся рукавах бывает обратный порядок проезжих
        # частей. Это обычное примыкание, а не общая разделительная.
        return (axis[j,1]*(start[i,0]-start[j,0])-axis[j,0]*(start[i,1]-start[j,1]))>0
    def other(i,n):return b[i] if a[i]==n else a[i]
    def run(i,n):
        # Идём от узла по одной улице до первого разветвления или знака.
        d=0
        while d<55:
            d+=length[i]
            n=other(i,n)
            adj=roads_at[n]
            if len(adj)!=2 or n in lights:return n,d
            i=adj[1] if adj[0]==i else adj[0]
        return n,d
    for i,strip in enumerate(strips):
        for j in tree.query(strip,predicate='intersects'):
            if i==j:continue
            u=a[i] if a[i] in (a[j],b[j]) else b[i] if b[i] in (a[j],b[j]) else None
            dot=axis[i]@axis[j]
            if u is not None:
                # Только продолжение одной дороги. На стыке карт часть
                # лучей перекрёстка может лежать за внешней границей.
                if (a[i]==u)==(a[j]==u):dot_out=dot
                else:dot_out=-dot
                if len(roads_at[u])==2 and dot_out<0:continue
            elif dot<-.985 and divide(i,j):continue
            overlap=strip.intersection(strips[j])
            if overlap.area<.01:continue
            t=(shp.get_coordinates(overlap)-start[i])@axis[i]
            lo,hi=t.min(),t.max()
            side=0 if lo<length[i]-hi else 1
            trims[i,side]=max(trims[i,side],(hi if side==0 else length[i]-lo)+.13)
        if a[i] in lights and b[i] in lights and len(roads_at[a[i]])>2 and len(roads_at[b[i]])>2:
            trims[i,0]=length[i]
    # Разрыв на обеих сторонах перехода, одна зебра на весь узел.
    # Стоп-линия относится к въезжающему потоку. На разделённых
    # проспектах в середине перекрёстка светофоры не дублируем.
    marks=[0]*len(ids)
    for n in signs:
        adj=roads_at[n]
        if n in crossings:
            owner=max(adj,key=lambda i:(width[i],length[i]))
            marks[owner]|=1 if a[owner]==n else 2
            for i in adj:
                s=int(b[i]==n)
                trims[i,s]=max(trims[i,s],1.96)
        if n not in lights:continue
        for i in adj:
            if a[i]==n and int(flags[ids[i]])&ONEWAY:continue
            prev,d=run(i,n)
            if d<53 and prev in lights:
                if n not in crossings:continue
                if len(roads_at[prev])>2:
                    after,span=run(adj[1] if i==adj[0] else adj[0],n) if len(adj)==2 else (n,0)
                    if after not in lights or span>=d:continue
            if n not in crossings and len(adj)==2:
                after,span=run(adj[1] if i==adj[0] else adj[0],n)
                if span<52 and after in lights:continue
            s=int(b[i]==n)
            margin=max(trims[i,s]+1.07,3.04 if n in crossings else 1.5)
            if margin>length[i]-trims[i,1-s]-.24:continue
            marks[i]|=8 if s else 4
            trims[i,s]=margin
    # Одинаковый шаг штриха по цепочке независимо от числа узлов OSM.
    prev={}
    for n,adj in roads_at.items():
        if len(adj)!=2:continue
        i,j=adj
        if a[i]==n:i,j=j,i
        if b[i]==n and a[j]==n and width[i]==width[j] and int(flags[ids[i]])&255==int(flags[ids[j]])&255:
            prev[j]=i
    def phase(i):
        seen={i}
        d=0
        while i in prev and (i:=prev[i]) not in seen:
            seen.add(i)
            d+=length[i]
        return round(d*100)
    data=[]
    for i,k in enumerate(ids):
        l,r=trims[i]
        row=[int(k),ceil(l*100),ceil(r*100),marks[i],phase(i)]
        if inset[i].max()>.02:row.extend(ceil(x*100) for x in inset[i])
        data.append(row)
    print('Разметка',len(data),'участков, переходов',len(crossings),'светофоров',
          sum(bool(m&4)+bool(m&8) for m in marks))
    return data,turnaround_gaps(lines,width,ids,flags)
