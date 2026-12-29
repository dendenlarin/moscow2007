"""Составные объекты застройки, включая дома с дворами, в отдельных срезах OSM.

Выбираем только дома, в которых атрибуты перенесены с линии на отношение.
Отрицательный id отличает отношение от одиночного контура того же номера.
"""
from pathlib import Path
import sys
import osmium as osm
import orjson
from inventory import TAGS


def buildings(source):
    stream = (osm.FileProcessor(source)
              .with_locations("sparse_mem_array")
              .with_areas(osm.filter.KeyFilter("building"))
              .with_filter(osm.filter.EntityFilter(osm.osm.AREA))
              .with_filter(osm.filter.KeyFilter("building")))
    for area in stream:
        if area.from_way() or area.tags.get("building") in ("no", "construction", "roof", "ruins", "proposed"):
            continue
        for ring in area.outer_rings():
            first = ring[0].location
            if not first.valid() or not (55.48 < first.lat < 56.055 and 37.08 < first.lon < 38.02):
                continue
            tags = {t.k: t.v for t in area.tags if t.k in TAGS}
            holes = [[(n.lon,n.lat) for n in r] for r in area.inner_rings(ring)]
            yield ["home", -area.orig_id(), tags, [(n.lon,n.lat) for n in ring], holes]


if __name__ == '__main__':
    dest = Path(".cache") / ("courts-" + sys.argv[1] + ".ndjson")
    count = 0
    with dest.with_suffix(".next").open("wb") as file:
        for record in buildings(sys.argv[2]):
            count += 1
            file.write(orjson.dumps(record,option=orjson.OPT_APPEND_NEWLINE))
    dest.with_suffix(".next").replace(dest)
    print(dest, count, flush=True)
