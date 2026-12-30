"""Подготовить рабочие границы районов. Источники и условия в docs/districts.md."""
from pathlib import Path
import orjson
import shapely as geo
from osm09 import CACHE, project


def polygons(g):
    return [p for p in geo.get_parts(g) if p.geom_type == "Polygon" and p.area]


def districts():
    data = orjson.loads((CACHE / "mo.geojson").read_bytes())
    rows, shapes = {}, {}
    for item in data["features"]:
        props = item["properties"]
        if props["TYPE_MO"] != "Муниципальный округ":
            continue
        key = props["OKATO"]
        rows[key] = dict(id=key, name=props["NAME"], okrug=props["ABBREV_AO"])
        g = geo.from_geojson(orjson.dumps(item["geometry"]))
        def xz(lon, lat):
            x, y = project(lon, lat)
            return x, -y
        g = geo.transform(g, xz, interleaved=False)
        shapes[key] = geo.set_precision(geo.union_all(polygons(geo.make_valid(g))), .1)

    # Пять общих сторон привязываем к контуру игры. У соседей меняем ту же
    # цепочку в обратном направлении, включая вершины тройных стыков.
    rel, ring = orjson.loads((CACHE / "academic-boundary.json").read_bytes())
    assert rel == 1281220
    key = "45293554"
    old = shapes[key]
    ak = geo.set_precision(geo.Polygon(ring), .1)
    edge = list(ak.exterior.coords)[:-1][::-1]
    def nearest(pt):
        return min(range(len(edge)), key=lambda i: geo.Point(pt).distance(geo.Point(edge[i])))
    for k, g in shapes.items():
        if k == key or not old.intersects(g):
            continue
        assert not g.interiors
        outer = list(geo.line_merge(g.exterior.difference(old.exterior)).coords)
        a, b = nearest(outer[-1]), nearest(outer[0])
        shapes[k] = geo.Polygon(outer[1:-1] + (edge + edge)[a:(b if b > a else b + len(edge)) + 1])
    shapes[key] = ak
    assert len(shapes) == 125 and geo.coverage_is_valid(list(shapes.values()))
    whole = geo.union_all(list(shapes.values()))
    assert not any(poly.interiors for poly in polygons(whole))

    for k in sorted(rows):
        # Острова и внутренние кольца храним раздельно. Координаты в дм.
        def coords(ring):
            return [round(10 * n) for point in list(ring.coords)[:-1] for n in point]
        assert shapes[k].is_valid
        rings = [coords(r) for p in polygons(shapes[k]) for r in [p.exterior, *p.interiors]]
        yield orjson.dumps(dict(**rows[k], rings=rings))


if __name__ == "__main__":
    Path("scripts/districts.json").write_bytes(b"[\n" + b",\n".join(districts()) + b"\n]\n")
