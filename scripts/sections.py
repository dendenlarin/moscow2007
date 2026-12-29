"""Выбираем разновысотные секции зданий. Полигоны сами по себе
не задают дату. До применения требуется сверка корпуса и времени."""
from pathlib import Path
import collections
import sys
import osmium as osm
import orjson
from inventory import TAGS

FIELDS = TAGS | frozenset('building:min_level min_height roof:height roof:direction roof:orientation '
                          'building:height roof:angle roof:material tower:type'.split())


def sections(source):
    stream = (osm.FileProcessor(source)
              .with_locations("sparse_mem_array")
              .with_areas(osm.filter.KeyFilter("building:part"))
              .with_filter(osm.filter.EntityFilter(osm.osm.AREA))
              .with_filter(osm.filter.KeyFilter("building:part")))
    for area in stream:
        if area.tags.get("building:part") in ("no", "construction", "ruins", "proposed"):
            continue
        for ring in area.outer_rings():
            first = ring[0].location
            if not first.valid() or not (55.48 < first.lat < 56.055 and 37.08 < first.lon < 38.02):
                continue
            tags = {t.k: t.v for t in area.tags if t.k in FIELDS}
            index = area.orig_id() * (1 if area.from_way() else -1)
            holes = [[(n.lon,n.lat) for n in r] for r in area.inner_rings(ring)]
            yield ["part", index, tags, [(n.lon,n.lat) for n in ring], holes]


if __name__ == '__main__':
    dest = Path(".cache") / ("sections-" + sys.argv[1] + ".ndjson")
    count = collections.Counter()
    with dest.with_suffix(".next").open("wb") as file:
        for record in sections(sys.argv[2]):
            count.update(record[2].keys())
            file.write(orjson.dumps(record,option=orjson.OPT_APPEND_NEWLINE))
    dest.with_suffix(".next").replace(dest)
    print(dest, count, flush=True)
