import {
  SPEC as S,
  N,
  TAU,
  GAIN,
  drumY,
  upperCable,
  pose,
  outline,
  type Motion,
  type Point,
} from '../core/machine.ts'

const fmt = (v: number) => String(Math.round(v * 100) / 100)
const d = (p: Point[]) => 'M' + p.map(([x, y]) => fmt(x) + ',' + fmt(y)).join('L')
const at = (x: number, y: number) => `translate(${x} ${y})`
const line = (x: number, y: number, a: number, b: number, code = '') =>
  `<path d="M${x} ${y}L${a} ${b}" ${code}/>`
function ring(x: number, y: number, r: number, fill = 'none', attrs = '') {
  return `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${r}" fill="${fill}" ${attrs}/>`
}

function inscription(x: number, y: number, size: number, text: string, fill: string) {
  return `<text x="${x}" y="${y}" font-family="ui-monospace,monospace" font-size="${size}" font-weight="500" fill="${fill}" text-anchor="middle" stroke="none">${text}</text>`
}

function ticks(r: number, n: number, large: number, small: number) {
  let path = ''
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n,
      inner = r - (i % 5 === 0 ? large : small)
    path +=
      'M' +
      fmt(r * Math.cos(a)) +
      ',' +
      fmt(r * Math.sin(a)) +
      'L' +
      fmt(inner * Math.cos(a)) +
      ',' +
      fmt(inner * Math.sin(a))
  }
  return `<path fill="none" d="${path}"/>`
}

function inkPaths(m: Motion) {
  const paths: { pts: Point[]; start: number; end: number; sizes: number[]; length: number }[] = []
  const [x, y] = m.coords
  for (let i = 0; i < N; i++) {
    if (!m.program.down[i]) continue
    if (!i || !m.program.down[i - 1])
      paths.push({ pts: [[x[i], y[i]]], start: i, end: i, sizes: [0], length: 0 })
    const p = paths[paths.length - 1],
      k = (i + 1) % N
    p.pts.push([x[k], y[k]])
    p.end = i + 1
    p.length += Math.hypot(x[k] - x[i], y[k] - y[i])
    p.sizes.push(p.length)
  }
  return paths.filter((p) => p.length > 0.002)
}

export interface DrawingOptions {
  animate?: boolean
  blue?: boolean
  seconds?: number
  ink?: string
  guide?: boolean
}

/** Same orthographic construction for an interactive technical view and
 * a self-contained, script-free README animation. No external requests. */
export function plan(m: Motion, options: DrawingOptions = {}) {
  const { animate = false, blue = true, guide = true } = options
  const printInk: Record<string, string> = {
    '#204fb0': '#95cafe',
    '#cf401d': '#ff9d78',
    '#197265': '#85e7cc',
    '#844281': '#e7baf1',
  }
  const ink = blue
    ? (printInk[options.ink ?? ''] ?? '#fff4d6')
    : /^#[a-f0-9]{6}$/i.test(options.ink ?? '')
      ? options.ink!
      : '#142431'
  const seconds = Math.max(2, Math.min(90, Number(options.seconds) || 12))
  const paper = blue ? '#113b54' : '#fffbf0',
    ground = blue ? '#0c324c' : '#f2f0e9',
    well = blue ? '#0e334a' : '#181e22'
  const edge = blue ? '#b6ddea' : '#989e99',
    dim = blue ? '#78aec7' : '#626b6d',
    bright = '#e7f0ec'
  const brass = blue ? '#ebb56e' : '#d39239',
    copper = blue ? '#ff9673' : '#d77839'
  const metal = blue ? '#245067' : '#9b9f9f',
    dark = blue ? '#0f354f' : '#272b2d'
  const paths = inkPaths(m)
  const span = Math.max(...m.coords[0], ...m.coords[1]) - Math.min(...m.coords[0], ...m.coords[1])
  const stroke = Math.max(0.48, Math.min(1.19, span * 0.01))
  const holder = blue ? '-15 -15 366 210' : '-9 -9 354 198'
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1098" height="${blue ? 630 : 614}" viewBox="${holder}" role="img" aria-label="InkCrank mechanical plotter">
<title>InkCrank · Two cams, one drawing</title>
<defs>
 <pattern id="fine" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5V0H5" fill="none" stroke="${dim}" opacity=".27" stroke-width=".18"/></pattern>
 <pattern id="paper" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r=".16" fill="${dim}" opacity=".72"/></pattern>
 <linearGradient id="alloy" x1="0%" y1="0%" x2="81%" y2="100%"><stop stop-color="#97662d"/><stop offset=".3" stop-color="#f9cd81"/><stop offset=".7" stop-color="#be7f33"/><stop offset="1" stop-color="#ffe2aa"/></linearGradient>
 <linearGradient id="shaft"><stop stop-color="#525b5f"/><stop offset=".4" stop-color="#f6f5e6"/><stop offset="1" stop-color="#8a9290"/></linearGradient>
</defs>
<rect x="-15" y="-15" width="366" height="210" fill="${ground}"/>
<g fill="none" stroke="${edge}" stroke-width=".37" stroke-linecap="round" stroke-linejoin="round">`,
  ]
  if (blue) {
    out.push(`<rect x="-15" y="-15" width="366" height="210" fill="url(#fine)" stroke="none"/>
      <g stroke="${dim}" stroke-width=".27"><path d="M0 -2V-11M336 -2V-11M0 -8H150M186 -8H336M-2 0H-11M-2 180H-11M-8 0V73M-8 107V180M0 -8l2 -.8v1.6zM336 -8l-2 -.8v1.6z"/>
      ${inscription(168, -6.6, 4.3, '336.0 mm', edge)}
      <g transform="translate(-6.5 90) rotate(-90)">${inscription(0, 0, 4.3, '180.0 mm', edge)}</g>
      ${inscription(56, 190, 3.9, '01   /   CAM PROFILES', edge)}
      ${inscription(166, 190, 3.9, '02   /   5:1 DRIVE', edge)}
      ${inscription(275, 190, 3.9, '03   /   XY CARRIAGE', edge)}</g>`)
  }
  out.push(`<rect width="336" height="180" rx="10" fill="${dark}" stroke-width=".7"/>
    <rect x="2" y="2" width="332" height="176" rx="8" stroke="${dim}"/>
    <rect x="164.5" y="18" width="151" height="144" rx="1.5" fill="${paper}"/>
    <rect x="169" y="22" width="142" height="136" fill="url(#paper)" stroke="none"/>
    <path stroke="${dim}" stroke-width=".29" d="M170 26h6m-3 -3v6M304 26h6m-3 -3v6M170 154h6m-3 -3v6M304 154h6m-3 -3v6"/>
    <path d="M33 47V133M59 47V133" stroke="${edge}" stroke-width=".88"/>`)
  const animation = (type: string, values: string) =>
    `<animateTransform attributeName="transform" type="${type}" dur="${seconds}s" repeatCount="indefinite" values="${values}"/>`
  const transformation = (type: string, fn: (i: number) => string) =>
    animate ? animation(type, Array.from({ length: N / 2 + 1 }, (_, k) => fn((2 * k) % N)).join(';')) : ''
  for (const a of [0, 1] as const) {
    const cx = S.camX,
      cy = S.camY[a],
      gx = S.drumX[a],
      gy = drumY(a)
    const color = a ? copper : brass
    const rotor = animate ? animation('rotate', '0;360') : ''
    out.push(`<g transform="${at(cx, cy)}">
      ${ring(0, 0, 42, well)}${ring(0, 0, 40.9, 'none', `stroke="${dim}"`)}
      <g stroke="${edge}" stroke-width=".26">${ticks(40.4, 120, 2.5, 1)}</g>
      <g id="rotor${a}">${rotor}
       <path d="${d(outline(m.program.rims[a]).map(([x, y]) => [x, -y]))}Z" fill="${blue ? metal : 'url(#alloy)'}" stroke="${color}" stroke-width=".86"/>
       ${ring(0, 0, 12.2, dark, `stroke="${color}"`)}
       <g stroke="${color}" stroke-width=".45">${ticks(11.8, 48, 2, 1.05)}</g>
       ${ring(9.4, 0, 1.03, bright)}
       ${a ? '' : `<path d="M-9 0H-18" stroke="${edge}" stroke-width="3.5"/>${ring(-18, 0, 4.2, '#ed5726')}${ring(-18, 0, 1.55, bright)}`}
      </g>
      ${ring(0, 0, 7.6, dark)}
      ${inscription(0, 2.85, 8.4, a ? 'Y' : 'X', bright)}
    </g>
    <g transform="${at(gx, gy)}">
      ${ring(0, 0, 29.1, well, 'stroke-width=".25"')}
      <g id="drum${a}">
      ${transformation('rotate', (i) => fmt((((m.coords[a][i] * (a ? -1 : 1)) / S.drum) * 360) / TAU))}
      ${ring(0, 0, 27, 'none', `stroke="${brass}" stroke-width="1.5"`)}
      ${ring(0, 0, 24.6, 'none', `stroke="${brass}"`)}
      <g stroke="${brass}" stroke-width=".27">${ticks(26.8, 90, 1.9, 0.8)}</g>`)
    for (let j = 0; j < 6; j++)
      out.push(
        `<g transform="rotate(${j * 60 + 30})"><path d="M-2 6H2L1.27 24.8H-1.27Z" fill="${blue ? dark : 'url(#alloy)'}" stroke="${brass}"/>${ring(0, 16, 0.7, well)}</g>`,
      )
    out.push(
      ring(0, 0, 7.3, dark),
      ticks(6.8, 18, 1.35, 1.35),
      ring(0, 0, 4.6, metal),
      ring(0, 0, 2, '#db592f'),
      line(-1, 0, 1, 0),
      '</g></g>',
    )
    const start = cx + S.pitch
    out.push(`<g id="rack${a}">${transformation('translate', (i) => fmt(m.pitch[a][i] - S.pitch))}
      <path d="M${start} ${cy}l3 -1H${gx - 18}v2H${gx + 18}v2H${gx - 20}v-1H${start + 3}Z" fill="${blue ? metal : 'url(#shaft)'}"/>
      ${ring(start, cy, m.program.mode === 'roller' ? 2 : 0.78, color)}
      <path d="M${gx - 17.8} ${cy + 0.86}h35.6" stroke="${edge}" stroke-width="1.6" stroke-dasharray=".84 1.04"/></g>
      <rect x="92.6" y="${cy - 4.3}" width="6.4" height="10" rx="1" fill="${dark}"/>
      ${line(95.8, cy - 2, 95.8, cy + 3, `stroke="${brass}"`)}`)
  }
  out.push(`<g transform="translate(113 84.4)"><rect x="-26" y="-8.6" width="52" height="17.2" rx="1.4" stroke="${brass}"/>
    ${inscription(0, 0.25, 5.5, 'INKCRANK', bright)}${inscription(0, 5.25, 2.75, 'M E C H A N I S M   0 1', edge)}</g>
    <path stroke="${brass}" d="M${S.drumX[0]} ${upperCable}H324M148 127.6V164a5 5 0 0 0 10 0V19.3"/>
    <path stroke-width="1" d="M168 168H313M324 25V155"/>
    ${ring(153, 164, 5, metal)}${ring(153, 164, 2, well)}${ring(324, upperCable, 4.5, metal)}${ring(155.5, 19.3, 2.5, metal)}
    <g transform="translate(240 90)" stroke="${ink}">`)
  for (const [k, p] of paths.entries()) {
    const length = p.length
    out.push(
      `<defs><path id="trace${k}" d="${d(p.pts)}" pathLength="${fmt(length)}"/></defs><use id="drawing${k}" href="#trace${k}" stroke-width="${fmt(stroke)}" stroke-dasharray="${fmt(length)}">`,
    )
    if (animate) {
      const times: string[] = [],
        values: string[] = []
      if (p.start > 0) {
        times.push('0')
        values.push(fmt(length))
      }
      for (let j = 0; j < p.sizes.length; j += 2) {
        times.push(((p.start + j) / N).toFixed(6))
        values.push(fmt(length - p.sizes[j]))
      }
      if ((p.end - p.start) % 2) {
        times.push((p.end / N).toFixed(6))
        values.push('0')
      }
      if (p.end < N) {
        times.push('1')
        values.push('0')
      }
      out.push(
        `<animate attributeName="stroke-dashoffset" repeatCount="indefinite" dur="${seconds}s" keyTimes="${times.join(';')}" values="${values.join(';')}"/>`,
      )
    }
    out.push('</use>')
    if (guide) out.push(`<use href="#trace${k}" stroke-width="${fmt(stroke * 0.71)}" opacity=".29"/>`)
  }
  out.push(`</g>
    <g id="slide0">${transformation('translate', (i) => fmt(m.coords[0][i]))}
    <path d="M239 14.6V168M241 14.6V168" opacity=".68" stroke="${dim}" stroke-width=".32"/>
    ${[upperCable, 168].map((y) => `<rect x="235" y="${y - 3}" width="10" height="6" rx=".8" fill="${metal}"/>${line(240, y - 2, 240, y + 2, `stroke="${brass}" stroke-width="1.5"`)}`).join('')}</g>
    <g id="slide1">${transformation('translate', (i) => '0 ' + fmt(m.coords[1][i]))}
    <path d="M158 89H324M158 91H324" opacity=".68" stroke="${dim}" stroke-width=".32"/>
    ${[158, 324].map((x) => `<rect x="${x - 3}" y="85" width="6" height="10" rx=".8" fill="${metal}"/>${line(x - 2, 90, x + 2, 90, `stroke="${brass}" stroke-width="1.5"`)}`).join('')}</g>
    <g id="nib">${transformation('translate', (i) => fmt(m.coords[0][i]) + ' ' + fmt(m.coords[1][i]))}
    ${ring(240, 90, 5.2, dark)}${ring(240, 90, 3.7, '#ed582c')}${ring(240, 90, 1.45, well)}</g>
    </g></svg>`)
  return { svg: out.join(''), paths }
}

export function mountPlan(container: HTMLElement, m: Motion, opts: DrawingOptions) {
  const { svg, paths } = plan(m, { ...opts, animate: false })
  container.innerHTML = svg
  const part = (id: string) => container.querySelector<SVGElement>('#' + id)!
  const items = [0, 1].map((i) => ({
    rotor: part('rotor' + i),
    drum: part('drum' + i),
    rack: part('rack' + i),
    slide: part('slide' + i),
  }))
  const drawings = paths.map((p, i) => ({ ...p, node: part('drawing' + i) }))
  const tip = part('nib')
  return (phase: number) => {
    const p = pose(m, phase)
    const step = Math.round(phase * N)
    for (const [i, ax] of items.entries()) {
      ax.rotor.setAttribute('transform', `rotate(${phase * 360})`)
      ax.drum.setAttribute('transform', `rotate(${(p.rotation[i] * 360) / TAU})`)
      ax.rack.setAttribute('transform', at((i ? p.y : -p.x) / GAIN, 0))
      ax.slide.setAttribute('transform', i ? at(0, p.y) : at(p.x, 0))
    }
    tip.setAttribute('transform', at(p.x, p.y))
    for (const path of drawings) {
      const offset =
        step <= path.start ? path.length : step >= path.end ? 0 : path.length - path.sizes[step - path.start]
      path.node.setAttribute('stroke-dashoffset', fmt(offset))
    }
  }
}
