import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'
import {rail} from '../../world/landmarks.ts'
import {sites,type Station} from './rail-detail.ts'
import {leningrad,komsomolskaya} from './nikolaev.ts'
import {belorussky} from './belorussky.ts'
import {kievsky} from './kievsky.ts'
import {kazansky} from './kazansky.ts'
import {savelovsky,rizhsky} from './northern.ts'
import {paveletsky} from './paveletsky.ts'
import {kursky} from './kursk.ts'
import {yaroslav} from './yaroslav.ts'

function station(id:Station,build:Sight['build'],range=1060):Sight&Vec{
  const [x,z,rotation]=sites[id]
  const samples=id==='kievRail'?[-46.21,22.09].map(d=>({
    x:x-112.3*Math.cos(rotation)+d*Math.sin(rotation),
    z:z+112.3*Math.sin(rotation)+d*Math.cos(rotation)
  })):undefined
  return {x,z,rotation,id,range,name:rail[id].name,build,radius:0,samples}
}

export const stations=[
  station('pavelRail',paveletsky),station('kurskRail',kursky),
  station('savelRail',savelovsky),station('rigaRail',rizhsky),
  station('belRail',belorussky),station('kievRail',kievsky,1380),station('leningradRail',leningrad),station('komMetro',komsomolskaya),
  station('yaroslavRail',yaroslav),station('kazanRail',kazansky,1450)
]
