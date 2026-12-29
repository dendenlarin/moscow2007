"""Поправки к декабрьскому графу. Все расстояния в метрах."""
from math import hypot

# Подземное служебное ответвление на Соколе заканчивается тупиком.
# Сохраняем его номера в файле и не рисуем как улицу над тоннелем.
TECHNICAL = 12

def sokol(points, edges, ways):
    # В декабрьском срезе оси полос дублёров шоссе нарисованы
    # в том же месте, что и съезды в тоннель. Раздвигаем их
    # на ширину проезжей части с запасом на две подпорные стенки.
    # Смещение вправо по ходу движения у опорных сечений.
    lookup={w:(first,n) for w,first,n in ways}
    def separate(way,offsets):
        if way not in lookup:return
        start,n=lookup[way]
        assert max(offsets)<=n
        anchors=sorted(offsets.items())
        for (lo,left),(hi,right) in zip(anchors,anchors[1:]):
            a=edges[start+lo][0]
            b=edges[start+hi-1][1]
            u=points[b][0]-points[a][0]
            v=points[b][1]-points[a][1]
            length=hypot(u,v)
            for k in range(lo,hi):
                d=(left+(right-left)*(k-lo)/(hi-lo))/length
                j=edges[start+k][0]
                x,z=points[j]
                points[j]=(round(x-d*v,1),round(z+d*u,1))
    separate(30833022,{10:0,11:8,12:15,14:15,15:13,16:9,18:0})
    separate(30659538,{0:0,1:4.5,3:8,5:9,6:10,7:6.5,8:0})
    # Две трубы тоннеля по три ряда должны вмещать встречные
    # потоки и иметь раздельные стенки также под Ленинградкой.
    separate(38578613,{0:0,3:2,6:3.5,10:3.8,17:4.3,21:4.5,26:2,29:1,33:0})
    separate(38578713,{4:0,7:1.6,11:4,16:4.1,22:2,26:2.4,28:0})
    separate(46851298,{0:0,1:1,3:.9,6:0})

# На пересечениях с домами уточняем оси проездов по линиям 2016 года.
# Сохраняем число рёбер и привязку концов к старым улицам.
def academic(points, edges, ways):
    # Номер первого узла по ходу движения и новая последовательность.
    edits={
        40703123:(0,[(-3532.2,6950.4),(-3502,6967.4),(-3471.9,6984.4),
                     (-3433.9,7006.9),(-3396,7028.8),(-3358.1,7050.5),(-3320.1,7072.6)]),
        40608499:(1,[(-3447.6,6943.9),(-3423.2,6903.4),(-3398.9,6863),
                     (-3374.5,6822.5),(-3350.2,6782.1)]),
        39910790:(7,[(-1385.5,6498.4),(-1361.7,6484.6),(-1342.8,6508.6)]),
        35411302:(1,[(-2744.9,7121.2),(-2769.9,7159.9),(-2794.8,7198.6),
                     (-2817.4,7235.1),(-2840,7271.6)]),
    }
    for way,start,n in ways:
        if way not in edits:continue
        pos,seq=edits[way]
        assert pos+len(seq)<=n+1
        for j,pt in enumerate(seq,pos):
            node=edges[start+j][0] if j<n else edges[start+n-1][1]
            assert hypot(points[node][0]-pt[0],points[node][1]-pt[1])<13
            points[node]=pt

# В архиве несколько открытых проездов под эстакадами размечены
# тоннелями. Где это возможно, мост ставим на верхнюю дорогу.
# Ключ — линия 2009, пара — начало и число уже разбитых отрезков.
DECKS={
    # Лужнецкая эстакада, её съезды и проезд над порталом Гагаринского тоннеля.
    23170811:(0,21),28447037:(14,21),27786999:(0,14),
    27786958:(0,5),27786955:(3,6),27786915:(0,5),
    26277094:(5,3),26277096:(0,2),
    # Новорижское, Ленинградское шоссе у Беломорской и южная часть МКАД.
    24694752:(1,4),40323025:(24,4),6109522:(25,2),27599370:(53,2),
    30131174:(1,1),30131176:(22,1)
}
OPEN_UNDER={25152785,27786894,27786896,27787001}
# Место для выхода с ТТК к Кутузовскому и примыкание в тоннеле Нахимовского.
APPROACHES={23397214:(0,2),25423157:(12,1)}


def decks(points,edges,ways,layers,bridge,tunnel):
    for way,start,n in ways:
        if way==30371839:
            # Створ на Центральной после пересечения съезда Киевского шоссе.
            points[edges[start+n-1][1]]=(-19791.2,16639.7)
        if way in OPEN_UNDER:
            for i in range(start,start+n):
                a,b,name,f=edges[i]
                edges[i]=(a,b,name,f&~tunnel)
        if way not in DECKS and way not in APPROACHES:continue
        pos,size=(DECKS if way in DECKS else APPROACHES)[way]
        assert pos+size<=n
        flag=bridge if way in DECKS else tunnel
        if flag==bridge:layers.append((start+pos,size,1))
        for i in range(start+pos,start+pos+size):
            a,b,name,f=edges[i]
            edges[i]=(a,b,name,f|flag)


def mayakovsky(points,info,edges,ways):
    # Отвод к площади должен отделиться до стенки Маяковского тоннеля.
    # Добавляем короткий участок разгона в конец таблицы, сохраняя номера
    # старых рёбер и связь обоих направлений с прежними перекрёстками.
    lookup={w:start for w,start,n in ways}
    ramp=lookup[23387955]
    run=lookup[30502841]+7
    a,b,name,f=edges[ramp]
    assert edges[run][1]==a and run==142210
    points[b]=(-1557.7,-2071.1)
    points[edges[ramp+1][1]]=(-1526.1,-2106.6)
    node=len(points)
    points.append((-1584.4,-2040.6))
    info.append(0)
    edges[ramp]=(node,b,name,f)
    ways.append((23387955,len(edges),1))
    edges.append((edges[run][0],node,name,f))
