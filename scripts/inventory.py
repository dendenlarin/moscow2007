"""Отдельный слой контуров там, где их не хватало в 2009-м.

Здесь нет дорог. Убираем новые постройки с известным годом и стройки.
Список кандидатов в .cache используется на втором этапе сборки.
"""
from pathlib import Path
import collections, re, sys
import osmium as osm
import orjson


TAGS = frozenset('building building:levels height roof:shape roof:levels roof:colour building:material name '
                 'start_date building:year year_built building:architecture building:colour building:flats '
                 'landuse natural leisure addr:street addr:housenumber addr:place addr:city historic '
                 'heritage wikidata building:use building:part building:series'.split())


def candidates(source, recent=False):
    data = (osm.FileProcessor(source)
            .with_locations("sparse_mem_array")
            .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
            .with_filter(osm.filter.KeyFilter("building", "landuse", "leisure", "natural", "waterway")))
    for w in data:
        if len(w.nodes) < 4 or w.nodes[0].ref != w.nodes[-1].ref:
            continue
        p = w.nodes[0].location
        if not p.valid() or not (55.48 < p.lat < 56.055 and 37.08 < p.lon < 38.02):
            continue
        t = dict(w.tags)
        if t.get('building') in ['no', 'construction', 'ruins', 'roof', 'proposed']:
            continue
        age = re.search(r'\b(\d{4})\b', t.get('start_date', '') or t.get('building:year', ''))
        if not recent and ((age and int(age.group(1)) > 2009) or 'construction' in t):
            continue
        if 'building' in t:
            kind = 'home'
        elif recent:
            continue
        elif t.get('waterway') == 'riverbank' or t.get('natural') == 'water' or t.get('landuse') in ('reservoir', 'basin'):
            kind = 'water'
        elif t.get('leisure') in ('park', 'garden') or t.get('landuse') in ('forest', 'recreation_ground', 'cemetery') or t.get('natural') in ('wood', 'scrub'):
            kind = 'park'
        else:
            continue
        tags = {k:v for k,v in t.items() if k in TAGS}
        yield [kind, w.id, tags, [(n.lon, n.lat) for n in w.nodes if n.location.valid()]]


if __name__ == '__main__':
    count = collections.Counter()
    recent = '--recent' in sys.argv
    path = Path('.cache/recent.ndjson' if recent else '.cache/inventory.ndjson')
    with path.with_suffix('.next').open('wb') as out:
        for record in candidates(sys.argv[-1], recent):
            count[record[0]] += 1
            out.write(orjson.dumps(record, option=orjson.OPT_APPEND_NEWLINE))
    path.with_suffix('.next').replace(path)
    print(path, count)
