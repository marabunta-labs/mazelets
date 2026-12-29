import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rings, tiles, type CellKind, type Grid, type Pt } from '../src/lib/grid.ts'
import { bounds, guessGap, silhouette, type Mask } from '../src/lib/mask.ts'
import { carve, place, route, scatter, solve, walls } from '../src/lib/maze.ts'

const KINDS: CellKind[] = ['square', 'hex', 'triangle']

/** A disc with a bite: curved and concave, like a real drawing. */
const blob = (): Mask => {
  const w = 400, h = 360, on = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - 180, y - 180) < 160 && Math.hypot(x - 330, y - 150) > 90) on[y * w + x] = 1
  return { w, h, on }
}

const grids: [string, Grid][] = [
  ...KINDS.flatMap((k) => [5, 12, 40].flatMap((n): [string, Grid][] => [[`${k} page ${n}`, tiles(k, { w: 190, h: 260 }, n)], [`${k} blob ${n}`, tiles(k, blob(), n)]])),
  ...[2, 3, 8, 25].map((n): [string, Grid] => [`rings ${n}`, rings(n)]),
]

const cross = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
// the tolerance ignores rounding on aligned segments
const crosses = (a: Pt, b: Pt, c: Pt, d: Pt) => cross(a, b, c) * cross(a, b, d) < -1e-12 && cross(c, d, a) * cross(c, d, b) < -1e-12

test('neighbours agree, and every cell can be reached in exactly one way', () => {
  for (const [name, g] of grids) {
    g.cells.forEach((c, i) => c.sides.forEach((s) => { if (s.to >= 0) assert.ok(g.cells[s.to].sides.some((o) => o.to === i), `${name}: ${i} -> ${s.to}`) }))
    for (const branching of [0, 0.3, 1]) {
      const links = carve(g, branching, 5)
      const seen = new Set([0]), queue = [0]
      for (const a of queue) for (const b of links[a]) if (!seen.has(b)) { seen.add(b); queue.push(b) }
      assert.equal(seen.size, g.cells.length, `${name}: unreachable cells`)
      assert.equal(links.reduce((a, l) => a + l.size, 0) / 2, g.cells.length - 1, `${name}: loops`)
    }
  }
})

test('the solution goes from door to door without crossing a wall', () => {
  for (const [name, g] of grids) for (let seed = 1; seed <= 4; seed++) for (const middle of [false, true]) {
    const links = carve(g, 0.2, seed)
    const ends = place(g, links, { start: g.path * 2, goal: g.path }, { start: null, goal: null }, middle)
    if (ends.goal) assert.ok(ends.start.cell !== ends.goal.cell || ends.start.side !== ends.goal.side, `${name}: same door`)
    const line = solve(g, links, ends), all = walls(g, links, ends)
    for (let i = 1; i < line.length; i++) for (const w of all) for (let j = 1; j < w.length; j++) {
      assert.ok(!crosses(line[i - 1], line[i], w[j - 1], w[j]), `${name}, seed ${seed}: crosses a wall`)
    }
  }
})

test('the wanted places are respected', () => {
  const g = tiles('square', { w: 100, h: 100 }, 10), links = carve(g, 0.2, 1)
  const ends = place(g, links, { start: 5, goal: 5 }, { start: { x: 5, y: -10 }, goal: { x: 95, y: 110 } }, false)
  assert.deepEqual([ends.start.cell, ends.goal!.cell], [0, 99])
})

test('things to collect are on the way and monsters are not', () => {
  for (const [name, g] of grids) {
    const links = carve(g, 0.2, 2), ends = place(g, links, { start: g.path, goal: g.path }, { start: null, goal: null }, true)
    const way = route(g, links, ends), { collect, avoid } = scatter(g, links, ends, 6, 6, 1)
    assert.equal(new Set([...collect, ...avoid]).size, collect.length + avoid.length, `${name}: two in one cell`)
    assert.equal(collect.length, Math.min(6, Math.max(0, way.length - 2)), name)
    assert.ok(collect.every((c) => way.slice(1, -1).includes(c)), name)
    assert.ok(avoid.every((c) => !way.includes(c) && c !== g.centre), name)
    assert.equal(avoid.length, Math.min(6, g.cells.filter((_, i) => !way.includes(i) && i !== g.centre).length), name)
  }
})

test('same seed, same maze', () => {
  const g = tiles('hex', blob(), 15)
  assert.deepEqual(carve(g, 0.3, 9), carve(g, 0.3, 9))
  assert.notDeepEqual(carve(g, 0.3, 9), carve(g, 0.3, 10))
})

test('a silhouette hugs its outline', () => {
  const m = blob(), g = tiles('square', m, 20)
  const area = g.cells.reduce((a, c) => a + c.sides.reduce((b, s) => b + (s.pts[0].x * s.pts[1].y - s.pts[1].x * s.pts[0].y) / 2, 0), 0)
  assert.ok(Math.abs(area / m.on.reduce((a, b) => a + b, 0) - 1) < 0.03)
})

/** A square with a V-shaped notch that gets thinner than a cell. */
const notched = (depth: number): Mask => {
  const w = 300, h = 300, on = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y > depth || Math.abs(x - 150) > (depth - y) * 0.25) on[y * w + x] = 1
  return { w, h, on }
}

test('a silhouette never leaves holes inside', () => {
  for (const k of KINDS) for (let n = 6; n < 40; n++) for (const depth of [120, 200, 260]) {
    const g = tiles(k, notched(depth), n)
    const corners = new Set<string>(), edges = new Set<string>()
    const at = (p: Pt) => `${p.x},${p.y}`
    for (const c of g.cells) for (const s of c.sides) { corners.add(at(s.pts[0])); edges.add([at(s.pts[0]), at(s.pts[1])].sort().join()) }
    // Euler: exactly 1 when there are none
    assert.equal(corners.size - edges.size + g.cells.length, 1, `${k} ${n} ${depth}`)
  }
})

/** Draws a square outline, optionally with an opening on top and a speck apart. */
function picture(opening: number, back: number[]) {
  const width = 200, height = 200, data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const ring = x >= 50 && x < 150 && y >= 50 && y < 150 && !(x >= 54 && x < 146 && y >= 54 && y < 146)
    const open = y < 54 && Math.abs(x - 100) < opening / 2
    const ink = (ring && !open) || (x > 10 && x < 20 && y > 10 && y < 20)
    data.set(ink ? [20, 20, 20, 255] : back, (y * width + x) * 4)
  }
  return { width, height, data }
}

test('finds the silhouette of a line drawing on white, colour or nothing', () => {
  for (const back of [[255, 255, 255, 255], [120, 200, 230, 255], [0, 0, 0, 0]]) {
    const m = silhouette(picture(0, back), 40, 0)!
    assert.deepEqual(bounds(m), { x: 50, y: 50, w: 100, h: 100 })
    assert.equal(m.on.reduce((a, b) => a + b, 0), 10000)
  }
})

test('an open outline is closed only with enough gap', () => {
  const area = (gap: number) => silhouette(picture(12, [255, 255, 255, 255]), 40, gap)!.on.reduce((a, b) => a + b, 0)
  assert.ok(area(0) < 2500)
  assert.ok(area(8) > 9500)
  assert.equal(guessGap(picture(12, [255, 255, 255, 255]), 40), 8)
  assert.equal(guessGap(picture(0, [255, 255, 255, 255]), 40), 0)
})

test('a blank picture has no silhouette', () => {
  assert.equal(silhouette({ width: 50, height: 50, data: new Uint8ClampedArray(10000).fill(255) }, 40, 0), null)
})
