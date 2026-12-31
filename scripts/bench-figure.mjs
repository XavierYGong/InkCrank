import { jig } from '../src/geometry/jig.ts'
import { camSolid } from '../src/geometry/cams.ts'
import { SPEC } from '../src/core/machine.ts'

// Geometry, spacings and bore locations match the exported parts.
export function benchFigure(motion) {
  const parts = jig()
  const line = (p) => 'M' + p.map(([x, y]) => x.toFixed(4) + ',' + (-y).toFixed(4)).join('L') + 'Z'
  function part(key, x, y, fill) {
    return `<path d="${parts[key].loops.map(line).join('')}" fill-rule="evenodd" transform="translate(${x} ${y})" fill="${fill}" stroke-width=".31" stroke="#3a484c"/>`
  }
  const r = motion.pitch[0][0]
  const zero = 46 + r + 50
  const cam = camSolid(motion, 0).loops
  const marks = Array.from({ length: 72 }, (_, i) => {
    const a = (360 * i) / 72
    return `<path transform="rotate(${a})" d="M43.5 0h${i % 6 ? 1 : 3}" stroke-width="${i % 6 ? 0.18 : 0.31}" stroke="#51565b"/>`
  }).join('')
  const labels = [
    ['01', 'Pivot and knob', 'Ø6 mm spindle · Ø2 mm index pin'],
    ['02', 'Cam plate', '4 mm thick · datum points right'],
    ['03', 'Follower', 'Ø4 mm roller beneath the slider'],
    ['04', 'Gauge index', '50 mm from the roller centre'],
    ['05', 'Linear guide', 'Two rails and two bridges'],
  ]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="548" viewBox="0 0 1100 548">
    <rect width="1100" height="548" rx="17" fill="#f7f6f0"/>
    <g font-family="Arial, sans-serif" fill="#1d282c">
    <text x="41" y="49" font-size="25" font-weight="bold">InkCrank  /  Hand gauge</text>
    <text x="1055" y="46" font-family="monospace" text-anchor="end" font-size="15">IC1   ·   TOP VIEW   /   mm</text>
    <path d="M41 69H1059" stroke="#cdcec4"/>
    <g transform="translate(44 102) scale(3.9)" stroke-linejoin="round">
     ${part('base', 81, 50, '#e4e4dc')}
     <g transform="translate(46 50)">
      ${marks}
      <path d="${cam.map(line).join('')}" fill="#e4b265" stroke="#925b25" fill-rule="evenodd" stroke-width=".38"/>
      ${part('knob', 0, 0, '#353d40')}
      <circle r="2.9" fill="#d1d2ce" stroke="#505c61" stroke-width=".35"/>
      <path d="M4 0H16" stroke="#f5551f" stroke-width=".52"/>
      <circle cx="10" r="1" fill="#ef6b3b"/>
     </g>
     ${part('pedestal', 123, 50, '#babdbb')}
     ${part('rail-print-2', 123, 41, '#9ba8a8')}
     ${part('rail-print-2', 123, 59, '#9ba8a8')}
     ${part('slider', 46 + r, 50, '#fafaf5')}
     ${part('bridge-print-2', 103, 50, '#475459')}
     ${part('bridge-print-2', 143, 50, '#475459')}
     <g fill="#cdd2ce" stroke="#485356" stroke-width=".3">
     ${[103, 143].flatMap((x) => [41, 59].map((y) => `<circle cx="${x}" cy="${y}" r="1.55"/>`)).join('')}
     </g>
     <circle cx="${46 + r}" cy="50" r="2" fill="#ed571e" fill-opacity=".65" stroke="#7d4117" stroke-dasharray=".6 .5" stroke-width=".25"/>
     <circle cx="${zero}" cy="50" r=".8" fill="#df481a"/>
     <path d="M111.5 45.6h24" stroke="#454a46" stroke-width=".22"/>
     ${Array.from({ length: 25 }, (_, i) => `<path d="M${i + 111.5} 45.5v${(i - 12) % 5 ? -1 : -2}" stroke="#313d3e" stroke-width=".2"/>`).join('')}
     <path d="M${46 + r} 55V76M${zero} 54V76M${46 + r} 73h50" fill="none" stroke="#884122" stroke-width=".25"/>
     <text x="${zero - 25}" y="71.7" text-anchor="middle" font-family="monospace" font-size="3.5">50.0</text>
     ${[
       [46, 40, 46, 19],
       [31, 52, 13, 71],
       [46 + r, 47.5, 82, 21],
       [zero, 48, 123.5, 23],
       [143, 62, 143, 80],
     ]
       .map(
         ([x, y, u, v], i) =>
           `<path d="M${x} ${y}L${u} ${v}" stroke="#b24418" stroke-width=".38"/><circle cx="${u}" cy="${v}" r="4.6" fill="#b24418"/><text x="${u}" y="${v + 1.2}" text-anchor="middle" font-size="3.6" font-family="monospace" fill="white">0${i + 1}</text>`,
       )
       .join('')}
    </g>
    ${labels.map(([num, name, desc], i) => `<g transform="translate(745 ${143 + i * 74})"><text fill="#b24418" font-family="monospace" font-size="15">${num}</text><text x="35" font-weight="600" font-size="19">${name}</text><text x="35" y="24" font-size="15" fill="#505a5b">${desc}</text></g>`).join('')}
    <text x="43" y="525" font-family="monospace" font-size="13" fill="#525e5e">X PLATE   ·   NOMINAL FOLLOWER CENTRE ${SPEC.pitch.toFixed(1)} mm   ·   USE THE KIT'S GAUGE.SVG FOR PRINT SCALE</text>
    </g>
  </svg>`
}
