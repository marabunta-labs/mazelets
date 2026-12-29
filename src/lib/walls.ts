/** What walls are made of. Each style turns the wall lines into things to draw, all of them vector. */
import type { Pt } from './grid.ts'
import { rng } from './random.ts'
import type { Item } from './sheet.ts'

export type WallStyle = 'line' | 'brick' | 'mountain' | 'crack' | 'plant'
/** Styles and the colour each one starts with. */
export const WALL_COLORS: Record<WallStyle, string> = { line: '#111827', brick: '#c2603a', mountain: '#9ca3af', crack: '#4a3426', plant: '#4d9a45' }
export const WALL_STYLES = Object.keys(WALL_COLORS) as WallStyle[]

/** Mixes a colour with black (0) or white (255). */
const mix = (hex: string, to: number, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')}`

/** Points at the fractions `at(n)` of a wall split in n parts of about `step`, with its direction there. */
function along(path: Pt[], step: number, at: (n: number) => number[]) {
  const legs = path.slice(1).map((b, i) => ({ a: path[i], b, len: Math.hypot(b.x - path[i].x, b.y - path[i].y) }))
  const total = legs.reduce((s, l) => s + l.len, 0)
  return at(Math.max(1, Math.round(total / step))).map((t) => {
    let left = t * total, k = 0
    while (k < legs.length - 1 && left > legs[k].len) left -= legs[k++].len
    const { a, b, len } = legs[k], dir = { x: (b.x - a.x) / (len || 1), y: (b.y - a.y) / (len || 1) }
    return { x: a.x + dir.x * left, y: a.y + dir.y * left, dir }
  })
}
const ends = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n)
const middles = (n: number) => Array.from({ length: n }, (_, i) => (i + 0.5) / n)

function bricks(walls: Pt[][], w: number, color: string): Item[] {
  // same direction for all, so that the rows go on from one wall to the next
  const lines = walls.map((p) => { const a = p[0], b = p[p.length - 1]; return Math.abs(b.x - a.x) > 1e-6 ? (b.x > a.x ? p : [...p].reverse()) : b.y > a.y ? p : [...p].reverse() })
  const joints = lines.flatMap((p) => [[ends, 0.5], [middles, -0.5]].flatMap(([at, side]) =>
    along(p, w * 1.1, at as typeof ends).map((q) => [{ x: q.x, y: q.y }, { x: q.x - q.dir.y * w * (side as number), y: q.y + q.dir.x * w * (side as number) }])))
  const mortar = mix(color, 255, 0.72)
  return [
    { t: 'lines', paths: lines, width: w * 1.14, color: mix(color, 0, 0.45) },
    { t: 'lines', paths: lines, width: w, color },
    { t: 'lines', paths: lines, width: w * 0.09, color: mortar },
    { t: 'lines', paths: joints, width: w * 0.09, color: mortar },
  ]
}

function mountains(walls: Pt[][], w: number, color: string): Item[] {
  const rand = rng(7)
  const rows = new Map<number, { body: Pt[]; shade: Pt[]; snow: Pt[] }[]>()
  for (const p of walls) for (const q of along(p, w * 1.1, middles)) {
    const half = w * (0.58 + rand() * 0.14), high = w * (1.15 + rand() * 0.35), base = q.y + w * 0.5
    const at = (x: number, y: number): Pt => ({ x: q.x + x * half, y: base - y * high })
    const row = Math.round(base / (w * 0.35))
    rows.set(row, [...(rows.get(row) ?? []), {
      body: [at(-1, 0), at(-0.45, 0.5), at(0, 1), at(0.5, 0.52), at(1, 0)],
      shade: [at(0, 1), at(0.5, 0.52), at(1, 0), at(0.25, 0), at(0.1, 0.45)],
      snow: [at(0, 1), at(-0.37, 0.6), at(-0.14, 0.68), at(0.05, 0.54), at(0.2, 0.68), at(0.42, 0.6)],
    }])
  }
  // from the back to the front, so that the nearer ones cover the ones behind
  return [...rows].sort(([a], [b]) => a - b).flatMap(([, m]): Item[] => [
    { t: 'fill', paths: m.map((i) => i.body), color },
    { t: 'fill', paths: m.map((i) => i.shade), color: mix(color, 0, 0.25) },
    { t: 'fill', paths: m.map((i) => i.snow), color: '#ffffff' },
    { t: 'lines', paths: m.map((i) => [...i.body, i.body[0]]), width: w * 0.09, color: mix(color, 0, 0.6) },
  ])
}

function cracks(walls: Pt[][], w: number, color: string): Item[] {
  const rand = rng(3)
  const wide: Pt[][] = [], thin: Pt[][] = []
  for (const p of walls) {
    const line = along(p, w * 0.6, (n) => ends(Math.max(3, n))).map((q, i, all) => {
      const off = i && i < all.length - 1 ? (rand() - 0.5) * w * 0.75 : 0 // the ends stay, so that cracks meet
      return { x: q.x - q.dir.y * off, y: q.y + q.dir.x * off, dir: q.dir }
    })
    wide.push(line)
    line.slice(1, -1).forEach((q) => {
      if (rand() > 0.55) return
      const side = rand() < 0.5 ? -1 : 1, len = w * (0.35 + rand() * 0.35)
      const x = q.x + (-q.dir.y * side + q.dir.x * (rand() - 0.5) * 2) * len * 0.6, y = q.y + (q.dir.x * side + q.dir.y * (rand() - 0.5) * 2) * len * 0.6
      thin.push([q, { x, y }, { x: x - q.dir.y * side * len * 0.4 + q.dir.x * len * 0.3, y: y + q.dir.x * side * len * 0.4 + q.dir.y * len * 0.3 }])
    })
  }
  return [
    { t: 'lines', paths: wide, width: w * 0.62, color: mix(color, 255, 0.72) },
    { t: 'lines', paths: thin, width: w * 0.14, color },
    { t: 'lines', paths: wide, width: w * 0.32, color },
  ]
}

function plants(walls: Pt[][], w: number, color: string): Item[] {
  const rand = rng(11)
  const fine = w > 1.6 // details that small could not be seen, and would only make the file heavier
  const bush: Pt[][] = [], dark: Pt[][] = [], light: Pt[][] = [], petals: Pt[][] = [], hearts: Pt[][] = []
  const round = (x: number, y: number, r: number, n: number, dent: number) => Array.from({ length: n }, (_, i): Pt => { const a = (i * 2 * Math.PI) / n, k = i % 2 ? r * dent : r; return { x: x + Math.cos(a) * k, y: y + Math.sin(a) * k } })
  for (const p of walls) for (const q of along(p, fine ? w * 0.7 : w, ends)) {
    bush.push(round(q.x, q.y, w * (0.5 + rand() * 0.08), fine ? 12 : 8, fine ? 0.84 : 1))
    for (const list of fine ? [dark, light] : [light]) {
      const a = rand() * 2 * Math.PI, len = w * 0.52, x = q.x + (rand() - 0.5) * w * 0.6, y = q.y + (rand() - 0.5) * w * 0.6
      const at = (u: number, v: number): Pt => ({ x: x + (Math.cos(a) * u - Math.sin(a) * v) * len, y: y + (Math.sin(a) * u + Math.cos(a) * v) * len })
      list.push(fine ? [at(-0.5, 0), at(-0.15, 0.24), at(0.2, 0.2), at(0.5, 0), at(0.2, -0.2), at(-0.15, -0.24)] : [at(-0.5, 0), at(0, 0.24), at(0.5, 0), at(0, -0.24)])
    }
    if (rand() < 0.07) { petals.push(round(q.x, q.y, w * 0.3, 10, 0.6)); hearts.push(round(q.x, q.y, w * 0.1, 8, 1)) }
  }
  return [
    { t: 'lines', paths: walls, width: w * 0.75, color: mix(color, 0, fine ? 0.35 : 0.15) },
    { t: 'fill', paths: bush, color: mix(color, 0, fine ? 0.35 : 0.15) },
    { t: 'fill', paths: dark, color },
    { t: 'fill', paths: light, color: mix(color, 255, 0.35) },
    { t: 'fill', paths: petals, color: '#f9a8d4' },
    { t: 'fill', paths: hearts, color: '#facc15' },
  ]
}

const DRAW = { brick: bricks, mountain: mountains, crack: cracks, plant: plants }

/** @param width in millimetres, like the lines */
export function drawWalls(lines: Pt[][], style: WallStyle, width: number, color: string): Item[] {
  return style === 'line' ? [{ t: 'lines', paths: lines, width, color }] : DRAW[style](lines, width, color)
}
