/** Lays a maze out on paper as a list of simple things to draw, in millimetres. SVG and PDF are made from it. */
import { elbowRoom, extent, type Grid, type Pt } from './grid.ts'
import type { Picture } from './images.ts'
import type { Box } from './mask.ts'
import { solve, spot, walls, type Door, type Ends, type Links } from './maze.ts'
import { drawWalls, type WallStyle } from './walls.ts'

export const PAPERS = { a4: [210, 297], a5: [148, 210], letter: [215.9, 279.4], square: [215.9, 215.9] } as const
export type Paper = keyof typeof PAPERS
export type Page = { paper: Paper; landscape: boolean; margin: number; title: string; text: string }

export type Item =
  | { t: 'lines'; paths: Pt[][]; width: number; color: string }
  | { t: 'fill'; paths: Pt[][]; color: string }
  | { t: 'image'; url: string; x: number; y: number; w: number; h: number; opacity: number }
  | { t: 'text'; text: string; x: number; y: number; size: number; bold: boolean }

export type Mark = { x: number; y: number; r: number }
/** `scale` and the offsets turn maze units into millimetres; `wall` is how thick
 *  walls ended up and `free` what they leave of the corridors.
 *  `marks` is where start and goal go, and `things` where the rest of the pictures do. */
export type Sheet = { w: number; h: number; items: Item[]; scale: number; dx: number; dy: number; wall: number; free: number; marks: { start: Mark; goal: Mark }; things: Mark[] }

export type Design = {
  grid: Grid
  links: Links
  ends: Ends
  /** Pictures at both ends (an arrow if there is none) and their radius in maze units. */
  start: Picture | null
  goal: Picture | null
  r: { start: number; goal: number }
  /** The drawing behind the maze, in the same units, and the part of it that is not empty. */
  back: { picture: Picture; box: Box; opacity: number } | null
  /** Pictures inside the maze and the cell each one is in. */
  things: { picture: Picture; cell: number }[]
  style: WallStyle
  wall: number
  color: string
  page: Page
}

export const SOLUTION = '#ef4444'

export function paperSize(p: Page): [number, number] {
  const [w, h] = PAPERS[p.paper]
  return p.landscape ? [h, w] : [w, h]
}

/** Space left for the maze once margins and texts are taken out. */
export function room(p: Page) {
  const [w, h] = paperSize(p)
  const top = p.margin + (p.title.trim() ? 13 : 0) + (p.text.trim() ? 8 : 0)
  return { x: p.margin, y: top, w: w - 2 * p.margin, h: h - top - p.margin }
}

function arrow(at: Pt, dir: Pt, r: number): Pt[] {
  const p = (along: number, across: number) => ({ x: at.x + (dir.x * along - dir.y * across) * r, y: at.y + (dir.y * along + dir.x * across) * r })
  return [p(1, 0), p(0.1, 0.8), p(0.1, 0.3), p(-1, 0.3), p(-1, -0.3), p(0.1, -0.3), p(0.1, -0.8)]
}

export function layout(d: Design, solution: boolean): Sheet {
  const { grid, ends, page } = d
  const [w, h] = paperSize(page)
  const place = (door: Door | null, r: number): Mark => ({ ...(door ? spot(grid, door, r) : grid.cells[grid.centre].c), r })
  const start = place(ends.start, d.r.start), goal = place(ends.goal, d.r.goal)

  const boxes = [extent(grid), ...(d.back ? [d.back.box] : [])]
  const x0 = Math.min(...boxes.map((b) => b.x), start.x - start.r, goal.x - goal.r), x1 = Math.max(...boxes.map((b) => b.x + b.w), start.x + start.r, goal.x + goal.r)
  const y0 = Math.min(...boxes.map((b) => b.y), start.y - start.r, goal.y - goal.r), y1 = Math.max(...boxes.map((b) => b.y + b.h), start.y + start.r, goal.y + goal.r)

  const area = room(page)
  const scale = Math.min((area.w - d.wall) / (x1 - x0), (area.h - d.wall) / (y1 - y0))
  // never so thick that they fill the corridors; bricks and the like grow with them, to be seen well
  const path = grid.path * scale
  const wall = d.style === 'line' ? Math.min(d.wall, path * 0.35) : Math.min(d.wall * 0.36, 0.42) * path
  const free = path - wall
  const dx = area.x + (area.w - (x1 - x0) * scale) / 2 - x0 * scale
  const dy = area.y + (area.h - (y1 - y0) * scale) / 2 - y0 * scale
  const mm = (p: Pt): Pt => ({ x: p.x * scale + dx, y: p.y * scale + dy })
  const mark = (m: Mark): Mark => ({ ...mm(m), r: m.r * scale })
  const marks = { start: mark(start), goal: mark(goal) }

  const items: Item[] = []
  // long texts shrink to fit; 0.56 is the average width of a letter
  const write = (text: string, y: number, size: number, bold: boolean) => {
    const t = text.trim()
    if (t) items.push({ t: 'text', text: t, x: w / 2, y, size: Math.min(size, area.w / (t.length * 0.56)), bold })
  }
  write(page.title, page.margin + 5, 9, true)
  write(page.text, area.y - 5, 5, false)

  if (d.back) items.push({ t: 'image', url: d.back.picture.url, ...mm({ x: 0, y: 0 }), w: d.back.picture.w * scale, h: d.back.picture.h * scale, opacity: d.back.opacity })
  if (solution) items.push({ t: 'lines', paths: [solve(grid, d.links, ends).map(mm)], width: grid.path * scale * 0.25, color: SOLUTION })
  items.push(...drawWalls(walls(grid, d.links, ends).map((p) => p.map(mm)), d.style, wall, d.color))

  /** As big as fits in the circle. */
  const show = (m: Mark, picture: Picture) => {
    const k = (2 * m.r) / Math.hypot(picture.w, picture.h)
    items.push({ t: 'image', url: picture.url, x: m.x - (picture.w * k) / 2, y: m.y - (picture.h * k) / 2, w: picture.w * k, h: picture.h * k, opacity: 1 })
  }
  const things = d.things.map(({ picture, cell }) => {
    // up to the closest wall, and a bit more because the corners of a picture are usually empty
    const m = { ...mm(grid.cells[cell].c), r: Math.max(free / 4, Math.min(free / 2, elbowRoom(grid, cell) * scale - wall / 2) * 1.12) }
    show(m, picture)
    return m
  })
  const end = (m: Mark, door: Door | null, picture: Picture | null, inwards: number) => {
    if (picture) show(m, picture)
    else if (door) items.push({ t: 'fill', paths: [arrow(m, { x: door.out.x * inwards, y: door.out.y * inwards }, m.r * 0.9)], color: d.color })
    else items.push({ t: 'fill', paths: [Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, r = m.r * (i % 2 ? 0.4 : 0.9); return { x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r } })], color: d.color })
  }
  end(marks.start, ends.start, d.start, -1)
  end(marks.goal, ends.goal, d.goal, 1)
  return { w, h, items, scale, dx, dy, wall, free, marks, things }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const n = (v: number) => String(Math.round(v * 100) / 100)
const trace = (p: Pt[]) => p.map((q, i) => `${i ? 'L' : 'M'}${n(q.x)} ${n(q.y)}`).join('')

export function toSvg(s: Pick<Sheet, 'w' | 'h' | 'items'>): string {
  const parts = s.items.map((i) => {
    if (i.t === 'lines') return `<path d="${i.paths.map(trace).join('')}" fill="none" stroke="${esc(i.color)}" stroke-width="${n(i.width)}" stroke-linecap="round" stroke-linejoin="round"/>`
    if (i.t === 'fill') return `<path d="${i.paths.map((p) => `${trace(p)}Z`).join('')}" fill="${esc(i.color)}"/>`
    if (i.t === 'image') return `<image href="${esc(i.url)}" x="${n(i.x)}" y="${n(i.y)}" width="${n(i.w)}" height="${n(i.h)}" opacity="${i.opacity}"/>`
    return `<text x="${n(i.x)}" y="${n(i.y)}" dy=".35em" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${n(i.size)}"${i.bold ? ' font-weight="700"' : ''} fill="#111827">${esc(i.text)}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.w} ${s.h}" width="${s.w}mm" height="${s.h}mm"><rect width="${s.w}" height="${s.h}" fill="#fff"/>${parts.join('')}</svg>`
}
