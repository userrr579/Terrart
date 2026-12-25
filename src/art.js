// 小图标统一使用 24 单位网格，大幅插画按显示尺寸单独设置视口，保持近似的描边粗细。
const icons = {
  arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M8.8 9a3.2 3.2 0 1 1 5.2 2.4q-2 1-2 2.5"/><circle fill="currentColor" stroke="none" cx="12" cy="17" r="1.24"/>',
  book: '<path fill="#fffef5" d="M2 5q5-2.8 10 .6Q17 2.2 22 5v15q-5-3-10 0-5-3-10 0z"/><path d="M12 6v14M5 9q2-.8 4 .3M5 13q2-.8 4 .3M15 9q2-.9 4-.5"/><path d="M15 3v10l2-2 2 1V3" fill="#ff7352" stroke-width="1.3"/>',
  dice: '<g transform="rotate(-12 12 12)"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M12 12h.1M16 16h.1M8 16h.1M16 8h.1" stroke-width="3"/></g>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  search: '<circle cx="10" cy="10" r="6.7"/><path d="m15 15 6 6" stroke-width="3"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  reset: '<path d="M4 11a8.3 8.3 0 1 1 1.8 6M4 5v6h6"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.6"/>',
  play: '<path d="M6.5 4v16l13-8Z" fill="currentColor"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  pin: '<path d="M12 22Q4.5 14 4.5 9a7.5 7.5 0 0 1 15 0Q19.5 14 12 22Z" fill="#ff7757"/><circle cx="12" cy="9" r="2.8" fill="white" stroke-width="1.5"/>',
  frame: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m4 17 5-5 4 4 3-3 5 5"/><circle cx="15" cy="8.5" r="1.35"/>',
  palette: '<path d="M19.8 14.6c-2.7 1.5-4.5-2-6.1 0-1.3 1.6 2.7 5.9-2.1 6C5 20.6 2 16 2 11 2 5.8 6.2 2.5 12 2.5s10 4 10 8c0 2-1 3.4-2.2 4Z"/><path stroke-width="2.8" d="M6.7 12h.1m2-4.4h.1m4.2-.8h.1m4 2.8h.1"/>',
  sparkle:'<path d="M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9Z" fill="#ffc640"/><path d="M18 2v5m-2.5-2.5h5"/>',
  water:'<path fill="#4dbeff" d="M2 17c6-1 3-12 13-12 6 0 7 6 5 7-2-4-6-3-5 1 1 4 5 3 7 3-4 6-14 6-20 1Z"/><path d="M4 17q5 1 6-5" stroke="white" stroke-width="1.4"/>',
  sand:'<circle fill="#ffc641" cx="15" cy="7" r="4"/><path d="M2 19q11-13 20 0Z" fill="#ffba6a"/><path d="m12 14 2 5"/>',
  mountain:'<path d="M1 20 10 4l4 7 3-3 6 12Z" fill="#eba95a"/><path fill="white" d="M6.5 10 10 4l4 7-4-2Z"/>',
  volcano:'<path d="m2 19 6-11h8l6 11Z" fill="#f88766"/><path d="M8 8l2 5 2-2 2 4 2-7M9 4l-1-2m6 2 2-2"/>',
  field:'<path fill="#81cb74" d="M12 14Q12 4 22 4q0 11-10 10Zm0 3Q2 17 2 8q10 0 10 9Z"/><path d="M12 14v7"/>',
  sun:'<circle cx="12" cy="12" r="5" fill="#ffc334"/><path d="M12 1v2m8 1-1.5 1.5M23 12h-2m-1 8-1.5-1.5M12 23v-2m-8-1 1.5-1.5M1 12h2M4 4l1.5 1.5"/>',
  leaf:'<path fill="#ff8d49" d="M6 17C3 6 17 9 19 2c5 12-2 21-13 15Z"/><path d="m2 21 12-10"/>',
  ice:'<path d="M12 1v22m9-16L3 17M3 7l18 10M9 3l3 3 3-3M9 21l3-3 3 3M3 11l4-2-1-4m15 6-4-2 1-4M3 13l4 2-1 4m15-6-4 2 1 4" stroke="#3287bd"/>',
}
export const icon = key => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+ icons[key] + '</svg>'

export const star = '<svg viewBox="0 0 35 40" aria-hidden="true"><path d="M17 2Q20 18 33 19Q20 22 18 38Q15 22 2 21Q16 18 17 2Z" stroke="#203040" stroke-width="2.6" fill="currentColor" stroke-linejoin="round"/></svg>'

export const mapPin = `<svg viewBox="0 0 42 56" aria-hidden="true" stroke="#202d3b" stroke-width="2.6" stroke-linejoin="round">
 <ellipse cx="21" cy="48" rx="12" ry="4" fill="#fff6ce" stroke-width="1.8"/>
 <path d="M21 48C19 43 5 31 5 19a16 16 0 1 1 32 0c0 11-13 23-16 29Z" fill="currentColor"/>
 <path d="M21 45c2-5 17-25 10-36 10 11-1 25-10 36" fill="#182638" opacity=".28" stroke="none"/>
 <circle cx="21" cy="19" r="6.6" fill="#fffbea" stroke-width="2.1"/>
 <path d="M11 15q1-4 5-6" fill="none" stroke="white" stroke-width="2.7" stroke-linecap="round"/>
</svg>`

export const plane = `<svg aria-hidden="true" viewBox="0 0 185 160" fill="none" stroke="#203040" stroke-linecap="round" stroke-linejoin="round">
<path d="M1 154q56 6 57-27c1-32-49-23-32 5 9 16 55 16 91-67" stroke-width="2.4" stroke-dasharray="5 8"/>
<g transform="rotate(8 121 51)" stroke-width="3.1"><path d="m71 34 93-22-32 68-22-24-17 7-1-18Z" fill="#fffdf6"/><path d="m92 45 72-33-55 43-16 8Z" fill="#93ceed"/><path d="M109 55 99 66l-6-3 10-15L164 12Z" fill="#4894d4"/><path d="M103 48l29 32 32-68Z" fill="#fffcf4"/><path d="m106 48 56-34-50 38" fill="#d9e8eb" stroke="none"/></g>
<path d="M59 58 45 62m18 4-6 4" stroke-width="2.5"/>
</svg>`

export const satellite = id => `<svg role="presentation" viewBox="0 0 222 144" stroke="#202d3b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none">
<path d="M2 133C51 128 70 85 65 63 55 13 9 40 34 59S144 76 219 7" stroke-width="1.8" stroke-dasharray="4 7"/>
<g class="sat-body" transform="rotate(-18 113 72)">
 <g fill="#fcb643"><path d="M57 65h107v9H57z"/><path d="M109 46V24h5v24"/><circle cx="111.5" cy="22" r="5" fill="#f57647"/></g>
 <g id="solar-${id}"><path d="m26 53 4-4h47v39H30l-4-5Z" fill="#2058a0"/><path d="M26 49h51v34H26z" fill="#468be1"/><path d="m30 81 26-30h12L41 81Zm20 0 24-29v8L58 81Z" fill="#7bc1f8" stroke="none"/><path d="M43 50v32m17-32v32M27 66h50" stroke-width="2"/></g>
 <use href="#solar-${id}" x="118"/>
 <path d="M89 48 99 38h39v54l-9 9H89Z" fill="#f1a12c"/>
 <path d="M89 48 99 38h39l-9 10Z" fill="#fff6da"/>
 <path d="M89 48h40v53H89z" fill="#ffda55"/>
 <path d="M90 80h38v20H90z" fill="#fa9e33" stroke="none"/>
 <path d="M96 55h24m-24 6h24m-24 6h14" stroke-width="2"/>
 <path d="M89 89h34l-4 14H95Z" fill="#ebf4f4"/>
 <ellipse cx="106" cy="103" rx="12" ry="5" fill="#315689"/>
 <g transform="translate(114 86) rotate(27)"><path d="M-23 3Q0-32 23 3Q0 24-23 3Z" fill="#9ebed8"/><ellipse rx="23" ry="8" cy="3" fill="#fff"/><path d="M0 3v12"/><circle cy="16" r="4" fill="#ff754f"/></g>
</g>
<path d="M88 117q8 6 18 4m-25 4q10 10 29 7" stroke-width="2.6"/>
<path d="M62 4q1 11 11 12-10 1-11 12-1-11-11-12Q61 15 62 4ZM198 83q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11Z" fill="#ffc644" stroke-width="2.2"/>
</svg>`

export const postmark = `<svg aria-hidden="true" viewBox="0 0 155 95" stroke="currentColor" fill="none" stroke-width="2.2">
<path d="M2 34c24-12 39 17 65 2M4 44c24-12 39 17 65 2M6 54c24-12 39 17 65 2"/>
<g transform="rotate(-12 106 47)"><circle cx="106" cy="47" r="42" stroke-width="3"/><circle cx="106" cy="47" r="36.5" stroke-width="1.5" stroke-dasharray="2 2"/>
<path d="M78 54q27-10 55 0m-52 6q7-3 15 0t15 0 16 0m-39 6q7-2 13 0t12 0 11 0"/>
<circle cx="120" cy="38" r="9" fill="currentColor"/><path d="M102 49Q95 35 98 29m-1 4q8-7 12-1-8 0-12 1m0-1q6-9 11-7m-11 7Q94 21 90 23m7 9Q84 24 83 31m14 1q-13-2-12 7" stroke-width="3" stroke-linecap="round"/>
<path d="m98 74 2-1m4 2h5m4-2 2 1M106 17v3m-1-2h2"/>
</g></svg>`

const cloudShapes = [
  // 积云
  `<path d="M12 61Q3 61 6 52q3-7 14-6 0-18 21-16 13-37 43-19 9 5 12 19 18-11 28 10 18-3 20 9 21-1 20 8-1 6-15 6L50 65Z"/>
  <path fill="#b2dbec" stroke="none" d="M9 57q17 0 19-11 6 5 16-1 18 16 38-7 14 14 30-2 8 3 10 13 16-6 17 6l22 2q-7 4-34 4l-83 2Z"/>
  <path d="M27 45q0-10 12-10m10-7q6-15 18-14M84 39q8-12 17-11m-58 23h20m64 1q9-4 13 2M98 71h30m7 0h7" fill="none" stroke-width="2"/>`,
  // 低层云团
  `<path d="M12 53q-12-2-5-10 6-6 20-4 5-12 21-9Q60 5 87 21q7 4 9 15 19-12 30 4 20-5 24 4 29 0 16 9-10 4-154 0Z"/>
  <path fill="#bddfee" stroke="none" d="M8 50q32-2 34-10 7 7 17 2 11 8 29-4 12 7 25 1l10 7q14-8 24 3l20 1q-6 6-159 0Z"/>
  <path d="M19 61h32m8 0h5m-9-28q5-9 14-10M95 38l6-4m-7 12h15" stroke-width="2" fill="none"/>`,
  // 丝状薄云
  `<path d="M10 46q26-9 58-8 10-10 24-8 17-11 32-5 13 6 28 2-12 9-22 9-14 10-120 10Z"/>
  <path d="M105 50l43-4M30 32l27-4m4 0h10" stroke-width="3"/>`,
]
export function cloud(type) {
  return '<svg viewBox="0 0 176 78" stroke="#203449" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.1" fill="#fffef5" aria-hidden="true">'+cloudShapes[type]+'</svg>'
}
