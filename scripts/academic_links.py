"""Поправки к дворовой сети Академического после district_access.py.

Оси OSM 35559808 (16.06.2009) и 55596252 → 89489525 (31.12.2012).
Источники по секторам в docs/places/academic-*.md. Координаты в дециметрах.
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


def street_curbs(curbs, points, streets):
    """Переход у площади Тито и пути у кольца Вавилова и на Ивана Бабушкина.
    Оси OSM 123432152, 123432157, 123432135 и 123432136 на 31.12.2012.
    Интервалы в дм вдоль игровой дороги, 1 справа по ходу от a к b.
    """
    cuts = [
        # Обе дорожки бульвара на западном развороте. По 4 м для каждого перехода.
        (267556, (-2985.1, 6920.6), (-2956.5, 6879.4),
         [(side, lo, lo + 40) for lo in (130, 340) for side in (-1, 1)]),
        # Дорожка 112933903 к переходу 1210701791 выходит на излом кромки.
        (279269, (-3558.5, 8019.6), (-3570.6, 8007.6), [(1, 0, 32)]),
        (280616, (-4007, 7264.8), (-3991.3, 7274.9), [(1, 149, 187)]),
        (280617, (-3991.3, 7274.9), (-3974.6, 7285.7), [(1, 0, 7)]),
        (280619, (-3934.2, 7309.9), (-3893.7, 7334.2), [(1, 44, 92)]),
        # Через обе колеи без коротких обломков у перекрёстка и между путями.
        (281127, (-3800, 7390.1), (-3795.9, 7384), [(-1, 39, 74), (1, 39, 74)]),
        (281128, (-3795.9, 7384), (-3789.2, 7373.6), [(-1, 0, 58), (1, 0, 60)]),
    ]
    extra = []
    for edge, a, b, gaps in cuts:
        street = streets[edge]
        assert dist(points[street['a']], a) < .01 and dist(points[street['b']], b) < .01
        for side, lo, hi in gaps:
            row = [edge, side, lo, hi]
            if row not in curbs:
                extra.append(row)
    curbs.extend(extra)
    return bool(extra)


def kedrova_stops(rows):
    # У «Морозко» обе отметки OSM v2 от 22.08.2012. Северную возвращаем
    # на место до смещения на 12,79 м. У этих точек нет посадок 196 и 329м.
    changed = False
    for node, source, target in [
        (940730317, [8829, 10989], [8954, 11016]),
        (940730319, [8502, 11049], [8502, 11049]),
    ]:
        row, = (r for r in rows if r[0] == 13 and r[2:4] == [0, node & 65535]
                and r[4:] in (source, target))
        assert row[1] in ('Улица Кедрова, 10', 'Магазин «Морозко»')
        if row[1] != 'Магазин «Морозко»' or row[4:] != target:
            row[1] = 'Магазин «Морозко»'
            row[4:] = target
            changed = True
    return changed


def arch_walk(rows):
    """Профсоюзная, 16/10. Выход 97704081 к переходу по оси 97704084 на 31.12.2012."""
    path = [8, 4, 0, 1153973011 & 65535, 9219, 12514, -165, -98, -203, -116, -130, -81]
    # От пересечения с тротуаром (−3223.9, 7365.9) до конца ребра 279580.
    tail = [-70, -37]
    row, = (r for r in rows if r[:len(path)] == path)
    if row == path + tail:
        return False
    assert row == path
    row.extend(tail)
    return True


def north(rows, graph, points, streets):
    # Начала в дециметрах от угла (-4096, 4096). Конец — примыкание
    # на Ферсмана и ворота у Вавилова, 11. Дальше двор не продолжаем.
    additions = [
        [8, 2, 0, 45194313 & 65535, 11841, 20458, -227, -242],
        [8, 2, 40, 180058735 & 65535, 18126, 10059, 80, 82],
        [16, 7, 0, 45328075 & 65535, 9734, 18608, 216, -175],
        [16, 12, 0, 1904931741 & 65535, 18191, 10126, 30, 30],
    ]
    extra = [r for r in additions if r not in rows]
    rows.extend(extra)
    changed = False
    # На Ферсмана длинная линия прогулки пересекала восстановленный въезд.
    # Оставляем длинную часть на тротуаре от кромки до прежнего конца.
    walk, = (r for r in rows if r[:4] == [16, 14, 0, 33150])
    if walk[4:] != [11830, 20398, 185, -190]:
        assert walk[4:] == [11694, 20538, 321, -330]
        walk[4:] = [11830, 20398, 185, -190]
        changed = True
    # Съезды пересекают швы дорожного графа. Последний проезд
    # Вавилова 180058736 уже в grounds, ось не дублируем.
    for edge, a, b, entry, cuts in [
        (279127, (-2924.1, 6155.1), (-2889.2, 6119.2), [-1, 182, 5, 22, 0], [[-1, 143, 221]]),
        (280717, (-2319.7, 5138.3), (-2284, 5102.5), None, [[1, 477, 506]]),
        (280718, (-2284, 5102.5), (-2248.4, 5066.6), [1, 8, -2, 20, 0], [[1, 0, 45]]),
        (280719, (-2248.4, 5066.6), (-2238.8, 5057), None, [[1, 97, 136]]),
        (280720, (-2238.8, 5057), (-2208.4, 5026.5), [1, 0, -1, 22, 0], [[1, 0, 39]]),
    ]:
        street = streets[edge]
        assert dist(points[street['a']], a) < .01 and dist(points[street['b']], b) < .01
        if entry and [edge, *entry] not in graph['entries']:
            graph['entries'].append([edge, *entry])
            changed = True
        for cut in cuts:
            if [edge, *cut] not in graph['curbs']:
                graph['curbs'].append([edge, *cut])
                changed = True
    return extra, changed


def restore(rows, graph, points, streets):
    cuts = street_curbs(graph['curbs'], points, streets)
    nodes, gates = graph['nodes'], graph['gates']
    if any(edge == 279561 and t == 0 for _, edge, t in gates):
        assert any(r[:6] == [8, 2, 0, 55596252 & 65535, 4566, 11501] for r in rows)
        return cuts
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


def crossings(graph, points, streets):
    # Если ось пересекает звено между узлами, кодируем расстояние в см
    # вдоль улицы. Не дробим дорожный граф ради одной полосы разметки.
    paint = {r[0]:r for r in graph['paint']}
    # На западном развороте 46620293 v3 от 04.11.2012 узлы 1997570500
    # и 1997570526 лежат на двух осях дорожек. Оставляем середину проезжей.
    west = paint[267556]
    assert west[:5] == [267556, 634, 635, 0, 0]
    changed = west[5:] != [0, 0, 1505, 3605]
    west[5:] = [0, 0, 1505, 3605]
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
    files = [OUT / 'grounds/-2_3.bin', OUT / 'access.bin', OUT / 'grounds/-2_2.bin']
    data = [orjson.loads(gzip.decompress(p.read_bytes())) for p in files]
    south, graph, upper = data
    points, streets, _ = roads()
    before = {s:total(south + upper, s) for s in (2, 4)}
    moved = west(south, graph)
    # К детсаду в 36А на Большой Черёмушкинской привязан поздний маршрут.
    # Снимаем только его адресную цель, сам проезд нужен соседям.
    stops = graph['houses']
    late = [-2458, 7841, -24450, 78152, 1]
    if late in stops:
        stops.remove(late)
        moved = True
    moved |= restore(south, graph, points, streets)
    moved |= kedrova_stops(south)
    moved |= arch_walk(south)
    moved |= boulevard(south)
    moved |= crossings(graph, points, streets)
    trimmed = vinokurova_stop(south)
    extra, openings = north(upper, graph, points, streets)
    if moved or trimmed or extra or openings:
        index = OUT / 'catalog.json'
        catalog = orjson.loads(index.read_bytes())
        layer = catalog['layers']['grounds']
        district = catalog['districts']['academic']['ground']
        layer['academic']['yard_shrubsMetres'] -= trimmed
        for row in extra:
            if row[0] == 16:
                layer['count']['дворовая обстановка'] += 1
                district[f'16.{row[1]}'] += 1
                if row[1] == 7:
                    length = round(hypot(*row[-2:]) / 10)
                    layer['academic']['yard_fenceMetres'] += length
                    layer['academic']['yard_railings'] += length
                elif row[1] == 12:
                    layer['academic']['yard_12'] += 1
        for style, key, field in [(2, 'access', 'accessMetres'), (4, 'path', 'walkMetres')]:
            count, length = before[style]
            after, metres = total(south + upper, style)
            layer['count']['дорожки'] += after - count
            layer['objects'][key] += after - count
            layer['lengths'][key] += metres - length
            district[f'8.{style}'] += after - count
            district[field] += metres - length
        for p, obj in zip(files, data):
            pack(p, orjson.dumps(obj))
        index.write_bytes(orjson.dumps(catalog, option=orjson.OPT_INDENT_2))
