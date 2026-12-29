import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch,BARK} from '../src/render/batch'
import {tree} from '../src/render/trees'

test('Стволы и корни замкнуты по окружности. У кустов и в дальнем плане нет лишних деталей',()=>{
  let detailed=0,rough=0
  for(const near of [true,false])for(const type of [0,1,2,3,4,5,6,8])for(let n=0;n<12;n++){
    const trunk=new Batch(),leaves=new Batch()
    tree(trunk,leaves,{x:-2980,z:6972,r:1.75+n*.27,type,seed:18517+71*n},near)
    assert.ok(trunk.pos.every(Number.isFinite)&&trunk.uv.every(Number.isFinite)&&leaves.pos.every(Number.isFinite))
    if(type===8){assert.equal(trunk.size,0);continue}
    const bark=trunk.tile.filter(t=>t===BARK).length
    if(!near){assert.equal(bark,0);continue}
    assert.ok(bark===14||bark===16)
    assert.deepEqual(trunk.pos.slice(0,6),trunk.pos.slice((bark-2)*3,bark*3))
    if(bark===16)detailed++
    else rough++
    let triangles=0
    for(let i=0;i<trunk.index.length;i+=3){
      const a=trunk.index[i],b=trunk.index[i+1],c=trunk.index[i+2]
      if(trunk.tile[a]!==BARK)continue
      const x=trunk.pos[3*a],y=trunk.pos[3*a+1],z=trunk.pos[3*a+2]
      const u=trunk.pos[3*b]-x,v=trunk.pos[3*b+1]-y,w=trunk.pos[3*b+2]-z
      const p=trunk.pos[3*c]-x,q=trunk.pos[3*c+1]-y,r=trunk.pos[3*c+2]-z
      assert.ok((v*r-w*q)*(x+2980)+(u*q-v*p)*(z-6972)>0)
      triangles++
    }
    assert.equal(triangles,bark===16?16:12)
  }
  assert.ok(detailed&&rough)
})

test('Тонкие ветви сужаются в кроне. В ближнем плане на дереве остаётся до 43 треугольников древесины',()=>{
  for(const type of [0,1,2,3,5])for(let seed=1;seed<29;seed++){
    const b=new Batch()
    b.level=0
    tree(b,new Batch(),{type,seed,r:2.7,x:0,z:0})
    const first=b.tile.filter(t=>t===BARK).length
    assert.ok(b.size<=37&&b.index.length<=43*3)
    const p=(k:number)=>b.pos.slice(3*k,3*k+3)
    const side=(i:number,j:number)=>Math.hypot(...p(i).map((v,n)=>v-p(j)[n]))
    for(let i=first;i<b.size;i+=7){
      assert.ok(side(i,i+2)>1.65*side(i+1,i+3))
      assert.ok(p(i+6)[1]>p(i+1)[1]&&p(i+1)[1]>p(i)[1])
    }
    for(let i=0;i<b.index.length;i+=3){
      const [a,c,d]=b.index.slice(i,i+3)
      assert.ok(a<b.size&&c<b.size&&d<b.size)
      assert.ok(side(a,c)>1e-5&&side(c,d)>1e-5&&side(d,a)>1e-5)
    }
  }
})
