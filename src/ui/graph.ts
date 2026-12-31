import { N, clamp, type Motion } from '../core/machine.ts'
import { $, pathData } from './common.ts'

export function graph(container: HTMLElement, motion: Motion) {
  container.innerHTML = `<svg viewBox="0 0 640 160" preserveAspectRatio="none">
    ${motion.coords
      .map((c, k) => {
        const path = pathData(
          Array.from({ length: 641 }, (_, i) => [i, 80 - c[Math.round((i * N) / 640) % N] * 1.2]),
        )
        return `<path stroke="var(--${k ? 'y' : 'x'})" fill="none" stroke-width="1.5" stroke-linejoin="round" d="${path}"/>`
      })
      .join('')}
    </svg><div class="index"><i></i><i></i></div>`
  const v = $('.index', container)
  const a = $('i', v),
    b = $('i+i', v)
  const dx = $('#dx'),
    dy = $('#dy')
  function format(value: number) {
    return (value > 0 ? '+' : '') + value.toFixed(1)
  }
  return (phase: number, x: number, y: number) => {
    v.style.left = phase * 100 + '%'
    a.style.top = clamp(50 - x * 0.75, 0, 100) + '%'
    b.style.top = clamp(50 - y * 0.75, 0, 100) + '%'
    dx.textContent = format(x)
    dy.textContent = format(y)
  }
}
