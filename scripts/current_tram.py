"""Современные трамвайные пути Академического для scenery и tramways."""
from academic_items import current
from shapely import LineString, Point
from shapely.ops import nearest_points


# Два пути Кржижановского заменяют в том числе обратный ход 35409642.
# У всех новых линий есть oneway=yes для singleTrack в tramways.write.
SINGLE_WAYS = (
    123432135, 1301555255, 123432637, 1301555254, 1301555252,
    1301555251, 1301555253, 123432144, 1301555256, 123432136,
    # Оба сквозных пути, соединительные стрелки и отстойные пути
    # кольца «Черёмушки». По старой общей оси вагон уходил на оборот.
    123432143, 123432457, 123432458, 123432459, 123432461, 123432463,
    123432464, 123432466, 123432636, 1169442109, 1301555247,
    1301555248, 1301555249, 1301555250,
    # Вход, два рукава и общий выход петли Вавилова.
    123432152, 123432149, 123432141, 123432148, 123432153, 123432142,
    123432155, 123432138, 123432157,
    # Четыре поворота, прямые через перекрёсток и подходы по Вавилова.
    123432150, 123432151, 123444236, 123444241, 1301555257, 1301555258,
    1301702294, 1301702295, 1301702290, 1301702291, 1301702292, 1301702293,
    123444245, 319069445,
)
REPLACED = {35409642, 27101109, 46677225, 46677227, 46677228, 46677230,
            26318473, 33637866, 33637868, 33637869, 33637872}


def _midpoint(a, b):
    return tuple(round((x + y) / 2, 1) for x, y in zip(a, b))


def _cheryomushki(pts, ways):
    # От Загородного путепровода до развилки у кольца. Общая ось
    # проходит через середины поперечников встречных путей.
    forward = (1301555242, 1301555244, 1301555246, 123433346, 1379254987, 356731350)
    backward = (356731349, 1379254988, 1379178791, 1301555245, 1301555243)
    opposite = LineString([p for k in backward for p in ways[k]])
    axis = pts[:2]
    for k in forward:
        for p in ways[k][:-1]:
            q = nearest_points(Point(p), opposite)[1]
            axis.append(_midpoint(p, q.coords[0]))
    junction = _midpoint(ways[forward[-1]][-1], ways[backward[0]][0])
    ways[1301555247][0] = ways[1301555248][-1] = junction
    return axis + [junction]


def align(rows):
    """Вернуть новый список трамвайных линий, не меняя исходные теги и точки."""
    rows = list(rows)
    old = {oid: pts for oid, _, pts in rows}
    assert REPLACED <= old.keys(), "Нужны исходные линии tramways.routes()"
    tram = {oid: (t, pts) for oid, t, pts, *_ in current()['ways']
            if t.get('railway') == 'tram'}
    ways = {oid: list(map(tuple, pts)) for oid, (_, pts) in tram.items()}
    assert all(tram[k][0].get('oneway') == 'yes' for k in SINGLE_WAYS)

    # Два одиночных пути сходятся в общей вершине двухпутной линии.
    # Разнос у самого стыка выполняет turnouts.ts. Оставляем внешние
    # отрезки Вавилова и примыкания у путепровода.
    north = old[46677222]
    north = north[north.index((-3010.0, 5826.7)):]
    inbound, outbound = ways[123444245], ways[319069445]
    ways[123444245] = [north[0]] + inbound[inbound.index((-3012.7, 5823.2)) + 1:]
    ways[319069445] = outbound[:outbound.index((-3009.1, 5826.8))] + [north[0]]

    south = old[45437647][-1]
    for k, end in ((1301702294, 0), (1301702295, -1)):
        # Середина длинного звена остаётся на своей оси при нарезке тайлов.
        a, b = ways[k]
        ways[k] = [a, _midpoint(a, b), b]
        ways[k][end] = south

    edits = {46677222: north, 26325321: _cheryomushki(old[26325321], ways)}
    result = [(oid, tags, edits.get(oid, pts)) for oid, tags, pts in rows if oid not in REPLACED]
    result.extend((oid, tram[oid][0], ways[oid]) for oid in SINGLE_WAYS)
    assert len({oid % 65536 for oid, _, _ in result}) == len(result), "Повтор seed трамвая"
    return result
