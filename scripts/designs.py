"""Серии, адреса и подъезды из открытых карт. Не копируем ничего
про жильцов. Полученные ключи связываем через ранее проверенные контуры."""
from collections import Counter
import os,sys
import orjson
import osmium as osm
from osm09 import CACHE,xy,inside
from inventory import TAGS


def collect(year,path):
    nodes={}
    store={}
    common=Counter()
    # Запоминаем только положение входов, никакие коды дверей и номера квартир.
    data=(osm.FileProcessor(path).with_locations('sparse_mem_array')
        .with_filter(osm.filter.EntityFilter(osm.osm.WAY|osm.osm.NODE|osm.osm.RELATION))
        .with_filter(osm.filter.KeyFilter("entrance","building","design:ref","building:series")))
    for o in data:
        if o.is_node():
            if o.tags.get('entrance') not in ('yes','staircase','main','home','residential') and o.tags.get('building')!='entrance':continue
            if o.location.valid() and 55.47<o.location.lat<56.06 and 37.08<o.location.lon<38.02:
                nodes[o.id]=xy(o.location.lon,o.location.lat)
            continue
        design=o.tags.get('design:ref') or o.tags.get('building:series') or o.tags.get('design_ref','')
        entrances=[]
        if o.is_way():
            if len(o.nodes)<4:continue
            first=o.nodes[0].location
            if not first.valid() or not (55.47<first.lat<56.06 and 37.08<first.lon<38.02):continue
            entrances=[nodes[n.ref] for n in o.nodes if n.ref in nodes]
        if not design and not entrances:continue
        if not o.tags.get("building"):continue
        oid=o.id if o.is_way() else -o.id
        store[oid]=[design,entrances]
        common[design]+=1
    dest=CACHE/f'designs-{year}.ndjson'
    with dest.open('wb') as file:
        for i,(tag,entries) in sorted(store.items()):
            file.write(orjson.dumps([i,tag,entries],option=orjson.OPT_APPEND_NEWLINE))
    print(year,len(store),'зданий',len(store)-common[''],'с номерами проектов',sum(len(e) for d,e in store.values()),'подъездов')
    print(common.most_common(45))


if __name__=='__main__':
    collect(sys.argv[1],sys.argv[2])
