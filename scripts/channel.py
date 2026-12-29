"""Ось прогулочной линии. Получаем приближённую середину русла из
вырезки 2009 года. Водоотводный канал исключён. Конечные узлы выбираются
у причалов 478767708 и 444765730, с местом для манёвра.
"""
from pathlib import Path
import numpy as np
import orjson
import shapely as shp
from scipy import ndimage as nd
from scipy.spatial import Voronoi
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from elevation import water
from osm09 import xy


def sample(line,step):
    distances=np.linspace(0,line.length,round(line.length/step)+1)
    return shp.get_coordinates(shp.line_interpolate_point(line,distances))


def centre(river):
    outline=sample(river.exterior,5)
    v=Voronoi(outline[:-1])
    shp.prepare(river)
    inner=shp.contains_xy(river,*v.vertices.T)
    pairs=np.asarray(v.ridge_vertices)
    a,b=pairs[(pairs[:,0]>=0)&(pairs[:,1]>=0)&inner[pairs[:,0]]&inner[pairs[:,1]]].T
    n=len(v.vertices)
    lengths=np.linalg.norm(v.vertices[a]-v.vertices[b],axis=1)
    graph=coo_matrix((lengths,(a,b)),shape=(n,n)).tocsr()
    # Радиус описанной окружности до ближайших узлов обоих берегов.
    radii=np.zeros(n)
    for (i,_),(u,w) in zip(v.ridge_points,v.ridge_vertices):
        for j in (u,w):
            if j!=-1:radii[j]=np.linalg.norm(v.vertices[j]-outline[i])

    def nearest(lon,lat):
        distances=np.linalg.norm(v.vertices-xy(lon,lat),axis=1)
        return int(np.argmin(np.where(inner&(radii>45),distances,np.inf)))

    start=nearest(37.5716069,55.7435784)
    finish=nearest(37.6539552,55.730127)
    length,prev=dijkstra(graph,directed=False,indices=start,return_predecessors=True)
    if not 14000<length[finish]<17000:raise ValueError('Разрыв центральной линии')
    path=[finish]
    while path[-1]!=start:path.append(prev[path[-1]])
    raw=sample(shp.LineString(v.vertices[path[::-1]]),5)
    smooth=nd.gaussian_filter1d(raw,8,axis=0,mode='nearest')
    return shp.LineString(sample(shp.LineString(smooth),25))


def main():
    g=water()
    river=shp.union_all(g[7]+g[100])
    river=river.intersection(shp.box(-5800,-1200,2700,4900))
    river=max(shp.get_parts(river),key=lambda p:p.area)
    line=centre(river)
    if not river.buffer(-36).contains(line):raise ValueError('Проверить стеснённые участки')
    p=np.asarray(line.coords)
    # Отсчёты примерно через 25 м, в файле записаны разности дециметров.
    positions=np.rint(p*10).astype(int)
    delta=np.diff(positions,axis=0,prepend=np.zeros((1,2),dtype=int))
    out=Path('src/world/channel.json')
    out.write_bytes(orjson.dumps(delta.ravel().tolist())+b'\n')
    print(len(p),'узлов,',round(line.length,1),'м. Концы',p[[0,-1]].round(1).tolist())


if __name__=='__main__':
    main()
