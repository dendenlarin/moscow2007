"""Предметы с собственными привязками на плане Москвы 30 декабря 2009 года.

Источник © участники OpenStreetMap, CC BY-SA 2.0. См. docs/DATA.md.
Отдельная выгрузка сохраняет номер и версию даже там, где grounds заменил
архивную точку на координаты для движения транспорта.
"""
from pathlib import Path
import orjson
from osm09 import CACHE, inside, osm, xy


class Fixtures(osm.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.points = {k: [] for k in ('shelter', 'bench', 'bin', 'kiosk', 'outline')}

    def node(self, n):
        t = n.tags
        if not len(t):
            return
        if t.get('highway') == 'bus_stop' and t.get('shelter') == 'yes':
            key = 'shelter'
        elif t.get('amenity') in ('bench', 'waste_basket'):
            key = 'bench' if t['amenity'] == 'bench' else 'bin'
        elif t.get('shop') == 'kiosk':
            key = 'kiosk'
        else:
            return
        x, z = xy(n.lon, n.lat)
        if inside(x, z):
            self.points[key].append([n.id, n.version, x, z])

    def way(self, w):
        if w.tags.get('shop') != 'kiosk' or not w.is_closed():
            return
        p = [xy(n.lon, n.lat) for n in w.nodes]
        if len(p) < 4:
            return
        xs, zs = zip(*p)
        x, z = (min(xs) + max(xs))/2, (min(zs) + max(zs))/2
        if not inside(x, z):
            return
        # Сохраняем сам контур. Часть киосков уже представлена зданием.
        self.points['outline'].append([w.id, w.version, *[c for point in p[:-1] for c in point]])


if __name__ == '__main__':
    data = Fixtures()
    data.apply_file(str(CACHE/'moscow-091230.osm'), locations=True)
    for k, records in data.points.items():
        records.sort()
        print(k, len(records))
    target = Path('src/world/street-fixtures.json')
    target.write_bytes(orjson.dumps(data.points)+b'\n')
