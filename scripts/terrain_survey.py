"""Сопоставить уклоны готовой земли с исходными растрами у осей улиц.
Это проверка сглаживания. На мостах, в выемках и тоннелях полотно
имеет собственный профиль, его проверяют игровые тесты.
"""
import argparse
import gzip
from pathlib import Path
import struct
import numpy as np
import orjson
import shapely as shp
from scipy import ndimage as nd
from elevation import roads,source_grids,sample_coordinates
from levels import samples
from osm09 import OUT,project
from roads import BRIDGE,TUNNEL,LINK


def street_spans():
    pts,edges,_=roads()
    flags=edges['attr']
    chosen=edges[(flags&(BRIDGE|TUNNEL|LINK)==0)&((flags&15)<7)&(edges['name']!=0)]
    coords=pts[np.column_stack((chosen['a'],chosen['b']))]
    names=chosen['name']
    order=names.argsort()
    spans=[]
    for group in np.split(order,np.flatnonzero(np.diff(names[order]))+1):
        lines=shp.line_merge(shp.multilinestrings(coords[group]))
        for line in shp.get_parts(lines):
            if line.length<160:continue
            # 160 м вдоль одной улицы, сдвиг 95 м. Пропускаем крутые повороты.
            marks=np.arange(0,line.length-159.9,95)[:,None]+[0,160]
            xy=shp.get_coordinates(shp.line_interpolate_point(line,marks.ravel())).reshape(-1,2,2)
            spans.append(xy[np.linalg.norm(xy[:,1]-xy[:,0],axis=1)>146])
    return np.concatenate(spans).reshape(-1,2)


def refine(grid, origin, step, points, edges):
    """Восстанавливаем часть перепада, потерянного при сглаживании грунта."""
    from academic import bounds
    region = bounds()
    # Запас для оценки плавного смещения между растрами и моделью.
    box = (np.array(region.bounds).reshape(2, 2) - origin) / step
    x0, z0 = np.maximum(0, np.floor(box[0]).astype(int) - 32)
    x1, z1 = np.minimum(grid.shape[::-1], np.ceil(box[1]).astype(int) + 33)
    local = grid[z0:z1, x0:x1]
    start = np.asarray(origin) + step * np.array([x0, z0])

    flags = edges['attr']
    usable = ((flags & (BRIDGE | TUNNEL | LINK)) == 0) & ((flags & 15) < 7)
    near = np.all((points >= start) & (points < start + step * (np.array(local.shape[::-1]) - 1)), axis=1)
    edges = edges[usable & (edges['name'] != 0) & near[edges['a']] & near[edges['b']]]
    if not len(edges):
        return grid
    # Середины отрезков длиной до 8 м на наземных улицах.
    lines = shp.linestrings(points[np.column_stack((edges['a'], edges['b']))])
    lines = shp.segmentize(lines, step / 4)
    p, ids = shp.get_coordinates(lines, return_index=True)
    xy = ((p[1:] + p[:-1]) / 2)[ids[1:] == ids[:-1]]
    rc = ((xy - start) / step).T[::-1]
    cells = tuple(np.rint(rc).astype(int))

    def spread(values, sigma):
        field = np.zeros_like(local)
        np.add.at(field, cells, values)
        return nd.gaussian_filter(field, sigma)

    # Вычитаем местный фон. Ограничиваем влияние выбросов и ослабляем
    # поправку вдали от осей. Коэффициент 1,5 частично компенсирует B-сплайн.
    diff = measured(xy).mean(axis=1) - samples(grid, xy, origin, step)
    bias = spread(diff, 8) / np.maximum(spread(1, 8), 1e-5)
    delta = diff - nd.map_coordinates(bias, rc, order=1)
    offset = 1.5 * spread(delta.clip(-1.5, 1.5), 1.5) / (spread(1, 1.5) + .1)
    z, x = np.indices(local.shape)
    inside = shp.contains_xy(region, start[0] + x * step, start[1] + z * step)
    w = np.clip(1 - nd.distance_transform_edt(~inside) / 5, 0, 1)
    result = grid.copy()
    result[z0:z1, x0:x1] += w * w * (3 - 2 * w) * offset.clip(-1.5, 1.5)
    return result


# Короткие участки, где оба исходных растра показывают один знак
# и близкую величину перепада даже на параллельных срезах. Подтягиваем
# разность высот, не абсолютную отметку радара с крышами и деревьями.
CHECK_SLOPES=np.array([
    [[-2312.28,6907.40],[-2241.88,6945.40]],  # Новочерёмушкинская, 8
    [[-1723.42,6818.24],[-1682.30,6750.06]],  # Шверника, 18 к2
    [[-3390.98,6717.35],[-3344.22,6653.30]],  # Ивана Бабушкина
    [[-3054.40,5877.90],[-3167.80,5990.70]],  # Вавилова
])


def short_slopes(grid,origin,step):
    ends=CHECK_SLOPES.reshape(-1,2)
    raw=measured(ends).reshape(-1,2,2)
    for (a,b),diff in zip(CHECK_SLOPES,raw[:,1]-raw[:,0]):
        if diff.min()*diff.max()<=0 or np.ptp(diff)>.9:continue
        length=np.linalg.norm(b-a)
        middle=(a+b)*.5
        i,j=np.rint((middle-origin)/step).astype(int)
        h=grid[j-6:j+7,i-6:i+7]
        z,x=np.indices(h.shape)
        dx,dz=(x+i-6)*step+origin[0]-middle[0],(z+j-6)*step+origin[1]-middle[1]
        u,v=(b-a)/length
        # Два мягких откоса, без ступенек на границе двора.
        t=np.clip((dx*u+dz*v)/length,-.5,.5)
        fall=np.maximum(0,np.abs(dx*u+dz*v)-length*.5)
        w=np.clip(1-np.hypot(fall,dx*v-dz*u)/103,0,1)
        shape=w*w*(3-2*w)*np.sin(t*np.pi)
        sample=lambda g:samples(g,np.stack([a,b]),origin+step*np.array([i-6,j-6]),step)
        residual=diff.mean()-np.diff(sample(h))[0]
        h+=shape*np.clip(residual*.86/np.diff(sample(shape))[0],-1.6,1.6)


def park_rise():
    """Поворот между домом 17 и «Горняком». Ось OSM 100143706,
    лужайка 1150100839, край гаражей 682514502. На первых 90 м старый
    сплайн оставлял 1,23 м. GEDTM30 даёт гребень +3,9 м, Skadi даёт
    подъём +3 м до гаражей. Высота и форма газона оценочные.
    """
    from rail_beds import pack_cells
    # Координаты в системе проезда. v > 0 направлено к зелёному клину.
    ix,iz=np.mgrid[-690:-609,1460:1560]
    dx,dz=ix*4+2676.6,iz*4-5989.9
    c,s=np.array([131.7,28.])/np.hypot(131.7,28.)
    u,v=dx*c+dz*s,dz*c-dx*s
    def rise(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)
    # Не поднимаем магистраль. Оставляем полку у входа в кооператив,
    # плавно возвращаемся к фону перед домами и вторым въездом.
    road=2.65*rise((u-9)/54)*rise((181-u)/107)
    road*=rise((v+72)/63)*rise((105-v)/76)
    # Отдельная продолговатая вершина между двумя проездами.
    r=((u-58+.32*(v-47))/36)**2+((v-47)/39)**2
    hill=3.45*np.maximum(0,1-r)**2
    # На обратном склоне две почти параллельные линии гаражей. У каждой
    # свой поперечник, земля спускается между ними. Иначе вершина газона
    # даёт перепад в 32 см от левых до правых колёс.
    across=v+.122*(u-63)
    shelf=1.33+.84*rise((u-34)/31)*rise((121-u)/52)
    lower=rise((across-61)/14)
    lanes=shelf*(1-lower)+.53*lower
    mask=rise((across-46.5)/6)*rise((104-across)/19)*rise((u+2)/31)*rise((132-u)/29)
    delta=road+hill
    return pack_cells(np.c_[ix.ravel(),iz.ravel()],100*(delta+(lanes-delta)*mask).ravel())

def measured(points):
    dem,tr,skadi,north=source_grids()
    # Медиана по окрестности 48×48 м уменьшает влияние одиночных крыш.
    offsets=np.mgrid[-1:2,-1:2].reshape(2,9).T*24
    x,z=(points[:,None,:]+offsets).reshape(-1,2).T
    lon,lat=project(x,-z,inverse=True)
    a=sample_coordinates(dem,tr,lat,lon)
    b=nd.map_coordinates(skadi,[north+(56-lat)*3600,(lon-37)*3600],order=1,output=np.float32)
    return np.column_stack([np.median(h.reshape(-1,9),axis=1) for h in (a,b)])


def land_delta(cells,points):
    """Местные холмы. Та же диагональ и шаг 4 м, что в Relief.surface."""
    heights={(x,z):h for x,z,*h in cells}
    out=np.zeros(len(points))
    for n,(x,z) in enumerate(points*.25):
        i,j=int(np.floor(x)),int(np.floor(z))
        h=heights.get((i//4,j//4))
        if h is None:continue
        u,v=x-i,z-j
        k=i%4+5*(j%4)
        out[n]=((1-max(u,v))*h[k]+min(u,v)*h[k+6]+abs(u-v)*h[k+(1 if u>v else 5)])*.01
    return out


def surface(filename,points):
    buf=gzip.decompress(filename.read_bytes())
    off=struct.unpack_from('<I',buf)[0]+4
    meta=orjson.loads(buf[4:off])
    low,high=np.frombuffer(buf,np.uint8,offset=off).reshape(2,meta['rows'],meta['cols'])
    code=low+high.astype(np.int32)*256
    grid=((code>>1)^-(code&1)).cumsum(0).cumsum(1)*.1
    result=samples(grid,points,[meta['x'],meta['z']],meta['step'])
    if meta.get('land'):result+=land_delta(meta['land'],points)
    return result


if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('paths',nargs='*',type=Path,default=[OUT/'relief.bin'])
    points=street_spans()
    h=measured(points)
    diff=h[1::2]-h[::2]
    trend=diff.mean(axis=1)
    agree=(abs(diff[:,0]-diff[:,1])<2)&(abs(trend)>2)
    print('Отрезков',len(diff),'из них с выраженным согласованным уклоном',agree.sum())
    for path in args.parse_args().paths:
        z=surface(path,points)
        delta=z[1::2]-z[::2]
        mae=abs(delta[:,None]-diff).mean(axis=0)
        sign=(delta[agree]*trend[agree]>0).mean()*100
        print(path,'среднее отклонение перепада от GEDTM30 и Skadi, м',mae.round(3),
              'совпадение направления на отобранных участках, %',round(sign,2))
