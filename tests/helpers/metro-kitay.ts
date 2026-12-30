import {metroPoint,type MetroEntrance,type MetroStation} from '../../src/world/metro.ts'
import {kitayCross,kitayFlights,kitayGate} from '../../src/world/metro-kitay-entrances.ts'
import {west} from '../../src/world/metro-kitay.ts'

// Обе площадки доступны из каждого из шести входов. В северном наклоне ось проходит по разделителю двух средних лент.
export function kitayPath(s:MetroStation,e:MetroEntrance,hall=west){
  const g=kitayFlights.find(f=>f.seed===e.seed)!,k=Math.sign(g.z)
  const turn=k<0?-91.5:108,cross=k*kitayCross
  const path=g.across?[[41,g.z],[41,cross]]:[[g.x,cross]]
  const lane=k<0?kitayGate-.945:kitayGate
  path.push([lane,cross],[lane,turn],[hall,turn],[hall,0])
  return [e.inside,...path.map(([x,z])=>metroPoint(s,x,z))]
}
