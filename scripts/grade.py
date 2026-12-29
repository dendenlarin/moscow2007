"""Выравнивание рельефа только вдоль уличной сети.

По обе стороны осевой линии подсчитываем уклоны тех же треугольников, что
и в игре. Превышение порога вдоль и поперёк улицы даёт вклад в поправку
к отметкам грунта. У естественного склона вдали от дороги нет ограничений.
"""
from pathlib import Path
import orjson
import numpy as np
from scipy import sparse
from roads import BRIDGE,TUNNEL

# Настройки модели, не строительные нормативы.
LONGITUDINAL=np.array([.055,.065,.076,.098,.126,.011],np.float32)
TRANSVERSE=np.array([.022,.026,.032,.048,.077,.016],np.float32)


def triangles(points,edges,origin,step,width):
    # Один и тот же треугольник может попасть в развязку нескольких дорог.
    # Собираем ограничения по классам дороги с шагом по азимуту 5,625°.
    # Короткая площадка у портала. Если мост переходит сразу в тоннель,
    # грунт в их общей точке задаёт отметку дороги с обеих сторон.
    flag=edges['attr']
    fixed=np.zeros(len(points),dtype='uint8')
    for mask,bit in [(BRIDGE,1),(TUNNEL,2)]:
        sel=(flag&mask)!=0
        fixed[edges['a'][sel]]|=bit
        fixed[edges['b'][sel]]|=bit
    keep=((flag&(BRIDGE|TUNNEL))==0)|(fixed[edges['a']]==3)|(fixed[edges['b']]==3)
    nearby=np.zeros(len(points),dtype=bool)
    join=(fixed[edges['a']]==3)|(fixed[edges['b']]==3)
    nearby[edges['a'][join]]=True
    nearby[edges['b'][join]]=True
    keep|=nearby[edges['a']]|nearby[edges['b']]
    edges=edges[keep&((flag&15)<10)]
    a=points[edges['a']]
    d=points[edges['b']]-a
    attr=edges['attr']
    kind=attr&15
    category=np.select([kind<1,kind<3,kind<5,kind<7],[0,1,2,3],default=4)
    lane=(attr>>4)&15
    # На двухполосной набережной ось может быть плоской, а правая
    # колея попадать на соседний треугольник крутого берега.
    span=np.select([kind<5,kind<7],[lane*1.74+.9,lane*1.55+.45],default=0)
    return segments(a,d,span,category,np.where(kind<5,3.8,6),origin,step,width)


def platforms(origin,step,width):
    # Внутри вокзала расчёт по реальным осям путей и перронов.
    # За пределами площадки продолжают действовать обычные ограничения.
    yards=orjson.loads(Path('src/world/platforms.json').read_bytes())
    paths=[line['p'] for yard in yards.values() for line in yard]
    buildings=orjson.loads(Path('src/models/sights/station-plans.json').read_bytes())
    for key in yards:
        outline=buildings[key]['p']
        paths.append(outline+[outline[0]])
    # Привокзальная площадь под крытым переходом 96961039 к «Атриуму».
    paths.append([[2568.4,-827.9],[2531.6,-822],[2486,-809.6]])
    lines=np.array([(a,b) for path in paths for a,b in zip(path,path[1:])])
    n=len(lines)
    return segments(lines[:,0],lines[:,1]-lines[:,0],np.zeros(n),np.full(n,5),3,origin,step,width)


def segments(a,d,span,category,spacing,origin,step,width):
    angle=np.arctan2(d[:,1],d[:,0])
    rows=np.rint(angle*(32/np.pi)).astype('int64')&31
    length=np.linalg.norm(d,axis=1)
    diag=d[:,::-1]*[-1,1]/np.maximum(.05,length[:,None])
    all_codes=[]
    n=np.ceil(length/spacing).astype(int).clip(1)
    for k in range(n.max()+1):
        ids=np.flatnonzero(n>=k)
        pts=a[ids]+d[ids]*(k/n[ids])[:,None]
        for offset in (0,-1,1):
            if offset:
                active=span[ids]>0
                ix=ids[active]
                samples=pts[active]+diag[ix]*(span[ix]*offset)[:,None]
            else:ix,samples=ids,pts
            x,z=((samples-origin)/step).T
            u,v=np.floor(x).astype('int64'),np.floor(z).astype('int64')
            cell=(v*width+u)*2+((x-u)<(z-v))
            all_codes.append(((cell*32+rows[ix])*8)+category[ix])
    return np.unique(np.concatenate(all_codes))


def constraints(shape,codes,step,flat):
    # Вклад каждого из 16 соседних узлов B-сплайна в изменение высоты
    # вдоль сторон треугольника. Согласовано с Relief.vertex().
    cols=shape[1]
    weights=np.array([[8,32,8,0],[1,23,23,1],[0,8,32,8]],dtype=np.float32)/48
    offsets=(np.arange(4)[None,:]+np.arange(4)[:,None]*cols).reshape(1,-1)
    for start in range(0,len(codes),39000):
        data=codes[start:start+39000]
        t=(data>>8)&1
        z,x=np.divmod(data>>9,cols*2)
        i,j=x&1,z&1
        u=weights[i+1]-weights[i]
        v=weights[j+1]-weights[j]
        dx=(weights[j+t,:,None]*u[:,None,:]).reshape(-1,16)
        dz=(v[:,:,None]*weights[i+1-t,None,:]).reshape(-1,16)
        nodes=(((z>>1)-1)*cols+(x>>1)-1)[:,None]+offsets
        heights=flat[nodes]
        angle=((data>>3)&31).astype(np.float32)*(np.pi/32)
        sn=np.sin(angle)[:,None]
        cs=np.cos(angle)[:,None]
        for trans,maximum in [(False,LONGITUDINAL),(True,TRANSVERSE)]:
            gradient=dz*cs-dx*sn if trans else dx*cs+dz*sn
            limit=maximum[data&7]*step
            # Незначительные отклонения убирать не нужно. После изменения
            # поверхности пересматриваем все ограничения в следующем проходе.
            active=np.abs((gradient*heights).sum(axis=1))>limit*.93
            if np.any(active):
                yield nodes[active].astype(np.int32),gradient[active],limit[active]


def fit(h,points,edges,origin,step,river,quay):
    grid=origin,step*.5,h.shape[1]*2
    codes=np.concatenate([triangles(points,edges,*grid),platforms(*grid)])
    flat=h.ravel().copy()
    print('Проверено направлений уклона',len(codes),flush=True)
    for run in range(5):
        sections=list(constraints(h.shape,codes,step*.5,flat))
        if not sections:break
        indices,data,limit=[np.concatenate(a) for a in zip(*sections)]
        matrix=sparse.csr_matrix((data.ravel(),indices.ravel(),np.arange(0,data.size+1,16,dtype=np.int32)),
                                 shape=(len(limit),len(flat)))
        del indices,data,sections
        matrix.eliminate_zeros()
        # Локальная верхняя оценка второй производной. Минимизируем сумму
        # квадратов превышений, оставляем исходную форму при нулевом уклоне.
        magnitude=abs(matrix)
        inv=(magnitude.T@np.asarray(magnitude.sum(axis=1)).ravel()+.002)
        active=np.flatnonzero(inv>.002)
        source=flat[active]
        shoreline=river.ravel()[active].astype(bool)
        low=np.where(shoreline,quay-.72,98.).astype(np.float32)-source
        high=np.where(shoreline,quay+1.3,273.).astype(np.float32)-source
        correction=np.zeros_like(source)
        progress=np.zeros_like(source)
        m=matrix[:,active]
        denom=inv[active]
        trans=m.T.tocsr()
        del matrix,magnitude,inv
        for _ in range(54):
            v=source+correction+.68*progress
            residual=m@v
            err=residual-np.clip(residual,-limit,limit)
            move=(trans@err+.00032*(v-source))/denom
            next_correction=np.clip(correction+.68*progress-move,low,high)
            progress=next_correction-correction
            correction=next_correction
        flat[active]=source+correction
        print('Поправки',run+1,len(active),'узлов, остаток > 0,5%',np.count_nonzero(np.abs(err)>.08),
              'макс.',round(float(max(abs(correction))),1),flush=True)
    return flat.reshape(h.shape)
