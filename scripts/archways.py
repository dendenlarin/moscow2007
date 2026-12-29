"""Сквозные дворовые проезды. В архиве у них стоит tunnel, а у дома
часто один общий контур от цоколя до кровли. Вырезаем только первый этаж.
Въезд, заканчивающийся внутри корпуса, может вести в подземный гараж.
"""
from collections import defaultdict
import numpy as np
import orjson
import shapely as shp
from academic_survey import buildings
from elevation import roads
from housing import encode_loop,CURRENT
from osm09 import OUT, pack
from profiles import read
from roads import TUNNEL
from current_roads import envelope


def opening(poly,line,half,minimum=3.8):
    # Обе кромки должны пройти тот же корпус от фасада до двора.
    depth=[]
    for offset in (-half,0,half):
        axis=line.offset_curve(offset) if offset else line
        through=poly.intersection(axis)
        if through.geom_type!='LineString' or through.length<minimum:return
        a,b=sorted(line.project(shp.Point(p)) for p in (through.coords[0],through.coords[-1]))
        if a<.04 or b>line.length-.04:return
        depth.append((a,b))
    # Не превращать длинный подземный тоннель или касание угла в арку.
    start,short=map(min,zip(*depth))
    far=max(t[1] for t in depth)
    if far-start>33 or far-short>3.1 or max(t[0] for t in depth)-start>3.1:return
    p,q=line.interpolate(start),line.interpolate(far)
    return [round(n*10) for n in (p.x,p.y,q.x,q.y,half)]


def modern_opening(poly,line):
    # На актуальной схеме узлы тоннеля стоят прямо на стенах.
    # Продлеваем луч только для расчёта кромок по фасаду.
    a,b=np.array(line.coords)
    d=(b-a)/line.length*1.65
    axis=shp.LineString([a-d,b+d])
    for half in (2.6,2.4,2.25,2.1,1.95):
        span=opening(poly,axis,half,2.45)
        if not span:continue
        cut=axis.buffer(half,cap_style='flat')
        pieces=shp.get_parts(poly.difference(cut)).tolist()
        if len(pieces)!=2-len(poly.interiors) or any(p.area<2.1 or p.interiors for p in pieces):continue
        return span,cut
    return None


def bake():
    pts,edges,_=roads()
    flag=edges['attr']
    mask=np.flatnonzero(((flag&15)>=6)&((flag&15)<=9)&((flag&TUNNEL)!=0))
    tree=shp.STRtree(shp.linestrings(pts[np.column_stack((edges['a'][mask],edges['b'][mask]))]))
    area=envelope()
    shp.prepare(area)
    result=defaultdict(list)
    ids=[]
    for (layer,key,index,seed),poly,v,_ in buildings(shp.box(-33000,-33000,22600,29000)):
        if v[3]<65 or poly.geom_type!='Polygon':continue
        hits=tree.query(poly,predicate='intersects')
        if not len(hits):continue
        modern=v[7]&CURRENT or area.intersects(poly)
        if poly.interiors and not modern:continue
        parts=[poly]
        spans=[]
        for j in sorted(hits):
            i=int(mask[j])
            line=tree.geometries[j]
            half=2.6 if ((int(flag[i])>>4)&15)==1 else 3.4
            if modern:
                fit=modern_opening(poly,line)
                if not fit:continue
                span,cut=fit
            else:
                span=opening(poly,line,half)
                if not span:continue
                cut=line.buffer(half,cap_style='flat')
            pieces=[s for p in parts for s in shp.get_parts(p.difference(cut))]
            if len(pieces)!=len(parts)+1-sum(len(p.interiors) for p in parts):continue
            if any(s.area<(2.1 if modern else 22) or s.interiors for s in pieces):continue
            if any(not s.is_valid for s in pieces):continue
            parts=pieces
            spans.append(span)
            ids.append(i)
        if not spans:continue
        x,z=map(int,key.split('_'))
        bases=[encode_loop(part.exterior.coords[:-1],x,z) for part in parts]
        result[key].append([layer,index,seed,bases,spans])

    catalog=orjson.loads((OUT/'catalog.json').read_bytes())
    delta=0
    for name in catalog['housing']['files']:
        chunk=name+'.bin'
        rows=read('housing/'+chunk)
        if name not in result and len(rows)<5:continue
        revised=rows[:4]
        if name in result:
            while len(revised)<4:revised.append([])
            revised.append(result[name])
        dest=OUT/'housing'/chunk
        before=dest.stat().st_size
        pack(dest,orjson.dumps(revised))
        delta+=dest.stat().st_size-before
    n=sum(map(len,result.values()))
    print('Зданий',n,'проездов',len(ids),'ячеек',len(result),'изменение в байтах',delta)
    print('Проезды',sorted(ids))
    catalog['housing']['passages']={'buildings':n,'spans':len(ids)}
    (OUT/'catalog.json').write_bytes(orjson.dumps(catalog,option=orjson.OPT_INDENT_2))


if __name__=='__main__':bake()
