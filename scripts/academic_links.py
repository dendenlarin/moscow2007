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
        assert any(r[:6] == [8, 2, 0, 55596252 & 65535, 4566, 11501] for r in rows)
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


def boulevard(rows):
    # Кедрова. По планам 37772430 (2009) и 79696587 (2012) совпадают
    # четыре точки между существующими продольными дорожками бульвара.
    assert rows[2280][:4] == [8, 4, 0, 22898] and rows[2515][:4] == [8, 4, 0, 64586]
    walk = [8, 4, 0, 37772430 & 65535, 14989, 14989, 84, -149, 38, -68, 69, -121]
    if walk in rows:
        return False
    rows.append(walk)
    return True


def vinokurova_stop(rows):
    # Винокурова, 7. Перед навесом 1819416118 сокращаем полосу
    # расчётной сирени current_yards.py. Край со стороны дома остаётся.
    old = [12, 9, 0, 31662, 20258, 7473, 137, 82]
    new = [12, 9, 0, 31662, 20317, 7508, 78, 47]
    if new in rows:
        return 0
    rows[rows.index(old)] = new
    return round(hypot(*old[-2:]) / 10) - round(hypot(*new[-2:]) / 10)


def crossings(graph):
    # Если ось пересекает звено между узлами, кодируем расстояние в см
    # вдоль улицы. Не дробим дорожный граф ради одной полосы разметки.
    points, streets, _ = roads()
    paint = {r[0]:r for r in graph['paint']}
    changed = False
    for edge, x, z in [
        (279170, -2588.7, 7628.0),  # Кедрова, OSM 480494114 от 02.09.2009
        # Гримау × Дмитрия Ульянова на плане 31.12.2012.
        # Северный переход уже есть в конце 281085.
        (279861, -2746.2, 7006.8),  # 1187040303
        (279071, -2742.1, 7024.9),  # 1187040424
        (280394, -2724.0, 7019.7),  # 1187040442
    ]:
        link = streets[edge]
        a, b = points[link['a']], points[link['b']]
        length = dist(a, b)
        axis = (b-a) / length
        t = ((x, z)-a) @ axis
        assert 3.04 < t < length-3.04 and dist((x, z), a+t*axis) < 1.2
        row = paint[edge]
        value = round(t*100)
        if len(row) == 8 and row[7] == value:
            continue
        assert len(row) in (5, 7, 8)
        if len(row) == 5:
            row.extend((0, 0))
        row[7:] = [value]
        changed = True
    return changed


def total(rows, style):
    lanes = [r for r in rows if r[:2] == [8, style]]
    # Как в academic_survey.py, округляем длину каждой ломаной по отдельности.
    metres = sum(round(sum(hypot(u, v) for u, v in zip(r[6::2], r[7::2])) / 10) for r in lanes)
    return len(lanes), metres


if __name__ == '__main__':
    files = [OUT / 'grounds/-2_3.bin', OUT / 'access.bin']
    data = [orjson.loads(gzip.decompress(p.read_bytes())) for p in files]
    before = {s:total(data[0], s) for s in (2, 4)}
    moved = west(*data)
    # К детсаду в 36А на Большой Черёмушкинской привязан поздний маршрут.
    # Снимаем только его адресную цель, сам проезд нужен соседям.
    stops = data[1]['houses']
    late = [-2458, 7841, -24450, 78152, 1]
    if late in stops:
        stops.remove(late)
        moved = True
    moved |= restore(*data)
    moved |= boulevard(data[0])
    moved |= crossings(data[1])
    trimmed = vinokurova_stop(data[0])
    if moved or trimmed:
        index = OUT / 'catalog.json'
        catalog = orjson.loads(index.read_bytes())
        layer = catalog['layers']['grounds']
        district = catalog['districts']['academic']['ground']
        layer['academic']['yard_shrubsMetres'] -= trimmed
        for style, key, field in [(2, 'access', 'accessMetres'), (4, 'path', 'walkMetres')]:
            count, length = before[style]
            after, metres = total(data[0], style)
            layer['count']['дорожки'] += after - count
            layer['objects'][key] += after - count
            layer['lengths'][key] += metres - length
            district[f'8.{style}'] += after - count
            district[field] += metres - length
        for p, obj in zip(files, data):
            pack(p, orjson.dumps(obj))
        index.write_bytes(orjson.dumps(catalog, option=orjson.OPT_INDENT_2))
