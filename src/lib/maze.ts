import { elbowRoom, type Grid, type Pt } from './grid.ts'
import { rng } from './random.ts'

/** Which cells are open to each other. There is exactly one route between any two. */
export type Links = Set<number>[]
/** An outer side that can be opened: its middle and the direction that points out. */
export type Door = { cell: number; side: number; at: Pt; out: Pt }
/** `goal` is null when it is the middle room of a round maze. */
export type Ends = { start: Door; goal: Door | null }

/** Growing-tree carving. branching 0 gives long winding corridors; 1, lots of short dead ends. */
export function carve(g: Grid, branching: number, seed: number): Links {
  const rand = rng(seed)
  const links: Links = g.cells.map(() => new Set())
  const seen = g.cells.map((_, i) => i === g.centre)
  const join = (a: number, b: number) => { links[a].add(b); links[b].add(a); seen[b] = true }
  const first = g.centre < 0 ? Math.floor(rand() * g.cells.length) : g.cells.length - 1 - Math.floor(rand() * (g.cells.length - 1))
  const active = [first]
  seen[first] = true
  while (active.length) {
    const k = rand() < branching ? Math.floor(rand() * active.length) : active.length - 1
    const free = g.cells[active[k]].sides.filter((s) => s.to >= 0 && !seen[s.to])
    if (!free.length) { active.splice(k, 1); continue }
    const next = free[Math.floor(rand() * free.length)].to
    join(active[k], next)
    active.push(next)
  }
  // the middle room has a single way in, so it never works as a shortcut
  if (g.centre >= 0) { const s = g.cells[g.centre].sides; join(g.centre, s[Math.floor(rand() * s.length)].to) }
  return links
}

/** Steps from a cell to every other, and the way back. */
export function walk(links: Links, from: number) {
  const dist = links.map(() => -1), prev = links.map(() => -1)
  dist[from] = 0
  const queue = [from]
  for (const a of queue) for (const b of links[a]) if (dist[b] < 0) { dist[b] = dist[a] + 1; prev[b] = a; queue.push(b) }
  return { dist, prev }
}

const midpoint = (pts: Pt[]): Pt => (pts.length > 2 ? pts[pts.length >> 1] : { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 })
const gap = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/** Where the picture of radius r next to a door goes. */
export const spot = (g: Grid, d: Door, r: number): Pt => {
  const off = r + g.path * 0.3
  return { x: d.at.x + d.out.x * off, y: d.at.y + d.out.y * off }
}

/** Outer sides wide enough to go through, with room outside for a picture of radius r (all of them if there is none). */
export function doors(g: Grid, r: number): Door[] {
  const all = g.cells.flatMap((c, cell) => c.sides.flatMap((s, side) => {
    const a = s.pts[0], b = s.pts[s.pts.length - 1], len = gap(a, b)
    if (s.to >= 0 || len < g.path * 0.4) return []
    return [{ cell, side, at: midpoint(s.pts), out: { x: (b.y - a.y) / len, y: (a.x - b.x) / len } }]
  }))
  const roomy = all.filter((d) => { const m = spot(g, d, r); return g.cells.every((c) => gap(c.c, m) >= r + g.path * 0.45) })
  return roomy.length > 1 ? roomy : all
}

/** Uses the wanted places where given and otherwise looks for a long route with its ends apart. */
export function place(g: Grid, links: Links, r: { start: number; goal: number }, want: { start: Pt | null; goal: Pt | null }, middleGoal: boolean): Ends {
  const from = doors(g, r.start)
  const closest = (list: Door[], p: Pt, radius: number) => list.reduce((a, b) => (gap(spot(g, b, radius), p) < gap(spot(g, a, radius), p) ? b : a))
  const best = (list: Door[], cell: number, at: Pt) => {
    const { dist } = walk(links, cell)
    const score = (d: Door) => dist[d.cell] * gap(d.at, at)
    return list.reduce((a, b) => (score(b) > score(a) ? b : a))
  }
  if (middleGoal && g.centre >= 0) return { start: want.start ? closest(from, want.start, r.start) : best(from, g.centre, g.cells[g.centre].c), goal: null }

  const to = doors(g, r.goal)
  /** Doors whose picture does not touch the other one. */
  const clear = (list: Door[], radius: number, other: Door, otherR: number) => {
    const m = spot(g, other, otherR)
    const ok = list.filter((d) => d.cell !== other.cell && gap(spot(g, d, radius), m) > radius + otherR)
    return ok.length ? ok : list.filter((d) => d.cell !== other.cell || d.side !== other.side)
  }
  let start = want.start ? closest(from, want.start, r.start) : from[0]
  let goal = want.goal ? closest(want.start ? clear(to, r.goal, start, r.start) : to, want.goal, r.goal) : best(clear(to, r.goal, start, r.start), start.cell, start.at)
  if (!want.start) start = best(clear(from, r.start, goal, r.goal), goal.cell, goal.at)
  if (!want.goal) goal = best(clear(to, r.goal, start, r.start), start.cell, start.at)
  return { start, goal }
}

/** Cells on the way from the start to the goal, both included. */
export function route(g: Grid, links: Links, ends: Ends): number[] {
  const last = ends.goal ? ends.goal.cell : g.centre
  const { prev } = walk(links, last)
  const way = [ends.start.cell]
  while (way[way.length - 1] !== last) way.push(prev[way[way.length - 1]])
  return way
}

/** The way through, going by the middle of every passage so that it never touches a wall. */
export function solve(g: Grid, links: Links, ends: Ends): Pt[] {
  const way = route(g, links, ends)
  const line = [ends.start.at]
  way.forEach((a, i) => {
    if (i) line.push(midpoint(g.cells[a].sides.find((s) => s.to === way[i - 1])!.pts))
    line.push(g.cells[a].c)
  })
  if (ends.goal) line.push(ends.goal.at)
  return line
}

/** Cells for things to collect (spread along the right way) and to avoid (on wrong turns, dead ends first), leaving narrow cells for last. */
export function scatter(g: Grid, links: Links, ends: Ends, collect: number, avoid: number, seed: number) {
  const rand = rng(seed)
  const way = route(g, links, ends), on = new Set(way)
  const roomy = g.cells.map((_, i) => elbowRoom(g, i) >= g.path * 0.42)
  const between = way.slice(1, -1), wide = between.filter((i) => roomy[i])
  const inner = wide.length >= collect ? wide : between
  const n = Math.min(collect, inner.length)
  // one in each of n stretches
  const from = (i: number) => Math.floor((i * inner.length) / n)
  const good = Array.from({ length: n }, (_, i) => inner[from(i) + Math.floor(rand() * (from(i + 1) - from(i)))])
  const off = g.cells.map((_, i) => i).filter((i) => !on.has(i) && i !== g.centre)
  const bad: number[] = []
  const deadEnd = (i: number) => links[i].size === 1
  for (const pool of [off.filter((i) => roomy[i] && deadEnd(i)), off.filter((i) => roomy[i] && !deadEnd(i)), off.filter((i) => !roomy[i])]) while (pool.length && bad.length < avoid) {
    // out of a few at random, the one farthest from the rest
    const room = (i: number) => Math.min(Infinity, ...bad.map((b) => gap(g.cells[b].c, g.cells[i].c)))
    const picks = Array.from({ length: 6 }, () => Math.floor(rand() * pool.length))
    bad.push(pool.splice(picks.reduce((a, b) => (room(pool[b]) > room(pool[a]) ? b : a)), 1)[0])
  }
  return { collect: good, avoid: bad }
}

/** Every wall once, leaving the doors open. */
export function walls(g: Grid, links: Links, ends: Ends): Pt[][] {
  const open = (d: Door | null, cell: number, side: number) => d?.cell === cell && d.side === side
  return g.cells.flatMap((c, i) => c.sides.filter((s, k) => (s.to < 0 ? !open(ends.start, i, k) && !open(ends.goal, i, k) : i < s.to && !links[i].has(s.to))).map((s) => s.pts))
}
