const icons={
  friends:'<circle cx="9" cy="8" r="3.6"/><path d="M2 20v-1.6a5.4 5.4 0 0 1 5.4-5.3h3.2a5.4 5.4 0 0 1 5.4 5.3V20M16 5a3.5 3.5 0 0 1 0 6.7M18 14a5.2 5.2 0 0 1 4 5v1"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H4a1 1 0 0 0-1 1v11h2"/>',
  link:'<path d="m9 15 6-6m-2 8-2 2a4.9 4.9 0 1 1-7-7l3-3m4-2 2-2a4.9 4.9 0 1 1 7 7l-3 3"/>',
  audio:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  radio:'<rect x="2.5" y="6" width="19" height="14" rx="2"/><path d="m5 6 13-4M6.5 11h5m-5 3.5h5"/><circle cx="16.5" cy="13" r="2"/>',
  cassette:'<rect x="2" y="5" width="20" height="14" rx="2"/><rect x="5" y="8" width="14" height="6" rx="3"/><path d="M8 11h.2m7.6 0h.2M6 19l1-2h10l1 2"/>',
  pause:'<path d="M6 4h4v16H6zm8 0h4v16h-4z" fill="currentColor" stroke="none"/>',
  play:'<path d="m6 3 14 9-14 9z" fill="currentColor" stroke="none"/>',
  sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.6 4.6 6 6m12 12 1.4 1.4m0-14.8L18 6M6 18l-1.4 1.4"/>',
  moon:'<path d="M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z"/>',
  rain:'<path d="M5 15a4 4 0 1 1 1.5-7.7A6.2 6.2 0 0 1 18 9a3 3 0 1 1 .5 6M10 13l-2 5m7-5-3 8m6-4-1 3"/>',
  flag:'<path d="M5 21V4c6-4 8 4 15 0v11c-6 4-9-5-15-1"/>',
  map:'<path d="M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2V5Zm6-2v15m6-12v15"/>',
  bag:'<rect x="2.5" y="7" width="19" height="13" rx="2"/><path d="M8 7V4h8v3M3 12c6 2 12 2 18 0m-9 0v3"/>',
  taxi:'<path d="M2 11l3 2 2-6h10l2 6 3-2M4 13h16v6H4zM7 16h1m8 0h1M6 19v2m12-2v2M10 4h4"/>',
  wheel:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M3 11h7m4 0h7m-9 3v7"/>',
  garage:'<path d="M3 21V8l9-5 9 5v13M7 21V10h10v11M7 14h10M7 18h10"/>',
  tools:'<path d="m14 7 3 3 4-4a6 6 0 0 1-7.6 8.3l-6 6A2.6 2.6 0 0 1 3.7 17l6-6A6 6 0 0 1 18 3z"/>',
  settings:'<path d="M4 6h4m4 0h8M4 12h9m4 0h3m-16 6h2m4 0h10"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  close:'<path d="m5 5 14 14m0-14L5 19"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  left:'<path d="m15 5-7 7 7 7"/>',
  go:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  up:'<path d="M12 21V3m-7 7 7-7 7 7"/>',
  down:'<path d="M12 3v18m-7-7 7 7 7-7"/>',
  turn:'<path d="M6 21v-9a4 4 0 0 1 4-4h10m-5-5 5 5-5 5"/>',
  uturn:'<path d="M5 21V10a7 7 0 0 1 14 0v7m-5-5 5 5 4-5"/>',
  bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7z" fill="currentColor" stroke-linejoin="round"/>',
  pin:'<path d="M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0z"/><circle cx="12" cy="10" r="2.4"/>',
  locate:'<circle cx="12" cy="12" r="7"/><path d="M12 3V1m0 20v2M1 12h2m18 0h2"/><circle cx="12" cy="12" r="1"/>',
  find:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5.5 5.5"/>',
  minus:'<path d="M5 12h14"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  transit:'<rect x="4" y="3" width="16" height="16" rx="4"/><path d="M4 13h16M8 16h.1m7.9 0h.1M7 19v2m10-2v2M10 6h4"/>',
  relief:'<path d="m2 19 6-12 3.2 6.5 4.1-9L22 19H2zM5.2 13h5.5m2-3 2.8 1.8 2.2-1.7"/>',
  full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  exit:'<path d="M15 5V3H4v18h11v-2m-5-7h11m-5-5 5 5-5 5"/>',
  hand:'<circle cx="12" cy="12" r="7"/><path d="M10 16V9h2a2 2 0 1 1 0 4h-2M3 6q-4 6 0 12m18-12q4 6 0 12"/>',
  walk:'<circle cx="14" cy="4" r="2"/><path d="m5 13 3-4 4-1 3 4 4 1m-7-5-1 6-5 7m5-7 4 2 2 6"/>',
  time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  camera:'<rect x="2" y="7" width="20" height="14" rx="2"/><circle cx="12" cy="14" r="4"/><path d="m7 7 2-3h6l2 3"/>',
  badge:'<path d="M12 2c2 2 6 3 9 3 0 9-3 14-9 17C6 19 3 14 3 5c3 0 7-1 9-3z"/><path d="M12 8v5m0 3v.1"/>',
  undo:'<path d="M4 5v6h6M5 10a8 8 0 1 1 2 8"/>',
  check:'<path d="m4 12 5 5 11-11"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>'
}
export type Icon=keyof typeof icons
export const icon=(name:Icon,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'
export const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const show=(id:string,v:boolean)=>{const el=$(id);if(el.hidden===v)el.hidden=!v}
export const label=(id:string,text:string)=>{const el=$(id);if(el.textContent!==text)el.textContent=text}
export const escapeText=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const button=(action:string,image:Icon,title:string,cls='icon-btn')=>'<button type="button" class="'+cls+'" data-do="'+action+'" title="'+title+'" aria-label="'+title+'">'+icon(image)+'</button>'
export const key=(name:string,text:string)=>'<span class="key-label"><kbd>'+name+'</kbd>'+text+'</span>'
