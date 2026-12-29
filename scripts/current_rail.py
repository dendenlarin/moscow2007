"""Станция Канатчиково и оба путепровода на Малой окружной железной дороге."""
from academic_items import current

REPLACED={20147215,24630789,26277058,37702974}


def align(archive):
    # За южным краем участка у Загородного остаются три прежних линии.
    # Возвращаемся к ним за мостом, до следующего разветвления.
    rows={i:list(map(tuple,pts)) for i,t,pts,*_ in current()['ways']
          if t.get('railway')=='rail' and not t.get('tunnel') and len(pts)>1}
    assert archive.keys()==REPLACED
    assert len(rows)==50 and rows[26277058][-1]==rows[359378651][0]
    assert rows[24630789][-1]==rows[141209745][0]==rows[37702972][0]
    del rows[141209745],rows[37702972]
    rows[1106778153]=archive[20147215][:23]+rows[1106778153][4:]
    rows[359378651]=rows[359378651][:4]+[rows[124797116][2]]
    rows[124797116]=archive[26277058][24:][::-1]+rows[124797116][2:]
    rows[124797112]=rows[124797112][:11]+[rows[24630789][-1]]
    rows[24630789]+=archive[24630789][6:]
    return rows.items()
