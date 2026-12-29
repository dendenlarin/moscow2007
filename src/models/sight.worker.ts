import type {Mesh} from 'three'
import {buffers,serializeGeometry} from './mesh-data.ts'
import {sights} from './sights.ts'

self.onmessage=({data:{id,levels}}:MessageEvent<{id:string;levels?:number[]}>)=>{
  const sight=sights.find(s=>s.id===id)!
  const group=sight.build(levels)
  const model=serializeGeometry((group.children[0] as Mesh).geometry)
  self.postMessage({id,model},{transfer:buffers(model)})
}
