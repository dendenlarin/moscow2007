import * as T from 'three'

/** Между потоком генерации и рендером передаются сами массивы. Объекты
 * сцены, материалы, текстуры и матрицы создаются только в клиенте. */
export type MeshData={
  attributes:[string,T.TypedArray,number,boolean][]
  index:T.TypedArray
  box:number[]
  sphere:number[]
}
export function serializeGeometry(g:T.BufferGeometry):MeshData{
  if(!g.boundingBox)g.computeBoundingBox()
  if(!g.boundingSphere)g.computeBoundingSphere()
  const bounds=g.boundingBox!,ball=g.boundingSphere!
  return {
    attributes:Object.entries(g.attributes).map(([name,a])=>[name,a.array,a.itemSize,a.normalized]),
    index:g.getIndex()!.array,
    box:[...bounds.min.toArray(),...bounds.max.toArray()],
    sphere:[...ball.center.toArray(),ball.radius]
  }
}

export function deserializeGeometry(data:MeshData){
  const g=new T.BufferGeometry()
  for(const [name,arr,dimension,normalized] of data.attributes)
    g.setAttribute(name,new T.BufferAttribute(arr,dimension,normalized))
  g.setIndex(new T.BufferAttribute(data.index,1))
  g.boundingBox=new T.Box3(new T.Vector3().fromArray(data.box),new T.Vector3().fromArray(data.box,3))
  g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(data.sphere),data.sphere[3])
  return g
}

export function buffers(data:MeshData):Transferable[]{
  return [data.index.buffer,...data.attributes.map(a=>a[1].buffer)] as ArrayBuffer[]
}
