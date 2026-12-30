"""Подготовить непрерывную цифровую модель земли в метрах для игры.
Уровень отсчёта EGM2008, основа GEDTM30 v1.2. Форму склонов у улиц
уточняем по Mapzen Skadi, уровни дорог и воды согласуем с геометрией OSM.
"""
from collections import defaultdict
import gzip
import struct
import numpy as np
import orjson
import shapely as shp
from affine import Affine
from rasterio.features import rasterize
from scipy import ndimage as nd
from dem_source import CACHE
from osm09 import OUT, BOUNDS, CELL, CHUNK, pack, with_header, project
from roads import BRIDGE,TUNNEL
from grade import fit
from quays import Quays
from levels import profiles
from rail_beds import collect as rail_beds
from scenery import parts, rings, WATER

STEP = 32
LEFT,TOP,RIGHT,BOTTOM=BOUNDS
PAD=4
LEFT-=PAD*STEP
TOP-=PAD*STEP
SHAPE=((BOTTOM-TOP)//STEP+PAD+1,(RIGHT-LEFT)//STEP+PAD+1)


def water():
    groups=defaultdict(list)
    for path in sorted((OUT/'archive').glob('*.bin')):
        offset=np.array([int(t)*CHUNK*10 for t in path.stem.split('_')])
        for row in orjson.loads(gzip.decompress(path.read_bytes())):
            if row[0]>WATER:break
            if row[0]!=WATER:continue
            coordinates=(np.cumsum(np.array(row[4:]).reshape(-1,2),axis=0)+offset)*.1
            shape=shp.Polygon(coordinates)
            if not shape.is_valid:shape=shape.buffer(0)
            groups[row[3]].extend(parts(shape))
    return groups


def stations():
    return [
        ('Тверская',55.76201,37.6095),('Пушкинская',55.76513,37.60463),
        ('Охотный Ряд',55.75723,37.61545),('Университет',55.702924,37.530852),
        ('Смотровая',55.70911,37.54291),('Лужники',55.7157,37.55388),
        ('Набережная МГУ',55.71253,37.5454),('Кремль река',55.7486,37.62),
        ('Кремль соборы',55.7508,37.6172),('Крымский мост',55.7345,37.59875),
        ('Тёплый Стан',55.618,37.507),('Останкино',55.81968,37.61167),
        ('Зеленоград',55.991,37.207),('Сити',55.74980,37.53698)
    ]


def sample_coordinates(dem,model,lat,lon):
    a,b,c,d,e,f,*_=model
    assert b==d==0
    return nd.map_coordinates(dem,[(lat-f)/e-.5,(lon-c)/a-.5],order=1,mode='nearest')


def survey(arr,tr,tiles):
    for name,y,x in stations():
        east,north=project(x,y)
        a=sample_coordinates(arr,tr,np.array([y]),np.array([x]))[0]
        b=tiles[int(y)][round((int(y)+1-y)*3600),round((x-37)*3600)]
        print(name,round(east),-round(north),round(float(a),1),b)


def source_grids(show=False):
    data=np.load(CACHE/'gedtm30.npz')
    arr,tr=data['dem'],data['transform']
    tiles={k:np.frombuffer(gzip.decompress((CACHE/f'N{k}E037.hgt.gz').read_bytes()),'>i2').reshape((3601,3601)) for k in (55,56)}
    if show:survey(arr,tr,tiles)
    # HGT хранит узлы, включая общую строку двух плиток на 56-й параллели.
    assert np.array_equal(tiles[56][-1],tiles[55][0])
    north=360
    return arr,tr,np.vstack([tiles[56][-north-1:-1],tiles[55]]),north


def dem_grids():
    arr,tr,skadi,north=source_grids(show=True)
    h=np.empty(SHAPE,np.float32)
    radar=np.empty_like(h)
    for i in range(0,len(h),160):
        band=h[i:i+160]
        rows,cols=np.indices(band.shape)
        lon,lat=project(LEFT+cols*STEP,-(TOP+(rows+i)*STEP),inverse=True)
        assert np.all((lon>=37)&(lon<38)&(lat>=55)&(lat<56+north/3600))
        band[:]=sample_coordinates(arr,tr,lat,lon)
        radar[i:i+160]=nd.map_coordinates(skadi,[north+(56-lat)*3600,(lon-37)*3600],order=1,output=np.float32)
    return h,radar


def roads():
    data=gzip.decompress((OUT/'roads.bin').read_bytes())
    off=struct.unpack_from('<I',data)[0]+4
    meta=orjson.loads(data[4:off])
    n=meta['nodes']
    points=np.frombuffer(data,'<i4',2*n,off).reshape(-1,2)/10
    edges=np.frombuffer(data,[('a','<u4'),('b','<u4'),('name','<u2'),('attr','<u2')],
                        meta['edges'],off+10*n+2*(n%2))
    with_layers=np.empty(len(edges),dtype=edges.dtype.descr+[('layer','<i2')])
    for key in edges.dtype.names:with_layers[key]=edges[key]
    with_layers['layer']=0
    for start,count,layer in meta['layers']:with_layers['layer'][start:start+count]=layer
    return points,with_layers,meta['names']

# Из Перервинского подпора через центр и водоотводный канал до
# Карамышевского гидроузла. Номера полигонов в вырезке от 30.12.2009.
MOSKVA={7,65,43,44,45,100,102}
STAGE=120.2
QUAY=124.1


def basins(groups,network=None):
    if not network:
        data=gzip.decompress((OUT/'relief.bin').read_bytes())
        length=struct.unpack_from('<I',data)[0]
        network=(*roads(),orjson.loads(data[4:length+4])['levels'])
    quays=Quays(*network)
    # Дырки в земле нарезаем заранее. В браузере не нужна библиотека
    # пересечения полигонов. Никаких стенок поперёк швов ячеек.
    pieces=defaultdict(list)
    for code,shapes in groups.items():
        for p in shapes:
            x,z,x1,z1=p.bounds
            for i in range(int(x//CELL),int(x1//CELL)+1):
                for j in range(int(z//CELL),int(z1//CELL)+1):
                    pieces[i,j].append((code,p))
    banks=[]
    extent=CELL*10
    for (i,j),polygons in sorted(pieces.items()):
        x,z=i*CELL,j*CELL
        cell=shp.box(x,z,x+CELL,z+CELL)
        wet=cell.intersection(shp.union_all([p for k,p in polygons]))
        if wet.area<.1:continue
        flat=any(k in MOSKVA and cell.intersection(p).area>.1 for k,p in polygons)
        if flat:
            wet=quays.trim(wet)
            if wet.area<.1:continue
        def local(line):
            return [(round((a-x)*10), round((b-z)*10)) for a,b in list(line.coords)[:-1]]
        terrain=[]
        edges=[]
        for part in parts(cell.difference(wet)):
            if part.area<=.1:continue
            for face in rings(part):
                points=local(face.exterior)
                if len(points)>=3 and face.area>.1:
                    terrain.append([n for u,v in points for n in (u,v)])
        for p in parts(shp.orient_polygons(wet)):
            for line in (p.exterior,*p.interiors):
                q=local(line)
                for (a,b),(c,d) in zip(q,q[1:]+q[:1]):
                    if a==c and a in (0,extent) or b==d and b in (0,extent): continue
                    if a!=c or b!=d:edges.extend((a,b,c,d))
        row=[i,j,round(STAGE*10) if flat else 0,terrain,edges]
        if flat and edges:
            row[4],styles=quays.profiles(x,z,edges)
            row.append(styles)
        banks.append(row)
    quays.report()
    path=OUT/'banks.bin'
    pack(path,orjson.dumps(banks))
    print(len(banks),'блоков водоёмов,',sum(bool(row[2]) for row in banks),'у основной реки',path.stat().st_size,'байт')


def road_masks(points,edges):
    mask=np.zeros(SHAPE,np.float32)
    surface=np.zeros_like(mask)
    for test,strength in [((edges['attr']&15)<10,.38),((edges['attr']&15)<5,1)]:
        roads=edges[test]
        at_grade=(roads['attr']&(BRIDGE|TUNNEL))==0
        starts=points[roads['a']]
        delta=points[roads['b']]-starts
        for frac in [0,.333,.667,1]:
            x,z=(starts+frac*delta).T
            i,j=np.rint((z-TOP)/STEP).astype(int),np.rint((x-LEFT)/STEP).astype(int)
            mask[i,j]=strength
            surface[i[at_grade],j[at_grade]]=strength
    return nd.gaussian_filter(nd.maximum_filter(mask,3),1.08),surface


def clean(h,radar,groups,urban,surface):
    # Используем только местные отклонения второго источника. У него
    # другая система высот, а в застройке могут отражаться крыши.
    bias=nd.gaussian_filter(np.clip(radar-h,-6,6),10)
    h=h+urban*np.clip((radar-bias-h)*.5,-4,2)
    # Выбросы на одиночных пикселях и широкие крыши вроде БСА Лужников.
    # У невысокого гребня нет причины срезать вершину вместе с крышей.
    middle=nd.median_filter(h,3)
    h=middle+np.clip(h-middle,-1.2,1.2)
    h=np.minimum(h,nd.grey_opening(h,size=5)+4)
    rise=h-nd.grey_opening(h,size=13)
    peaks=np.clip((nd.maximum_filter(rise,3)-8)/8,0,1)
    h-=nd.gaussian_filter(peaks,.9)*np.maximum(0,rise-1.6)
    # На улице доверяем промерам вдоль её оси больше, чем во дворе.
    # Следующий этап fit ограничит чрезмерные продольные и поперечные уклоны.
    weight=1+5*surface
    h=nd.gaussian_filter(h*weight,.7)/nd.gaussian_filter(weight,.7)
    # Ищем действительное русло по карте, не по минимумам высоты.
    transform=Affine.translation(LEFT-STEP/2,TOP-STEP/2)*Affine.scale(STEP,STEP)
    river=rasterize([(p,1) for i in sorted(MOSKVA) for p in groups[i]],out_shape=SHAPE,
                    transform=transform,all_touched=True,dtype='uint8')
    dist=nd.distance_transform_edt(river==0).astype(np.float32)
    weight=np.clip((dist-.75)/3,0,1)
    h=QUAY+(h-QUAY)*(weight*weight*(3-2*weight))
    # Сглаживание чрезмерных перепадов на подъездах. Горки и овраги,
    # где нет застройки, остаются круче автомобильных дорог.
    steep=np.clip((np.hypot(*np.gradient(h))-4.6+urban*2.7)*.41,0,1)
    h+=nd.gaussian_filter(steep*urban,.85)*(nd.gaussian_filter(h,1.15)-h)
    h[dist==0]=QUAY
    return nd.gaussian_filter(h,.42),river


def check(h,points,edges,names):
    def sample(x,z):
        return nd.map_coordinates(h,[(z-TOP)/STEP,(x-LEFT)/STEP],order=3,prefilter=False)
    y=sample(*points.T)
    a=edges['a'];b=edges['b']
    grade=np.abs(y[a]-y[b])/np.maximum(.05,np.linalg.norm(points[a]-points[b],axis=1))
    for k in (1,5,10):
        ids=np.flatnonzero(((edges['attr']&15)<k)&((edges['attr']&(BRIDGE|TUNNEL))==0))
        data=grade[ids]*100
        print(k,'классов. Уклон, %   p50/p90/p99/p99.9/макс.',np.percentile(data,[50,90,99,99.9,100]).round(2),
              'круче 9%:',np.count_nonzero(data>9))
        for i in ids[data.argsort()[-2:]]:
            print('  ',i,names[edges[i]['name']],points[a[i]])
    for name,y,x in stations():
        east,north=project(x,y)
        print(name,round(float(sample(np.array([east]),np.array([-north]))[0]),1))


def output(h,levels,network):
    rows,cols=h.shape
    # Вторая разность гладкой поверхности обычно занимает один байт.
    # Разделение на старший и младший байт помогает штатному gzip.
    q=np.round(h*10).astype('<i2')
    delta=np.diff(np.diff(q,axis=1,prepend=np.int16(0)),axis=0,prepend=np.int16(0))
    code=((delta<<1)^(delta>>15)).astype('<u2')
    binfile=OUT/'relief.bin'
    meta=dict(version=1,x=LEFT,z=TOP,step=STEP,rows=rows,cols=cols,levels=levels)
    from levels import samples
    from terrain_survey import park_rise
    meta['land']=park_rise()
    surface=q.astype(float)*.1
    meta['rail'],meta['abutments']=rail_beds(*network,levels,lambda p:samples(surface,p,[LEFT,TOP],STEP))
    pack(binfile,with_header(meta,code.astype('uint8').tobytes(),(code>>8).astype('uint8').tobytes()))
    from station_cut import cut
    cut(binfile)
    print('Сетка',cols,rows,round(float(h.min()),1),round(float(h.max()),1),binfile.stat().st_size,'байт')


def main():
    h,radar=dem_grids()
    groups=water()
    points,edges,names=roads()
    filtered,river=clean(h,radar,groups,*road_masks(points,edges))
    from terrain_survey import refine,short_slopes
    filtered=refine(filtered,np.array([LEFT,TOP]),STEP,points,edges)
    filtered=fit(filtered,points,edges,np.array([LEFT,TOP]),STEP,river,QUAY)
    short_slopes(filtered,np.array([LEFT,TOP]),STEP)
    check(filtered,points,edges,names)
    levels=profiles(filtered,points,edges,names,np.array([LEFT,TOP]),STEP)
    output(filtered,levels,(points,edges,names))
    basins(groups,(points,edges,names,levels))


if __name__=='__main__':
    main()
