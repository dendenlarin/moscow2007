"""Запасной план участков. Берём только то, что согласуется со старыми
корпусами и не повторяет более ранние планы. Отбор делает yards.py."""
import re
import sys
from collections import Counter
import osmium as osm
import orjson
from grounds import category
from osm09 import CACHE,xy_list,xy,inside

def tree_type(t):
    if t.get('leaf_type')=='needleleaved':return 4
    name=t.get('genus','').lower()+' '+t.get('species','').lower()
    for i,stem in enumerate(('betula','populus','tilia','picea','acer'),1):
        if stem in name:return i
    return 0


def extract(path):
    counts=Counter()
    final=CACHE/'grounds-2026.ndjson'
    with final.with_suffix('.next').open('wb') as out:
        data=(osm.FileProcessor(path).with_locations('sparse_mem_array')
            .with_filter(osm.filter.EntityFilter(osm.osm.WAY|osm.osm.NODE))
            .with_filter(osm.filter.KeyFilter('highway','amenity','leisure','landuse','natural','barrier')))
        for o in data:
            t=o.tags
            node=o.is_node()
            if node:
                if t.get('natural')!='tree':continue
                first=o.location
            else:
                if len(o.nodes)<2:continue
                first=o.nodes[0].location
            if not first.valid() or not (55.47<first.lat<56.06 and 37.08<first.lon<38.02):continue
            if node:
                kind='tree'
                pts=[xy(first.lon,first.lat)]
            else:
                kind=category(t)
                if t.get('barrier')=='hedge':kind='hedge'
                if t.get('natural')=='tree_row':kind='row'
                if not kind:continue
                if kind not in ('access','path','track','hedge','row') and not o.is_closed():continue
                if any(not n.location.valid() for n in o.nodes):continue
                pts=xy_list([(n.lon,n.lat) for n in o.nodes])
            if not inside(*pts[0]):continue
            dt=re.match(r'(\d{4})',t.get('start_date',''))
            if dt and int(dt[1])>2012:continue
            row=[o.id,kind,pts]
            if kind in ('tree','row'):row.append(tree_type(t))
            out.write(orjson.dumps(row,option=orjson.OPT_APPEND_NEWLINE))
            counts[kind]+=1
    final.with_suffix('.next').replace(final)
    print(dict(counts),flush=True)


def boundary(path):
    data=(osm.FileProcessor(path).with_locations('sparse_mem_array')
        .with_areas(osm.filter.KeyFilter('boundary'))
        .with_filter(osm.filter.EntityFilter(osm.osm.AREA))
        .with_filter(osm.filter.KeyFilter('boundary')))
    for o in data:
        if 'академический' not in o.tags.get('name','').lower():continue
        for ring in o.outer_rings():
            first=ring[0].location
            if not (55.63<first.lat<55.75 and 37.51<first.lon<37.65):continue
            coords=xy_list([(n.lon,n.lat) for n in ring])
            print(o.orig_id(),o.tags.get('name'),len(coords),flush=True)
            (CACHE/'academic-boundary.json').write_bytes(orjson.dumps([o.orig_id(),coords]))
            return
    raise ValueError('Не найдена граница Академического района')


if __name__=='__main__':
    boundary(sys.argv[1])
    extract(sys.argv[1])
