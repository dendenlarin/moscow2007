"""Сверка застройки, обстановки и покрытия района по данным игровой сборки."""
import argparse
from collections import Counter
import math
import numpy as np
import orjson
import shapely as shp
from elevation import roads
from roads import BRIDGE,TUNNEL,TECHNICAL
from quays import half_width
from shapely import Polygon, Point, LineString
from shapely.strtree import STRtree
from academic import bounds
from current_blocks import GARAGE,SCHOOL,NURSERY,COLLEGE,open_below
from profiles import read
from scenery import STOP
from house_keys import key as address,register
from register import ROWS
from volumes import decode
from osm09 import OUT,CHUNK,CACHE


def regions(p):
    x,z,r,t=map(lambda a:math.floor(a/CHUNK),p.bounds)
    for i in range(x,r+1):
        for j in range(z,t+1):yield i,j,f'{i}_{j}'


def buildings(p,solid=False):
    for i,j,key in regions(p):
        file=key+'.bin'
        cells=read('housing/'+file)
        if not cells:continue
        layers=[read('archive/'+file),read('infill/'+file),cells[0]]
        lookup={(r[0],r[1]):r for r in cells[1]}
        entries={(r[0],r[1]):len(r[-1])//2 for r in cells[3]} if len(cells)>3 else {}
        walls={(r[0],r[1]):r[3] for r in cells[4]} if solid and len(cells)>4 else {}
        for layer,items in enumerate(layers):
            for index,(kind,style,h,seed,*loop) in enumerate(items):
                if kind:continue
                k=(layer,index)
                row=lookup.get(k)
                if row and (len(row)==3 or solid and open_below(row)):continue
                geom=Polygon(decode(loop,i,j))
                if not p.contains(geom.centroid):continue
                if row and len(row)>14:
                    geom=Polygon(geom.exterior,[decode(s,i,j) for s in row[14]])
                if not geom.is_valid:geom=geom.buffer(0)
                if k in walls:
                    geom=shp.union_all([Polygon(decode(s,i,j)) for s in walls[k]])
                if not row:row=[layer,index,seed,h,style,0,0,0,0,0,0,0,'','']
                yield (layer,key,index,seed),geom,row,entries.get(k,0)


def road_conflicts(buildings,records):
    """Фасады, заходящие на покрытие более чем на дециметр, по ширине в игре."""
    pts,edges,_=roads()
    flags=edges['attr']
    ids=np.flatnonzero(((flags&15)<TECHNICAL)&(flags&(BRIDGE|TUNNEL)==0))
    coord=pts[np.column_stack((edges['a'][ids],edges['b'][ids]))]
    # Ищем по отрезкам целиком, включая въезды из соседних районов.
    tree=STRtree(buildings)
    x,z,r,t=shp.total_bounds(buildings)
    keep=(coord.min(axis=1)<[r+32,t+32]).all(axis=1)&(coord.max(axis=1)>[x-32,z-32]).all(axis=1)
    ids=ids[keep]
    widths=np.array([half_width(int(f)) for f in flags[ids]])
    lines=shp.linestrings(coord[keep])
    i,j=tree.query(lines,predicate='dwithin',distance=widths-.1)
    return [[records[b][0],int(ids[a]),round(float(widths[a]-lines[a].distance(buildings[b])),2)]
            for a,b in zip(i,j)]


def survey():
    p=bounds()
    counts=Counter()
    register_index=register()
    district={n:year for n,area,_,year in orjson.loads(ROWS.read_bytes())
              if area=='Академический' and year<=2012}
    years=set()
    levels=set()
    records=[]
    shapes=[]
    for key,geom,row,doors in buildings(p):
        ly,_,seed,h,style,level,date,flags,mat,roof,wall,cap,street,no,*_=row
        _,n=register_index.get(address(street,no),(0,0))
        if n in district and district[n]==date:
            years.add(n)
            if level:levels.add(n)
        counts.update(homes=1,materials=int(mat!=0),colours=int(wall!=0),levels=int(level>0),years=int(date>0),addresses=int(bool(street and no)),
                      residential=int(flags&128!=0),towers=int(flags&8192!=0),
                      garageRows=int(bool(flags&GARAGE) and level<=1),decks=int(bool(flags&GARAGE) and level>1),
                      schools=int(bool(flags&SCHOOL)),nurseries=int(bool(flags&NURSERY)),colleges=int(bool(flags&COLLEGE)),
                      doors=doors,withDoors=int(doors>0),unknownLarge=int(not level and geom.area>=420),
                      estimatedLarge=int(not level and not flags&8 and geom.area>=420))
        counts[['archive','infill','extra'][ly]]+=1
        x,z=geom.centroid.coords[0]
        shapes.append(geom)
        records.append([key,round(x,2),round(z,2),round(geom.area),h/10,level,date,street,no,flags,doors,style])
        if date>2012:raise ValueError((key,street,no,date))
    tree=STRtree(shapes)
    overlaps=[]
    for i,geom in enumerate(shapes):
        for j in tree.query(geom,predicate='intersects'):
            if j<=i:continue
            size=geom.intersection(shapes[j]).area
            if size>min(20,.04*min(geom.area,shapes[j].area)):
                overlaps.append([records[i][0],records[j][0],round(size,1)])
    conflicts=road_conflicts([geom for _,geom,_,_ in buildings(p,solid=True)],records)
    counts.update(roadConflicts=len(conflicts),overlapPairs=len(overlaps),register=len(district),
                  registerYear=len(years),registerLevels=len(levels))
    ground=Counter()
    for i,j,key in regions(p):
        for layer in ['archive','infill','grounds']:
            for kind,style,h,seed,*loop in read(layer+'/'+key+'.bin'):
                if not kind:continue
                coords=decode(loop,i,j)
                geom=LineString(coords) if len(coords)>1 and kind!=STOP else Point(coords[0])
                if not p.contains(geom.centroid):continue
                # У остановок в поле стиля может находиться текст названия.
                ground[f'{kind}.{0 if kind==STOP else style}']+=1
                if kind==8:
                    field='accessMetres' if style==2 else 'trackMetres' if style in (5,6) else 'walkMetres'
                    ground[field]+=round(geom.length)
    return dict(area=round(p.area),counts=counts,ground=ground,overlaps=overlaps,roadConflicts=conflicts,records=records)


if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--catalog',action='store_true')
    result=survey()
    (CACHE/'academic-survey.json').write_bytes(orjson.dumps(result))
    if args.parse_args().catalog:
        catalog=orjson.loads((OUT/'catalog.json').read_bytes())
        summary={k:result[k] for k in ('area','counts','ground')}
        summary['outline']=[round(n) for v in bounds().simplify(3).exterior.coords for n in v]
        catalog.setdefault('districts',{})['academic']=summary
        (OUT/'catalog.json').write_bytes(orjson.dumps(catalog,option=orjson.OPT_INDENT_2))
    print(result['counts'])
    print(result['ground'])
