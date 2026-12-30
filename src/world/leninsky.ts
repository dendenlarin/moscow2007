// Два наземных вестибюля у Вавилова до перестройки северного.
// line и edge — в локальных координатах станции. Архивная точка
// обозначает сразу два блока дверей. На юге она лежит внутри здания.
export const leninskySites=[
  {seed:29938,x:-2051.75,z:4633.55,pin:44129,u:-2045,v:4638.1,line:-112.2,edge:6.42,depth:12.85},
  {seed:48338,x:-2205.15,z:4809.9,pin:6969,u:-2200.2,v:4812.1,line:121,edge:14.36,depth:26.7}
] as const
export const lenDoor=7.55
export function leninskySite(f:{seed:number;x:number;z:number;p:ArrayLike<number>}){
  const site=f.seed===29938?leninskySites[0]:f.seed===48338?leninskySites[1]:undefined
  if(site&&f.p.length===8&&Math.abs(f.x-site.x)<.1&&Math.abs(f.z-site.z)<.1)return site
}
