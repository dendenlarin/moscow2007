"""Западный тупик Черёмушкинского проезда. После district_access.py.

OSM 30659601 v8 от 20.09.2010, срез 31.12.2012. В декабре 2009 тот же
тупик на смещённом плане. Совмещаем конец нынешней улицы с историческим
ответвлением 36379199. Сохраняем номера ворот, рёбер и строк карты.
"""
import gzip
import orjson
from shapely import LineString, Point, union_all
from osm09 import OUT, pack


def restore(rows, graph):
    nodes, edges = graph['nodes'], graph['edges']
    if rows[1710][3] == (30659601 & 65535):
        assert nodes[1361][:2] == [-29570, 64305]
        return False
    assert graph['gates'][195] == [1441, 279153, 1]
    assert nodes[1441] == [-29267, 64209, 195]
    # Храним дециметры. Между поворотами спроецированы существующие узлы
    # парковочных карманов и примыкающих проездов. Южные подъезды сохранены.
    def move(i, x, z, u, v):
        assert nodes[i] == [x, z, 195]
        nodes[i] = [u, v, 195]

    move(1383, -29480, 64201, -29480, 64276)
    move(1361, -29572, 64209, -29570, 64305)
    move(1340, -29706, 64251, -29640, 64330)
    move(1335, -29731, 64259, -29695, 64350)
    move(1246, -30294, 64443, -30394, 64600)
    move(1238, -30338, 64471, -30419, 64674)
    move(1231, -30361, 64504, -30448, 64759)
    edges[edges.index([1364, 1441])] = [1364, 1361]
    end = len(nodes)
    nodes.append([-30656, 64694, 195])
    edges.append([end, 1246])

    def line(i, seed, points, new_seed=None):
        row = rows[i]
        assert row[3] == seed
        x, z = -40960, 61440
        row[3:] = [seed if new_seed is None else new_seed]
        for u, v, *_ in points:
            row.extend((u-x, v-z))
            x, z = u, v

    def lane(i, seed, indices, way=None, keep=0):
        assert rows[i][:3] == [8, 2, 0]
        tail = rows[i][4 + 2 * keep:] if keep else []
        line(i, seed, [nodes[k] for k in indices], way and way & 65535)
        rows[i].extend(tail)

    lane(1710, 17913, [1441, 1383, 1361, 1340, 1335, 1246, end], 30659601)
    lane(1503, 64613, [1335, 1331, 1323])
    lane(1509, 17913, [1246, 1238, 1231, 1205], keep=4)
    lane(1692, 6719, [1361, 1364], keep=2)

    # Ограда 227619068 идёт по оси прежнего проезда. Сохраняем части
    # за проезжей полосой. Поздние кусты, парковку и расчётный фонарь
    # в полосе отключаем без сдвига ключей соседних объектов.
    line(21167, 12540, [(-30370, 64660), (-30452, 64944), (-30540, 64973)])
    line(21184, 23658, [(-29576, 64414), (-29609, 64427)])
    line(10550, 40950, [(-30713, 64625), (-30682, 64660)])
    # Восемь деревьев с позднего плана перекрывали полосу шириной 4,32 м.
    # Вырез ограничен восстановленными участками, ряды вне них не меняются.
    parts = [[1441, 1361, end], [1361, 1364], [1335, 1331], [1246, 1205]]
    lane_axis = union_all([LineString([nodes[i][:2] for i in ids]) for ids in parts])
    for row in rows:
        if row[0] == 12 and len(row) == 6:
            if lane_axis.distance(Point(row[4]-40960, row[5]+61440)) < 21.6:
                row[0] = -1
    # Четыре парковочных кармана после сдвига оси остались посреди газона.
    for i, seed in ((10551, 49670), (21170, 1669), (21182, 47317),
                    (21174, 28156), (21175, 1669), (21176, 6087), (21674, 28156)):
        assert rows[i][3] == seed
        rows[i][0] = -1

    stops = graph['houses']
    i = stops.index([-2909, 6444, -29374, 64297])
    stops[i] = [-2909, 6444, -29374, 64243]
    stops.append([-2981, 6475, *nodes[1324][:2]])  # № 5
    return True


if __name__ == '__main__':
    files = [OUT / 'grounds/-2_3.bin', OUT / 'access.bin']
    data = [orjson.loads(gzip.decompress(p.read_bytes())) for p in files]
    if restore(*data):
        for p, obj in zip(files, data):
            pack(p, orjson.dumps(obj))
