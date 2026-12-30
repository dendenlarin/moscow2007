"""Поправки к дворовой сети Академического после district_access.py.

Оси OSM 35559808 (16.06.2009) и 55596252 → 89489525 (31.12.2012).
Подробнее в docs/places/academic-southwest.md. Координаты в дециметрах.
"""
from heapq import heappop, heappush
from math import dist, hypot
import gzip

import orjson
from cheryomushkinsky import restore as west
from elevation import roads
from osm09 import OUT, pack


def exits(graph, first):
    """Как в district_access.py, с сохранением индексов и остальных дворов."""
    nodes, edges = graph['nodes'], graph['edges']
    links = [[] for _ in nodes]
    for a, b in edges:
        length = dist(nodes[a][:2], nodes[b][:2])
        links[a].append((b, length))
        links[b].append((a, length))
    seen = {}
    queue = []
    for gate, (node, _, _) in enumerate(graph['gates']):
        heappush(queue, (0, gate, node))
    while queue:
        cost, gate, a = heappop(queue)
        if a in seen:
            continue
        seen[a] = cost
        if gate >= first:
            nodes[a][2] = gate
        for b, length in links[a]:
            if b not in seen:
                heappush(queue, (cost + length, gate, b))
    assert len(seen) == len(nodes)
    for edge in edges:
        a, b = edge
        if (nodes[a][2] >= first or nodes[b][2] >= first) and seen[a] < seen[b]:
            edge.reverse()


def restore(rows, graph):
    points, streets, _ = roads()
    nodes, gates = graph['nodes'], graph['gates']
    if any(edge == 279561 and t == 0 for _, edge, t in gates):
        assert rows[-1][:4] == [8, 2, 0, 55596252 & 65535]
        return False
    first = len(gates)

    def connect(way, start, chain, street, t):
        x, z = nodes[start][:2]
        row = [8, 2, 0, way & 65535, x + 40960, z - 61440]
        for u, v in chain:
            assert not any(n[:2] == [u, v] for n in nodes)
            row.extend([u - x, v - z])
            x, z = u, v
            node = len(nodes)
            nodes.append([u, v, len(gates)])
            graph['edges'].append([start, node])
            start = node
        end = points[streets[street]['b' if t else 'a']]
        assert dist(end, [x / 10, z / 10]) < .01
        gates.append([start, street, t])
        rows.append(row)

    assert nodes[1000][:2] == [-31825, 75981]
    assert nodes[313][:2] == [-36394, 72941]
    connect(35559808, 1000, [(-31087, 76419)], 281103, 1)
    # Бордюр с двух сторон узла, ограда заканчивается за кромкой проезда.
    graph['entries'].append([281103, -1, 41, 0, 22, 0])
    graph['curbs'].extend([[281103, -1, 2, 41], [281104, -1, 0, 39]])
    fence = rows.index([16, 10, 0, 62451, 9209, 14474, -40, 69])
    rows[fence][-2:] = [-36, 63]

    connect(55596252, 313, [(-36539, 72855)], 279553, 0)
    # Последнее звено переходит границу двух секторов к тому же узлу 600090964.
    connect(55596252, 313, [(-36290, 72770), (-36195, 72612), (-36124, 72495),
                            (-36067, 72398), (-35956, 72211), (-35848, 72031)], 279561, 0)
    # На подходе к арке оставляем пару пешеходов между стеной и кромкой проезда.
    walk = rows.index([16, 15, 0, 40577, 4918, 10717, 80, 50])
    rows[walk][4:] = [4913, 10713, 66, 42]
    exits(graph, first)
    return True


def total(rows):
    lanes = [r for r in rows if r[:2] == [8, 2]]
    # Как в academic_survey.py, округляем длину каждой ломаной по отдельности.
    metres = sum(round(sum(hypot(u, v) for u, v in zip(r[6::2], r[7::2])) / 10) for r in lanes)
    return len(lanes), metres


if __name__ == '__main__':
    files = [OUT / 'grounds/-2_3.bin', OUT / 'access.bin']
    data = [orjson.loads(gzip.decompress(p.read_bytes())) for p in files]
    before, length = total(data[0])
    moved = west(*data)
    # К детсаду в 36А на Большой Черёмушкинской привязан поздний маршрут.
    # Снимаем только его адресную цель, сам проезд нужен соседям.
    stops = data[1]['houses']
    late = [-2458, 7841, -24450, 78152, 1]
    if late in stops:
        stops.remove(late)
        moved = True
    if restore(*data) or moved:
        after, metres = total(data[0])
        index = OUT / 'catalog.json'
        catalog = orjson.loads(index.read_bytes())
        layer = catalog['layers']['grounds']
        district = catalog['districts']['academic']['ground']
        layer['count']['дорожки'] += after - before
        layer['objects']['access'] += after - before
        layer['lengths']['access'] += metres - length
        district['8.2'] += after - before
        district['accessMetres'] += metres - length
        for p, obj in zip(files, data):
            pack(p, orjson.dumps(obj))
        index.write_bytes(orjson.dumps(catalog, option=orjson.OPT_INDENT_2))
