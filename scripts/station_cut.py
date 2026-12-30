"""Выемка станции Канатчиково между Канатчиковским проездом и двором ТЭЦ-20.

Сетка 32 м сглаживает откос: у портала вокзала получалось −4,4 м.
Табличка над входом даёт 66,30 сажени, это 141,45 м, или −8,55 м от
игрового нуля. Западная сторона парка в той же сетке уже лежит около −8 м.
Парк выравниваем на −8,5 м, полку проезда и дворы соседних домов оставляем.
Ширина откоса и сход к обоим концам станции оценочные.

Нужна только стандартная библиотека. python3 scripts/station_cut.py
"""
from collections import defaultdict
import gzip
import json
from math import cos,floor,sin
from pathlib import Path
import struct

FILE=Path(__file__).resolve().parents[1]/'public/map/relief.bin'
# Начало у вокзала. X вдоль путей на север, D поперёк, к проезду.
CX,CZ,TURN=-1776.65,5343.1,2.015
YARD=-8.5
# Ось проезда в этих координатах, через 50 м.
STREET=[-16,-15,-14,-13,-11,-8,2,10,13,14,11,7,1,-5,-10,-8,-6]
# Дома на верхней полке: начало, конец, дальний край двора.
SHELVES=[(-93,-57,-6.5),(14,68,-15.5),(-129,-93,-14)]


def spline(meta,h):
    cols=meta['cols']
    def vertex(i,j):
        a,b=i-meta['x']//16,j-meta['z']//16
        wx=(1,23,23,1) if a&1 else (8,32,8,0)
        wz=(1,23,23,1) if b&1 else (8,32,8,0)
        k=(b>>1)*cols+(a>>1)-cols-1
        return sum(wz[r]*wx[c]*h[k+r*cols+c] for r in range(4) for c in range(4))/23040-150
    def ground(x,z):
        i,j=floor(x/16),floor(z/16)
        u,v=x/16-i,z/16-j
        side=vertex(i+1,j) if u>=v else vertex(i,j+1)
        return (1-max(u,v))*vertex(i,j)+abs(u-v)*side+min(u,v)*vertex(i+1,j+1)
    return ground


ramp=lambda v,a,b:min(1,max(0,(v-a)/(b-a)))


def cells(meta,h):
    ground=spline(meta,h)
    result=defaultdict(lambda:[0]*25)
    c,s=cos(TURN),sin(TURN)
    for ix in range(-2050//4,-1350//4):
        for iz in range(4900//4,5850//4):
            dx,dz=ix*4-CX,iz*4-CZ
            x,d=dx*c-dz*s,dx*s+dz*c
            if not(-440<x<330 and -107<d<12):continue
            k=min(15,max(0,floor(x/50)+9))
            road=STREET[k]+(STREET[k+1]-STREET[k])*(x/50+9-k)
            top=road-7.5
            for a,b,edge in SHELVES:
                if a<=x<=b:top=min(top,edge)
            weight=ramp(top-d,0,10.5)*ramp(d,-107,-87)*ramp(x,-440,-350)*ramp(330-x,0,130)
            depth=round(min(0,YARD-ground(ix*4,iz*4))*weight*100)
            if not depth:continue
            for u in range((ix-1)//4,ix//4+1):
                for v in range((iz-1)//4,iz//4+1):
                    result[u,v][(iz-v*4)*5+ix-u*4]=depth
    return result


def cut(file=FILE):
    raw=gzip.decompress(file.read_bytes())
    off=struct.unpack_from('<I',raw)[0]+4
    meta,body=json.loads(raw[4:off]),raw[off:]
    cols,n=meta['cols'],meta['rows']*meta['cols']
    h=[0]*n
    for i in range(0,n,cols):
        row=0
        for j in range(i,i+cols):
            q=body[j]+(body[n+j]<<8)
            row+=(q>>1)^-(q&1)
            h[j]=row+(h[j-cols] if i else 0)
    local=cells(meta,h)
    # Повторный запуск заменяет свои квадраты, холм у «Горняка» остаётся.
    meta['land']=sorted([v for v in meta['land'] if not(-129<=v[0]<=-84 and 305<=v[1]<=366)]+
                        [[u,v,*data] for (u,v),data in local.items()])
    busy={(r[0],r[1]) for r in meta['rail']}
    assert not busy&set(local),'Выемка станции задевает профиль под мостом'
    info=json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode()
    info+=b' '*(-len(info)%4)
    file.write_bytes(gzip.compress(struct.pack('<I',len(info))+info+body,compresslevel=7,mtime=0))
    print('Станция Канатчиково, квадратов 16 м:',len(local),'байт:',file.stat().st_size)


if __name__=='__main__':
    cut()
