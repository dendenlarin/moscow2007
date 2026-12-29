"""Небольшие выемки там, где в DEM не разрешается железная дорога под мостом.

Шаг 4 м применяется только у путепроводов. Храним поправки к той же сетке
поверхности, что используется для машины, теней и отрисовки. Абсолютный
профиль пролёта и уклоны улиц на подъезде от выемки не меняются.
"""
from collections import defaultdict,Counter
import gzip
import struct
import numpy as np
import orjson
import shapely as shp
from osm09 import OUT,CACHE,CHUNK,pack,with_header
from scenery import RAIL,TRAM
from roads import BRIDGE

STEP=4
OVERPASS={'Загородное шоссе','Севастопольский проспект','улица Карьер'}


def tracks():
    paths=[]
    surface=[]
    for path in sorted((OUT/'archive').glob('*.bin')):
        offset=np.array([int(t)*CHUNK*10 for t in path.stem.split('_')])
        for row in orjson.loads(gzip.decompress(path.read_bytes())):
            if row[0]>TRAM:break
            # На Константина Царёва трамвай идёт в 11 м от железной
            # дороги по поверхности. Её выемка кончается перед путём.
            if row[0]!=RAIL and not (row[0]==TRAM and row[3]==56539):continue
            coordinates=(np.cumsum(np.array(row[4:]).reshape(-1,2),axis=0)+offset)*.1
            (paths if row[0]==RAIL else surface).append(shp.LineString(coordinates))
    return shp.STRtree(paths),surface


def kanatchikovo(field,sites,height):
    """Между двумя путепроводами проходит один станционный парк.
    В DEM видна поверхность насыпей. Высоту путей интерполируем между
    ограничивающими пролётами и плавно сводим с соседними участками.
    """
    refs=[]
    for first,last in ((30265,30267),(23359,23361)):
        spans=[(x,z,d) for i,x,z,d,_ in sites if first<=i<=last]
        if not spans:return
        p=np.array(spans)
        deck=height(p[:,:2])-p[:,2]
        n=deck.argmin()
        refs.append((p[n,:2],deck[n]))
    (a,start),(b,end)=refs
    span=np.linalg.norm(b-a)
    u,v=(b-a)/span
    # Полоса охватывает все разветвления на обоих подходах. За её
    # пределами, а также вне габарита самих путей поправка равна нулю.
    x,z=np.mgrid[-1710:-900:STEP,5840:6750:STEP].reshape(2,-1)
    along=(x-a[0])*u+(z-a[1])*v
    side=(z-a[1])*u-(x-a[0])*v
    keep=(abs(side)<95)&(along> -245)&(along<span+155)
    xy=np.column_stack([x[keep],z[keep]])
    d=along[keep]
    w=np.clip(np.minimum((d+245)/202,(span+155-d)/120),0,1)
    target=start+(end-start)*np.clip(d/span,0,1)
    cut=np.maximum(0,(height(xy)-target)*100)
    for (i,j),amount,weight in zip(xy//STEP,cut,w*w*(3-2*w)):
        key=int(i),int(j)
        depth=round(field.get(key,0)*(1-weight)+amount*weight)
        if depth>0:field[key]=depth
        else:field.pop(key,None)


def collect(points,edges,names,levels,height,local=False):
    rail,surface=tracks()
    flags=edges['attr']
    i,j=edges['a'],edges['b']
    link=shp.linestrings(np.stack([points[i],points[j]],axis=1))
    ids=np.flatnonzero((flags&BRIDGE)!=0)
    a,b=rail.query(link[ids],predicate='intersects')
    level=np.zeros(len(points))
    for k,h in levels:level[k]=h*.01
    # Высота нужна под всей балкой, включая её края и запас у дальнего рельса.
    # Число 8 м задаёт игровой профиль, фактического нивелирования здесь нет.
    sites=[]
    for idx,track in zip(ids[a],b):
        name=names[edges[idx]['name']]
        if local and name not in OVERPASS:continue
        pos=link[idx].intersection(rail.geometries[track])
        if pos.geom_type!='Point':continue
        t=link[idx].project(pos,normalized=True)
        rise=level[i[idx]]*(1-t)+level[j[idx]]*t
        if rise<0 or rise>=8:continue
        sites.append((int(idx),round(pos.x,2),round(pos.y,2),round(float(8.06-rise),2),name))
    # Индексируем только места, которым требуется уточнение. Для параллельных
    # путей междупутье понижается вместе с обоими полотнами.
    field={}
    for idx,x,z,depth,name in sites:
        reach=25+depth*31
        ii=np.arange(np.floor((x-reach)/STEP),np.ceil((x+reach)/STEP)+1,dtype=int)
        jj=np.arange(np.floor((z-reach)/STEP),np.ceil((z+reach)/STEP)+1,dtype=int)
        c,d=np.meshgrid(ii,jj)
        dist=np.hypot(c*STEP-x,d*STEP-z)
        m=dist<reach
        c,d,dist=c[m],d[m],dist[m]
        r=np.clip((reach-dist)/(reach-25),0,1)
        depression=np.round(depth*100*r*r*(3-2*r)).astype(int)
        for u,v,h in zip(c,d,depression):
            if h>field.get((u,v),0):field[u,v]=int(h)
    kanatchikovo(field,sites,height)
    coords=np.array(list(field),dtype=int)
    nodes=shp.points(coords*STEP)
    dist=shp.distance(nodes,rail.geometries[rail.nearest(nodes)])
    v=np.clip((18-dist)/12,0,1)
    delta=np.array(list(field.values()))*v*v*(3-2*v)
    # Не размываем рельеф под соседними улицами и их развязками.
    # На нескольких развилках оцифрованный мост начинается в пяти метрах
    # от рельса. Здесь общая отметка съездов тоже должна остаться на насыпи.
    # Единица в таблице высот соответствует одному сантиметру.
    near_span=np.unique(np.r_[i[ids],j[ids]])
    pts=shp.points(points[near_span])
    crossings=shp.STRtree(shp.points([[x,z] for _,x,z,*_ in sites]))
    anchors=near_span[shp.distance(pts,crossings.geometries[crossings.nearest(pts)])<22]
    anchors=anchors[level[anchors]==0]
    level[anchors]=.01
    open_links=(level[i]<=0)&(level[j]<=0)&((flags&15)<12)
    protected=shp.STRtree(np.concatenate((link[open_links],surface)))
    mask=np.flatnonzero(delta>.5)
    close=protected.query(nodes[mask],predicate='dwithin',distance=6.01)
    delta[mask[close[0]]]=0
    rows=pack_cells(coords,delta)
    (CACHE/'rail-sites.json').write_bytes(orjson.dumps(sites))
    print(len(sites),'пересечений,',len(rows),'уточнений рельефа',Counter(v[-1] for v in sites).most_common(4))
    return rows,anchors.tolist()


def pack_cells(coords,delta):
    """4 м между вершинами, 5×5 отсчётов в квадрате 16 м, общие края."""
    cells=defaultdict(lambda:[0]*25)
    for (x,z),depth in zip(coords,np.rint(delta).astype(int)):
        if not depth:continue
        for u in range((x-1)//4,x//4+1):
            for v in range((z-1)//4,z//4+1):
                cells[int(u),int(v)][(z-v*4)*5+x-u*4]=int(depth)
    return [[x,z,*data] for (x,z),data in sorted(cells.items())]


if __name__=='__main__':
    from elevation import roads
    import sys
    file=OUT/'relief.bin'
    raw=gzip.decompress(file.read_bytes())
    off=struct.unpack_from('<I',raw)[0]+4
    meta=orjson.loads(raw[4:off])
    from terrain_survey import surface
    meta['rail'],meta['abutments']=collect(*roads(),meta['levels'],lambda p:surface(file,p),local='--local' in sys.argv)
    pack(file,with_header(meta,raw[off:]))
    print('Всего',file.stat().st_size,'байт')
