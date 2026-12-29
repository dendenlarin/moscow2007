import type {Vec} from '../../math.ts'
import type {Sight} from '../sights.ts'
import {pekinHotel} from './mayakovka-pekin.ts'
import {tchaikovskyHall} from './mayakovka-hall.ts'
import {mayakovsky} from './mayakovka-poet.ts'

// Центры минимальных прямоугольников, а не центроиды. У зала ось +Z
// смотрит на площадь, у гостиницы на Большую Садовую.
export const mayakovka: (Sight & Vec)[] = [
  {id:'pekinHotel',name:'Гостиница «Пекин»',x:-1688.85,z:-2075.96,rotation:.911965,
    radius:0,range:1480,build:pekinHotel},
  {id:'tchaikovskyHall',name:'Концертный зал имени П. И. Чайковского',
    x:-1488.65,z:-2107.17,rotation:-2.324559,radius:0,range:980,build:tchaikovskyHall},
  // Узел памятника в декабрьской вырезке 2009 г. Лицевая грань к Оружейному.
  {id:'mayakovsky',name:'Памятник В. В. Маяковскому',x:-1526.94,z:-2182.54,
    rotation:2.345,radius:0,range:610,build:mayakovsky}
]
