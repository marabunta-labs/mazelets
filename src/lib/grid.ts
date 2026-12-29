/** The cells a maze is carved from: squares, hexagons, triangles or rings, all described the same way. */
import { bounds, has, nearestEdge, type Mask } from './mask.ts'

export type Pt = { x: number; y: number }
/** One edge of a cell (clockwise; arcs have several points). `to` is the cell behind it, or -1 outside. */
export type Side = { pts: Pt[]; to: number }
export type Cell = { c: Pt; sides: Side[] }
/** `path` is the corridor width; `centre` the middle room of a round maze, or -1. */
export type Grid = { cells: Cell[]; path: number; centre: number }
export type CellKind = 'square' | 'hex' | 'triangle'

type Lattice = { polys: Pt[][]; w: number; h: number }

/** Polygons on whole-number coordinates, so that shared corners match exactly. */
function lattice(kind: CellKind, w: number, h: number, n: number): Lattice {
  const s = Math.max(w, h) / n
  const polys: Pt[][] = []
  const add = (...xy: number[][]) => polys.push(xy.map(([x, y]) => ({ x, y })))
  if (kind === 'square') {
    const cols = Math.max(2, Math.round(w / s)), rows = Math.max(2, Math.round(h / s))
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) add([c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1])
    return { polys, w: cols, h: rows }
  }
  if (kind === 'hex') {
    const a = s / Math.sqrt(3)
    const cols = Math.max(2, Math.round(w / s - 0.5)), rows = Math.max(2, Math.round((h / a - 0.5) / 1.5))
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = 2 * c + (r & 1) + 1, y = 3 * r + 2
      add([x, y - 2], [x + 1, y - 1], [x + 1, y + 1], [x, y + 2], [x - 1, y + 1], [x - 1, y - 1])
    }
    return { polys, w: 2 * cols + 1, h: 3 * rows + 1 }
  }
  const t = 1.5 * s
  const cols = Math.max(3, Math.round((2 * w) / t) - 1), rows = Math.max(2, Math.round(h / (t * 0.866)))
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if ((r + c) % 2) add([c, r], [c + 2, r], [c + 1, r + 1])
    else add([c + 1, r], [c + 2, r + 1], [c, r + 1])
  }
  return { polys, w: cols + 1, h: rows }
}

const middle = (p: Pt[]): Pt => ({ x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length })

/** Length of every edge, and distance from the middle to the closest one (negative if the cell is folded). */
function measure(p: Pt[]) {
  const c = middle(p)
  let reach = Infinity
  const edges = p.map((a, i) => {
    const b = p[(i + 1) % p.length], len = Math.hypot(b.x - a.x, b.y - a.y)
    reach = Math.min(reach, ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / (len || 1))
    return len
  })
  return { edges, reach }
}

function build(polys: number[][], verts: Pt[], path: number): Grid {
  const edges = new Map<string, number>()
  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`)
  const twin = polys.map((p) => p.map(() => -1))
  polys.forEach((p, i) => p.forEach((a, k) => {
    const id = key(a, p[(k + 1) % p.length]), other = edges.get(id)
    if (other === undefined) { edges.set(id, i); return }
    twin[i][k] = other
    const q = polys[other]
    twin[other][q.findIndex((v, j) => key(v, q[(j + 1) % q.length]) === id)] = i
  }))
  return {
    path, centre: -1,
    cells: polys.map((p, i) => ({ c: middle(p.map((v) => verts[v])), sides: p.map((a, k) => ({ pts: [verts[a], verts[p[(k + 1) % p.length]]], to: twin[i][k] })) })),
  }
}

/** Indexes of the biggest group of cells that touch each other. */
function biggest(g: Grid) {
  const seen = new Set<number>()
  let best: number[] = []
  g.cells.forEach((_, i) => {
    if (seen.has(i)) return
    const group = [i]
    seen.add(i)
    for (const a of group) for (const s of g.cells[a].sides) if (s.to >= 0 && !seen.has(s.to)) { seen.add(s.to); group.push(s.to) }
    if (group.length > best.length) best = group
  })
  return best
}

/** Cells filling a w × h rectangle, or a silhouette; n cells along the longest side. */
export function tiles(kind: CellKind, area: { w: number; h: number } | Mask, n: number): Grid {
  const mask = 'on' in area ? area : null
  const box = mask ? bounds(mask) : { x: 0, y: 0, ...area }
  const l = lattice(kind, box.w, box.h, n)
  const kx = box.w / l.w, ky = box.h / l.h
  const ids = new Map<string, number>()
  const verts: Pt[] = []
  const vertex = (p: Pt) => {
    const k = `${p.x},${p.y}`
    if (!ids.has(k)) { ids.set(k, verts.length); verts.push({ x: box.x + p.x * kx, y: box.y + p.y * ky }) }
    return ids.get(k)!
  }
  let polys = l.polys.map((p) => p.map(vertex))
  const normal = measure(polys[0].map((v) => verts[v]))
  const path = 2 * normal.reach
  if (!mask) return build(polys, verts, path)

  // keep the cells that are at least half inside
  const inside = polys.map((p) => {
    const q = p.map((v) => verts[v]), c = middle(q)
    let hit = 0, all = 0
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length]
      for (const e of [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }]) for (const t of [0.3, 0.6, 0.9]) {
        all++
        if (has(mask, c.x + (e.x - c.x) * t, c.y + (e.y - c.y) * t)) hit++
      }
    })
    return hit * 2 >= all
  })
  // and also the ones they surround: only what connects with the edge of the page is really outside
  const page = build(polys, verts, path).cells
  const out = page.flatMap((c, i) => (!inside[i] && c.sides.some((s) => s.to < 0) ? [i] : []))
  const outside = new Set(out)
  for (const i of out) for (const s of page[i].sides) if (s.to >= 0 && !inside[s.to] && !outside.has(s.to)) { outside.add(s.to); out.push(s.to) }
  polys = polys.filter((_, i) => !outside.has(i))
  const keep = biggest(build(polys, verts, path))
  polys = keep.map((i) => polys[i])

  // pull the outer corners onto the outline, as far as the cells around them stay wide enough
  const near = new Map<number, number[]>()
  polys.forEach((p, i) => p.forEach((v) => near.set(v, [...(near.get(v) ?? []), i])))
  const outer = build(polys, verts, path).cells.map((c) => c.sides.map((s) => s.to < 0))
  const rim = new Set(polys.flatMap((p, i) => p.flatMap((v, k) => (outer[i][k] ? [v, p[(k + 1) % p.length]] : []))))
  // passages need room, but a stretch of outline can be short: that is what smooths the steps
  const fine = (i: number) => {
    const m = measure(polys[i].map((v) => verts[v]))
    return m.reach >= normal.reach * 0.5 && m.edges.every((e, k) => e >= normal.edges[k] * (outer[i][k] ? 0.1 : 0.55))
  }
  for (let round = 0; round < 3; round++) for (const v of rim) {
    const from = verts[v], to = nearestEdge(mask, from.x, from.y, path)
    if (!to) continue
    for (const t of [1, 0.75, 0.5, 0.25]) {
      verts[v] = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
      if (near.get(v)!.every(fine)) break
      verts[v] = from
    }
  }
  return build(polys, verts, path)
}

const arc = (r: number, a: number, b: number): Pt[] => {
  const steps = Math.max(2, 2 * Math.ceil(Math.abs(b - a) / 0.1))
  return Array.from({ length: steps + 1 }, (_, i) => { const t = a + ((b - a) * i) / steps; return { x: Math.cos(t) * r, y: Math.sin(t) * r } })
}

/** A round maze with n rings around a middle room (cell 0). Corridors are 1 wide. */
export function rings(n: number): Grid {
  const hole = Math.max(1, n * 0.18)
  const counts = [Math.max(6, Math.round(hole * 5))]
  for (let i = 1; i < n; i++) counts.push(counts[i - 1] * ((2 * Math.PI * (hole + i)) / counts[i - 1] >= 2 ? 2 : 1))
  const first = counts.map((_, i) => 1 + counts.slice(0, i).reduce((a, b) => a + b, 0))
  const cells: Cell[] = [{ c: { x: 0, y: 0 }, sides: [] }]
  counts.forEach((count, i) => {
    const r = hole + i, step = (2 * Math.PI) / count
    const split = i < n - 1 ? counts[i + 1] / count : 1, inner = i ? count / counts[i - 1] : 1
    for (let j = 0; j < count; j++) {
      const a = j * step, b = a + step, mid = a + step / 2
      const at = (rad: number, ang: number) => ({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad })
      const sides: Side[] = []
      for (let k = 0; k < split; k++) sides.push({ pts: arc(r + 1, a + (k * step) / split, a + ((k + 1) * step) / split), to: i < n - 1 ? first[i + 1] + j * split + k : -1 })
      sides.push({ pts: [at(r + 1, b), at(r, b)], to: first[i] + ((j + 1) % count) })
      sides.push({ pts: arc(r, b, a), to: i ? first[i - 1] + Math.floor(j / inner) : 0 })
      sides.push({ pts: [at(r, a), at(r + 1, a)], to: first[i] + ((j + count - 1) % count) })
      cells.push({ c: at(r + 0.5, mid), sides })
      if (!i) cells[0].sides.push({ pts: arc(r, a, b), to: cells.length - 1 })
    }
  })
  return { cells, path: 1, centre: 0 }
}

/** Rectangle around the outer walls. */
export function extent(g: Grid) {
  const p = g.cells.flatMap((c) => c.sides.filter((s) => s.to < 0).flatMap((s) => s.pts))
  const x = p.reduce((a, q) => Math.min(a, q.x), Infinity), y = p.reduce((a, q) => Math.min(a, q.y), Infinity)
  return { x, y, w: p.reduce((a, q) => Math.max(a, q.x), -Infinity) - x, h: p.reduce((a, q) => Math.max(a, q.y), -Infinity) - y }
}

/** Distance from the middle of a cell to its closest side. */
export function elbowRoom(g: Grid, cell: number) {
  const { c, sides } = g.cells[cell]
  return Math.min(...sides.flatMap((s) => s.pts.slice(1).map((b, i) => {
    const a = s.pts[i], x = b.x - a.x, y = b.y - a.y
    const t = Math.max(0, Math.min(1, ((c.x - a.x) * x + (c.y - a.y) * y) / (x * x + y * y || 1)))
    return Math.hypot(a.x + x * t - c.x, a.y + y * t - c.y)
  })))
}
