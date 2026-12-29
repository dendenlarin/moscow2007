"""Выгрузка среза how-old-is-this.house для сопоставления домов.

© how-old-is-this.house, 2024. Лицензия базы данных ODbL 1.0.
Не берём фотографии, материалы о владельцах и тексты описаний.
"""
from pathlib import Path
import collections
import hashlib
import sqlite3
import sys
import numpy as np
import orjson
from pyproj import CRS, Transformer
import shapely as shp
from osm09 import project, CACHE, BOUNDS

SHA256 = '460eb74f35bb9be43ad095ca61738fd3402fad976949639e94563839e91f0fc8'
AGES = CACHE/'ages.ndjson'
TO_METRES = Transformer.from_crs(CRS('EPSG:3857'),project.crs,always_xy=True)
ENVELOPE = (0,32,48,48,64)


def dump(path):
    with path.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest() != SHA256:
            raise ValueError('Ожидается HOITH_database_231118.gpkg от 18.11.2023')
    conn=sqlite3.connect(path.resolve().as_uri()+'?mode=ro&immutable=1',uri=True)
    conn.execute("PRAGMA trusted_schema = OFF")
    cursor=conn.execute("""
        SELECT fid,geom,r_year_int,r_years_str,r_adress,r_floors,r_style,isApartmentBuilding
        FROM all_cities_181123
        WHERE fid IN (
            SELECT id FROM rtree_all_cities_181123_geom
            WHERE maxx>=? AND minx<=? AND maxy>=? AND miny<=?)
        AND (r_floors>0 OR r_year_int>0 OR length(r_adress)>0 OR length(r_style)>0)
        """,(4125000,4240000,7440000,7590000))
    count=collections.Counter()
    with AGES.open('wb') as output:
        while rows:=cursor.fetchmany(4096):
            wkb=[r[1][8+ENVELOPE[(r[1][3]>>1)&7]:] for r in rows]
            shapes=shp.from_wkb(wkb,on_invalid='ignore')
            shapes=shp.transform(shapes,TO_METRES.transform,interleaved=False)
            centres=shp.get_coordinates(shp.centroid(shapes),return_index=True)
            for (x,y),i in zip(*centres):
                z=-y
                if x<BOUNDS[0]-200 or x>BOUNDS[2]+200 or z<BOUNDS[1]-200 or z>BOUNDS[3]+200:continue
                g=shapes[i]
                if g.geom_type!='Polygon':
                    if g.geom_type!='MultiPolygon':continue
                    g=max(g.geoms,key=lambda q:q.area)
                if g.area<10:continue
                def loop(ring):
                    return np.round(np.array(ring.coords)[:-1]*[1,-1],1).tolist()
                key,_,yr,raw,address,n,style,apt=rows[i]
                level=int(n) if n and 1<=n<=120 and n%1==0 else 0
                year=int(yr) if yr and 1000<=yr<=2026 else 0
                value=[key,year,raw or '',address or '',level,style or '',int(bool(apt)),loop(g.exterior),
                       [loop(h) for h in g.interiors if shp.Polygon(h).area>=20]]
                output.write(orjson.dumps(value)+b'\n')
                count['all']+=1
                count['levels']+=bool(level)
                count['year']+=bool(year)
                count['later']+=year>2009
                count['address']+=bool(address)
                count['style']+=bool(style)
    conn.close()
    print('Описания в игровой области',dict(count),flush=True)


if __name__=='__main__':
    dump(Path(sys.argv[1]))
