"""Набережные. Граница игровой поверхности и тип ограды согласованы
с шириной реконструированной дороги, архивные оси и вода не меняются.
"""
from collections import Counter
import math
import numpy as np
import shapely as shp
from roads import BRIDGE,TUNNEL,LINK

# См. E. Симонов, 1938 и обзор Archi.ru. Районы с известной породой камня,
# остальное распределение приблизительное. Коды согласованы с quays.ts.
EARTH, STONE, ROSE, IRON, RED, OPEN = range(6)


def half_width(attr):
    """Половина ширины покрытия уличных классов, см. roadWidth в roads.ts."""
    kind,lanes=attr&15,(attr>>4)&15
    if kind==8:return 1.8 if not lanes else 2.25 if lanes==1 else 3.25
    if kind>=10:return 1.9 if kind==10 else 3.25
    if lanes==1:return 2.6 if attr&LINK else 2.4
    return (lanes*(3.75 if kind<2 else 3.5 if kind<4 else 3.17)+.7)*.5


class Quays:
    def __init__(self,points,edges,names,levels):
        # За пределами этих групп река в основном сохраняет природные берега.
        ids=[i for i,f in enumerate(names) if 'набережная' in f.lower()]
        valid=(edges['attr']&(BRIDGE|TUNNEL)==0)&((edges['attr']&15)<10)
        streets=edges[valid&np.isin(edges['name'],ids)]
        coords=points[np.column_stack((streets['a'],streets['b']))]
        self.lines=shp.linestrings(coords)
        self.index=shp.STRtree(self.lines)
        self.names=[names[i] for i in streets['name']]
        self.widths=np.array([half_width(int(a)) for a in streets['attr']])
        # По одному метру с небольшим на проход и парапет, без переноса
        # самого графа. Общая маска исключает швы по границам тайлов.
        self.sidewalks=shp.buffer(self.lines,self.widths+2.42,quad_segs=12)
        self.sidewalk_index=shp.STRtree(self.sidewalks)
        # В низких устьях мостов и на их подходах надводная часть
        # ограды прерывается по ширине дороги. Под мостом высотой в
        # полный этаж пешеходная часть продолжается вместе с оградой.
        heights=np.zeros(len(points))
        for i,cm in levels:heights[i]=cm*.01
        attrs=edges['attr']
        low=(np.maximum(heights[edges['a']],heights[edges['b']])>-.4)&(
             np.minimum(heights[edges['a']],heights[edges['b']])<2.2)
        route=edges[(attrs&15<10)&low&(attrs&TUNNEL==0)]
        near=route[np.linalg.norm(points[route['a']],axis=1)<9100]
        self.crossings=shp.STRtree(shp.linestrings(points[np.column_stack((near['a'],near['b']))]))
        self.radius=np.array([half_width(int(a))+1.68 for a in near['attr']])
        self.change=0
        self.lengths=Counter()

    def trim(self,wet):
        ids=self.sidewalk_index.query(wet,predicate='intersects')
        if not len(ids):return wet
        result=wet.difference(shp.union_all(self.sidewalks[ids]))
        self.change+=wet.area-result.area
        return result

    def profiles(self,x,z,edges):
        if not edges:return [],[]
        # Разбиваем ребро только на стыках с подходами к мостам.
        pairs=np.array(edges).reshape(-1,2,2)*.1+[x,z]
        lines=shp.linestrings(pairs)
        candidates={}
        a,b=self.crossings.query(lines,predicate='dwithin',distance=25.)
        mask=shp.distance(lines[a],self.crossings.geometries[b])<self.radius[b]
        for j,k in zip(a[mask],b[mask]):
            candidates.setdefault(j,[]).append(k)
        if not candidates:return edges,self.styles(x,z,edges)
        selected=[]
        openings=set()
        for i,(p,q) in enumerate(pairs):
            def point(a):return [round((a[0]-x)*10),round((a[1]-z)*10)]
            if i not in candidates:
                selected.extend(point(p)+point(q))
                continue
            ids=candidates[i]
            decks=shp.union_all(shp.buffer(self.crossings.geometries[ids],self.radius[ids],quad_segs=12))
            for open_edge,pieces in [(False,lines[i].difference(decks)),(True,lines[i].intersection(decks))]:
                for part in shp.get_parts(pieces):
                    if part.length<.05:continue
                    r,s=point(part.coords[0]),point(part.coords[-1])
                    if r==s:continue
                    if open_edge:openings.add(len(selected)//4)
                    selected.extend(r+s)
        return selected,self.styles(x,z,selected,openings)

    def styles(self,x,z,edges,openings=()):
        if not edges:return []
        pairs=np.array(edges).reshape(-1,2,2)*.1+[x,z]
        centres=shp.points(np.mean(pairs,axis=1))
        ids=self.index.nearest(centres)
        distances=shp.distance(centres,self.lines[ids])-self.widths[ids]
        styles=[]
        for (a,b),i,d in zip(pairs,ids,distances):
            name=self.names[i]
            u,v=(a+b)*.5
            r=math.hypot(u,v)
            # У канала, Кремля и до Пресни каменная ограда
            # сохраняется в промежутках между сегментами проездов.
            style=EARTH
            if r<2700 or d<43 and r<8500 or -5850<u<550 and -700<v<4630:
                style=STONE
                if name=='Раушская набережная':
                    style=ROSE
                elif name=='Краснопресненская набережная' and u<-4550:
                    style=RED
                elif name.startswith(('Нагатинская','Даниловская','Новоданиловская',
                                      'Шелепихинская','Крутицкая','Новодевичья','Саввинская')):
                    style=IRON
            if style and len(styles) in openings:style=OPEN
            self.lengths[style]+=math.dist(a,b)
            styles.append(style)
        return styles

    def report(self):
        print('Дополнение берега для тротуаров',round(self.change),'м². Участки в метрах',
              {k:round(v) for k,v in sorted(self.lengths.items())})
