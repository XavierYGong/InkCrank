import * as T from 'three'
import { decal, metal, paint, stampedTexture } from './parts.ts'
import { TAU } from '../core/machine.ts'

function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Procedural light tent in linear radiance. Tall diffusers and dark flags
 * provide moving reflections on the chamfers, with no environment download. */
export function makeStudio(renderer: T.WebGLRenderer) {
  const width = 512,
    height = 256
  const pixels = new Uint16Array(width * height * 4)
  function card(nx: number, ny: number, nz: number, w: number, h: number, f: number) {
    const direction = new T.Vector3(nx, ny, nz).normalize()
    const u = direction
      .clone()
      .cross(new T.Vector3(0, 0, 1))
      .normalize()
    const v = direction.clone().cross(u)
    return (ray: T.Vector3) => {
      const d = direction.dot(ray)
      if (d <= 0) return 0
      return f / (1 + (u.dot(ray) / (w * d)) ** 16 + (v.dot(ray) / (h * d)) ** 16)
    }
  }
  const panels = [
    card(-1, 0.44, 1, 1.45, 0.35, 4.1),
    card(0.42, 1, 0.55, 0.82, 0.62, 3.5),
    card(0.35, 0.76, 1.3, 1.55, 0.16, 3),
    card(1, 0.06, 0.21, 1.3, 0.22, 4.5),
    card(-0.3, -1, 0.2, 0.62, 0.56, 1.9),
    card(-0.02, -0.04, 1, 1.3, 0.15, 1.2),
    card(-1, -0.37, 0.08, 0.3, 0.5, 3.9),
    card(0.9, -0.54, 0.9, 0.15, 0.75, 2.7),
  ]
  const ray = new T.Vector3()
  for (let j = 0; j < height; j++) {
    const b = ((j + 0.5) / height - 0.5) * Math.PI
    for (let i = 0; i < width; i++) {
      const a = ((i + 0.5) / width - 0.5) * TAU
      ray.set(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a))
      const l = (ray.z < -0.12 ? 0.115 : 0.27) + panels.reduce((sum, p) => sum + p(ray), 0)
      const k = (j * width + i) * 4
      pixels[k] = T.DataUtils.toHalfFloat(l * (1 - 0.045 * ray.x))
      pixels[k + 1] = T.DataUtils.toHalfFloat(l)
      pixels[k + 2] = T.DataUtils.toHalfFloat(l * (1 + 0.07 * ray.x))
      pixels[k + 3] = T.DataUtils.toHalfFloat(1)
    }
  }
  const env = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  const gen = new T.PMREMGenerator(renderer)
  const map = gen.fromEquirectangular(env)
  env.dispose()
  gen.dispose()
  return map
}

function machined(radial: boolean) {
  const rand = rng(2162)
  const tex = stampedTexture(1024, 1024, (ctx) => {
    const a = ctx.createImageData(1024, 1024)
    const rings = Float32Array.from({ length: 1500 }, () => rand())
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        const u = x - 512,
          v = y - 512
        const r = Math.sqrt(u * u + v * v)
        const s = radial ? Math.atan2(u, v) : 0
        const n = radial ? rings[Math.floor(r * 2)] : rings[y]
        const l =
          191 +
          20 * (n - 0.5) +
          12 * (rand() - 0.5) +
          (radial
            ? 37 * Math.sin(2 * s + 0.6) +
              42 * Math.sin(4 * s + 1) +
              16 * Math.cos(8 * s) +
              7 * Math.sin(r * 0.6)
            : 0)
        const j = 4 * (x + 1024 * y)
        a.data[j] = a.data[j + 1] = a.data[j + 2] = l
        a.data[j + 3] = 255
      }
    }
    ctx.putImageData(a, 0, 0)
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  if (!radial) tex.repeat.set(1 / 185, 1 / 105)
  return tex
}

function dialMap() {
  return stampedTexture(1024, 1024, (c) => {
    c.translate(512, 512)
    for (let i = 0; i < 180; i++) {
      c.save()
      c.rotate((i / 180) * TAU)
      c.fillStyle = i === 0 ? '#ff6936' : i % 15 ? '#beb8a7' : '#f7ebce'
      c.fillRect(500, i % 15 ? -1.05 : -2.1, i % 5 ? -7 : i % 15 ? -14 : -24, i % 15 ? 2.1 : 4.2)
      if (!(i % 15)) {
        c.rotate(Math.PI / 2)
        c.font = '500 26px monospace'
        c.textAlign = 'center'
        c.fillText(String(2 * i).padStart(3, '0'), 0, -444)
      }
      c.restore()
    }
  })
}

function labelMap() {
  return stampedTexture(1024, 384, (c) => {
    c.fillStyle = '#fff5d9'
    c.textAlign = 'center'
    c.font = 'bold 110px Arial, sans-serif'
    c.fillText('INKCRANK', 512, 174)
    c.font = '46px monospace'
    c.fillStyle = '#d2cbb7'
    c.fillText('M E C H A N I S M    0 1', 512, 275)
    c.fillStyle = '#ed5a33'
    c.fillRect(478, 39, 68, 14)
  })
}

export function finishSet() {
  const brass = metal('#dca358', 0.31, 0.9)
  const steel = metal('#bec5cb', 0.254, 0.9)
  const lathe = machined(true)
  const brush = machined(false)
  const shells = [metal('#ffd687', 0.275, 0.88), metal('#ffad68', 0.27, 0.91)]
  for (const s of shells) s.map = lathe
  const anodized = metal('#c4c1b6', 0.38, 0.64)
  anodized.map = brush
  const graphite = metal('#353c40', 0.39, 0.5)
  graphite.map = brush
  const dial = decal(dialMap()),
    plaque = decal(labelMap())
  const letters = ['X', 'Y'].map((label) =>
    decal(
      stampedTexture(128, 128, (c) => {
        c.font = 'bold 94px Arial, sans-serif'
        c.fillStyle = '#f8edda'
        c.textAlign = 'center'
        c.fillText(label, 64, 98)
      }),
    ),
  )
  const glass = new T.MeshStandardMaterial({
    color: '#e0eff3',
    metalness: 0.3,
    roughness: 0.2,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  })
  const guide = new T.MeshBasicMaterial({
    color: '#435054',
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  })
  const dark = metal('#25292c', 0.39, 0.54)
  const m = {
    brass,
    steel,
    dial,
    plaque,
    anodized,
    glass,
    guide,
    dark,
    graphite,
    x: letters[0],
    y: letters[1],
    gold: shells[0],
    bronze: shells[1],
    edge: metal('#fff0bd', 0.17, 0.83),
    nickel: metal('#a9adb2', 0.32, 0.84),
    copper: metal('#c8864b', 0.27, 0.82),
    gun: metal('#484a46', 0.33, 0.76),
    carbon: paint('#151818', 0.62),
    shadow: paint('#080b0c', 0.78),
    rubber: paint('#202122', 0.9),
    red: metal('#ec481c', 0.24, 0.19),
    ruby: metal('#871b14', 0.21, 0.32),
    cream: paint('#f4ecda'),
    paper: paint('#e7e2ce', 0.85),
    spine: metal('#838277', 0.38, 0.82),
  }
  for (const [name, mat] of Object.entries(m)) {
    mat.name = name
    if (mat instanceof T.MeshStandardMaterial && !mat.transparent) {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <shadowmap_pars_fragment>',
            '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>',
          )
          .replace(
            '#include <opaque_fragment>',
            'outgoingLight *= mix(0.41, 1.0, getShadowMask());\n#include <opaque_fragment>',
          )
      }
    }
  }
  return m
}

export type Finish = ReturnType<typeof finishSet>

export function freeFinish(m: Finish) {
  for (const material of Object.values(m)) {
    if (material.map) material.map.dispose()
    material.dispose()
  }
}

export function groundShadow() {
  const texture = stampedTexture(1024, 640, (ctx) => {
    ctx.fillStyle = '#000'
    ctx.shadowColor = '#000'
    ctx.shadowOffsetX = 1500
    for (const [x, y, blur, opacity] of [
      [518, 334, 68, 0.24],
      [515, 327, 21, 0.3],
      [512, 322, 6, 0.22],
    ]) {
      ctx.globalAlpha = opacity
      ctx.shadowBlur = blur
      ctx.beginPath()
      ctx.roundRect(x - 365 - 1500, y - 193, 730, 386, 32)
      ctx.fill()
    }
  })
  const mat = decal(texture)
  mat.color.set('#241806')
  const mesh = new T.Mesh(new T.PlaneGeometry(462, 289), mat)
  mesh.position.z = -0.25
  return mesh
}
