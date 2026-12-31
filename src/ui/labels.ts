import { SPEC, drumY, clamp } from '../core/machine.ts'
import type { Studio } from '../render/studio.ts'
import { $, tr } from './common.ts'

/** Project the moving, exploded components to screen-space leader lines. */
export function labels() {
  const layer = $('#part-labels')
  const text = [
    tr('X cam', '水平凸轮'),
    tr('Y cam', '垂直凸轮'),
    tr('Pinion', '小齿轮'),
    tr('Pen', '绘图笔'),
    tr('Paper', '纸台'),
  ]
  layer.innerHTML =
    `<svg aria-hidden="true">${text.map(() => '<g><path/><circle r="3.6"/></g>').join('')}</svg>` +
    text.map((t, i) => `<span class="part-label"><strong>0${i + 1}</strong>${t}</span>`).join('')
  const lines = layer.querySelectorAll('g')
  const nodes = layer.querySelectorAll<HTMLElement>('span')
  const points = text.map((_, i) => ({
    tag: nodes[i],
    dot: lines[i].querySelector('circle')!,
    line: lines[i].querySelector('path')!,
  }))
  return (studio: Studio, d: number, x: number, y: number, active: boolean) => {
    const { turn, tilt, zoom } = studio.lens
    if (!active || d < 0.48 || zoom > 1.13 || Math.abs(turn + 21) > 19 || tilt < 31 || tilt > 71) {
      layer.hidden = true
      return
    }
    layer.hidden = false
    const w = layer.offsetWidth,
      h = layer.offsetHeight
    if (w < 650 || h < 430) {
      layer.hidden = true
      return
    }
    layer.style.opacity = String(clamp((d - 0.48) * 3, 0, 1))
    const a = [
      studio.project([SPEC.camX - 9 * d, 47 - 8 * d, 23 + 36 * d]),
      studio.project([SPEC.camX - 9 * d, 133 + 8 * d, 23 + 36 * d]),
      studio.project([SPEC.drumX[0] + 11 * d, drumY(0) - 6 * d, 29 + 53 * d]),
      studio.project([SPEC.cx + x + 18 * d, SPEC.cy + y, 40 + 90 * d]),
      studio.project([SPEC.cx + 42 + 12 * d, 148, 16 + 21 * d]),
    ]
    const pad = Math.min(90, w * 0.093)
    const positions = [
      [pad, h * 0.29],
      [pad, h * 0.7],
      [0.38 * w, Math.max(87, h * 0.145)],
      [w - pad, h * 0.25],
      [w - pad, h * 0.75],
    ]
    for (let i = 0; i < points.length; i++) {
      const { tag, dot, line } = points[i]
      const [sx, sy] = positions[i],
        [px, py] = a[i]
      const mid = i === 2 ? [sx, (sy + py) / 2] : [(sx + px) / 2, sy]
      tag.style.left = sx + 'px'
      tag.style.top = sy + 'px'
      dot.setAttribute('cx', String(px))
      dot.setAttribute('cy', String(py))
      line.setAttribute('d', `M${sx} ${sy} L${mid[0]} ${mid[1]} L${px} ${py}`)
    }
  }
}
