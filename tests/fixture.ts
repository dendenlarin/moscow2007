import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Relief,setRelief} from '../src/world/relief'
import {Roads} from '../src/world/roads'
import {CityData} from '../src/world/tiles'
import {findPlaces} from '../src/world/places'
import {Player} from '../src/game/player'

export const bytes=(key:string)=>gunzipSync(readFileSync('public/'+key))
export const json=(key:string)=>JSON.parse(bytes(key).toString())
export const catalog=JSON.parse(readFileSync('public/map/catalog.json','utf8'))
export const roads=new Roads(bytes('map/roads.bin'),json('map/access.bin'))
export const model=new Relief(bytes('map/relief.bin'),json('map/banks.bin'))
setRelief(model)
roads.applyRelief(model)
export const places=findPlaces(roads)
export const city=()=>new CityData(catalog,async path=>json(path))
export function fixture() {
  const world=city()
  return {world,hero:new Player(roads,world,places.tverskaya.target)}
}
