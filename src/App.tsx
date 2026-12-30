import { useMemo, useState } from 'react'
import More from './components/More'
import Painter from './components/Painter'
import { LANGS, useI18n, type Key, type Lang } from './i18n'
import { exportPdf, exportPng, exportSvg } from './lib/export'
import { extent, rings, tiles, type CellKind, type Pt } from './lib/grid'
import { cutout, drawn, fromFile, fromText, trim, type Picture } from './lib/images'
import { bounds, guessGap, silhouette } from './lib/mask'
import { carve, place, route, scatter } from './lib/maze'
import { drawShape, SHAPE_IDS, type ShapeId } from './lib/shapes'
import { layout, PAPERS, room, toSvg, type Design, type Mark, type Page, type Paper } from './lib/sheet'
import { track } from './lib/track'
import { drawWalls, WALL_COLORS, WALL_STYLES, type WallStyle } from './lib/walls'

type Step = 'shape' | 'level' | 'ends' | 'print' | 'more'
const STEPS: [Step, Key][] = [['shape', 'stepShape'], ['level', 'stepLevel'], ['ends', 'stepEnds'], ['print', 'stepPrint']]
const CLASSIC: ['page' | 'squareShape' | 'round', string][] = [['page', 'M8 4h32v40H8z'], ['squareShape', 'M6 6h36v36H6z'], ['round', 'M24 5a19 19 0 1 0 .01 0z']]
const LEVELS: [Key, number][] = [['easy', 8], ['medium', 15], ['hard', 26], ['expert', 42]]
const PAIRS = [['🐰', '🥕'], ['🐭', '🧀'], ['🐶', '🦴'], ['🐵', '🍌'], ['🐝', '🌻'], ['🐧', '🐟'], ['🚀', '🌍'], ['🐿️', '🌰']]
const PREVIEWS = Object.fromEntries(SHAPE_IDS.map((id) => [id, cutout(drawn((g) => drawShape(g, id))).url])) as Record<ShapeId, string>

const SAMPLES = Object.fromEntries(WALL_STYLES.map((s) => [s, toSvg({ w: 40, h: 40, items: drawWalls([[[-4, 9], [12, 9]], [[12, 9], [28, 9]], [[28, 9], [28, 24]], [[28, 24], [28, 44]], [[-4, 31], [12, 31]]].map((l) => l.map(([x, y]) => ({ x, y }))), s, s === 'line' ? 2 : 9, WALL_COLORS[s]) })])) as Record<WallStyle, string>

type End = 'start' | 'goal'
type Kind = 'collect' | 'avoid'
const THINGS: Record<Kind, string[]> = { collect: ['⭐', '💎', '🍎', '🔑', '🍓', '🐚'], avoid: ['👻', '🐉', '🕷️', '🦈', '👾', '🐺'] }
type Shape = (typeof CLASSIC)[number][0] | ShapeId | 'own'
const isDrawing = (s: Shape): s is ShapeId => (SHAPE_IDS as string[]).includes(s)

function Slider(p: { label: string; value: number; min: number; max: number; step: number; show?: string; onChange: (v: number) => void }) {
  return (
    <label className="row">
      <span>{p.label}<b>{p.show}</b></span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(+e.target.value)} />
    </label>
  )
}
function Seg<V extends string>(p: { label: string; value: V | null; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <div className="row" role="group" aria-label={p.label}>
      <span>{p.label}</span>
      <div className="seg">{p.options.map(([v, text]) => <button key={v} className={v === p.value ? 'on' : ''} aria-pressed={v === p.value} onClick={() => p.onChange(v)}>{text}</button>)}</div>
    </div>
  )
}

export default function App() {
  const { lang, setLang, t } = useI18n()
  const [step, setStep] = useState<Step>('shape')
  const [shape, setShape] = useState<Shape>('cat')
  const [own, setOwn] = useState<ImageData | null>(null)
  const [cut, setCut] = useState({ tolerance: 40, gap: 0 })
  const [behind, setBehind] = useState(0)
  const [kind, setKind] = useState<CellKind>('square')
  const [across, setAcross] = useState(15)
  const [branching, setBranching] = useState(0.15)
  const [seed, setSeed] = useState(1)
  const [style, setStyle] = useState<WallStyle>('line')
  const [wall, setWall] = useState(0.8)
  const [color, setColor] = useState('#111827')
  const [pictures, setPictures] = useState<Record<End, Picture | null>>({ start: null, goal: null })
  const [markSize, setMarkSize] = useState(0.16)
  const [middle, setMiddle] = useState(true)
  // where the user dropped each end, as a fraction of the maze; null lets the app choose
  const [want, setWant] = useState<Record<End, Pt | null>>({ start: null, goal: null })
  const [things, setThings] = useState<Record<Kind, { picture: Picture | null; n: number }>>({ collect: { picture: null, n: 0 }, avoid: { picture: null, n: 0 } })
  const [spread, setSpread] = useState(1)
  const [moved, setMoved] = useState<{ base: unknown; cells: Record<string, number> }>({ base: null, cells: {} })
  const [painting, setPainting] = useState(false)
  const [page, setPage] = useState<Page>({ paper: 'a4', landscape: false, margin: 12, title: '', text: '' })
  const [withSolution, setWithSolution] = useState(true)
  const [solved, setSolved] = useState(false)
  const [status, setStatus] = useState('')

  // ---------- from the drawing to the sheet ----------
  const source = useMemo(() => (shape === 'own' ? own : isDrawing(shape) ? drawn((g) => drawShape(g, shape)) : null), [shape, own])
  const mask = useMemo(() => source && silhouette(source, cut.tolerance, cut.gap), [source, cut])
  const seen = behind > 0
  const back = useMemo(() => (seen && source && mask ? { picture: cutout(source, mask.on), box: bounds(mask) } : null), [source, mask, seen])
  const area = room(page)
  // the whole page is for the maze plus the pictures above and below it
  const ends = (pictures.start ? markSize : 0.05) + (pictures.goal ? markSize : 0.05)
  const ratio = shape !== 'page' ? 1 : area.w / (area.h / (1 + ends) >= area.w ? area.h / (1 + ends) : area.h - ends * area.w)
  const grid = useMemo(() => {
    if (shape === 'round') return rings(Math.max(2, Math.round(across / 2.36))) // the middle room takes the rest
    if (shape === 'page' || shape === 'squareShape') return tiles(kind, { w: 100 * ratio, h: 100 }, across)
    return mask && tiles(kind, mask, across)
  }, [shape, mask, kind, across, ratio])
  const enough = !!grid && grid.cells.length >= 4
  const links = useMemo(() => (enough ? carve(grid, branching, seed) : null), [grid, enough, branching, seed])
  const inMiddle = shape === 'round' && middle

  const base = useMemo(() => {
    if (!grid || !links) return null
    const box = extent(grid), span = Math.max(box.w, box.h)
    const radius = (end: End) => (pictures[end] ? (span * markSize) / 2 : Math.max(grid.path * 0.7, span * 0.022))
    const r = { start: radius('start'), goal: inMiddle ? Math.hypot(...Object.values(grid.cells[0].sides[0].pts[0])) * 0.85 : radius('goal') }
    // on a whole page the ends go in opposite corners, which leaves the most room
    const corner = shape === 'page' ? { start: { x: r.start / span, y: -r.start / span }, goal: { x: (box.w - r.goal) / span, y: (box.h + r.goal) / span } } : null
    const real = (p: Pt | null | undefined) => (p ? { x: box.x + p.x * span, y: box.y + p.y * span } : null)
    const ends = place(grid, links, r, { start: real(want.start ?? corner?.start), goal: real(want.goal ?? corner?.goal) }, inMiddle)
    return { grid, links, ends, r, ...pictures }
  }, [grid, links, shape, pictures, markSize, want, inMiddle])
  const { collect, avoid } = things
  const spots = useMemo(() => base && scatter(base.grid, base.links, base.ends, collect.picture ? collect.n : 0, avoid.picture ? avoid.n : 0, spread), [base, collect, avoid, spread])
  // what was dragged by hand only counts while the rest stays the same
  const placed = useMemo(() => (['collect', 'avoid'] as Kind[]).flatMap((kind) => (spots?.[kind] ?? []).map((cell, i) => ({ kind, id: `${kind}${i}`, cell: (moved.base === spots ? moved.cells[`${kind}${i}`] : null) ?? cell, picture: things[kind].picture! }))), [spots, moved, things])
  const blocked = useMemo(() => { const way = base && new Set(route(base.grid, base.links, base.ends)); return placed.some((p) => p.kind === 'avoid' && way?.has(p.cell)) }, [base, placed])
  const design = useMemo((): Design | null => base && { ...base, back: back && { ...back, opacity: behind }, things: placed, style, wall, color, page }, [base, back, behind, placed, style, wall, color, page])
  const sheet = useMemo(() => design && layout(design, solved), [design, solved])
  const svg = useMemo(() => sheet && toSvg(sheet), [sheet])
  const pathMm = sheet?.free ?? 0

  // ---------- changes ----------
  const go = (s: Step) => { setStep(s); setPainting(false); scrollTo(0, 0) }
  const pick = (s: Shape, drawing = own) => {
    setShape(s)
    setCut({ tolerance: 40, gap: s === 'own' && drawing ? guessGap(drawing, 40) : 0 })
    setWant({ start: null, goal: null })
  }
  const openDrawing = async (f?: File) => {
    if (!f) return
    try { const d = await fromFile(f, 1000); setOwn(d); pick('own', d); setStatus('') } catch { setStatus(t('readErr')) }
  }
  const setPicture = (end: End, p: Picture | null) => setPictures((x) => ({ ...x, [end]: p }))
  const openPicture = async (end: End, f?: File) => {
    if (!f) return
    try { setPicture(end, trim(await fromFile(f, 800))); setStatus('') } catch { setStatus(t('readErr')) }
  }
  const openThing = async (kind: Kind, f?: File) => {
    if (!f) return
    try { setThing(kind, trim(await fromFile(f, 400))); setStatus('') } catch { setStatus(t('readErr')) }
  }
  const setThing = (kind: Kind, picture: Picture) => setThings((x) => ({ ...x, [kind]: { picture, n: x[kind].n || 5 } }))
  const moveEnd = (end: End) => (p: Pt) => {
    const box = extent(grid!), span = Math.max(box.w, box.h)
    setWant((w) => ({ ...w, [end]: { x: (p.x - box.x) / span, y: (p.y - box.y) / span } }))
  }
  const moveThing = (id: string) => (p: Pt) => {
    const far = (i: number) => Math.hypot(grid!.cells[i].c.x - p.x, grid!.cells[i].c.y - p.y)
    const cell = grid!.cells.reduce((best, _, i) => (far(i) < far(best) ? i : best), 0)
    if (cell === grid!.centre || placed.some((o) => o.cell === cell)) return
    setMoved((m) => ({ base: spots, cells: { ...(m.base === spots ? m.cells : {}), [id]: cell } }))
  }
  /** Something on the sheet that can be dragged; `onMove` gets the place in maze units. */
  const handle = (key: string, title: string, m: Mark, least: number, onMove: (p: Pt) => void) => (
    <div key={key} className={step === 'ends' ? 'handle shown' : 'handle'} title={title}
      style={{ left: `${(m.x / sheet!.w) * 100}%`, top: `${(m.y / sheet!.h) * 100}%`, width: `${(Math.max(m.r * 2, least) / sheet!.w) * 100}%` }}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        const r = e.currentTarget.parentElement!.getBoundingClientRect()
        onMove({ x: (((e.clientX - r.left) / r.width) * sheet!.w - sheet!.dx) / sheet!.scale, y: (((e.clientY - r.top) / r.height) * sheet!.h - sheet!.dy) / sheet!.scale })
      }} />
  )
  const painted = (d: ImageData, colours: boolean) => {
    setOwn(d)
    pick('own', d)
    if (colours && !behind) setBehind(0.6) // what was painted in colour is meant to be seen
    setPainting(false)
  }

  const save = async (type: 'pdf' | 'png' | 'svg') => {
    if (!design) return
    const name = page.title.trim().replace(/[^\p{L}\p{N}-]+/gu, ' ').trim().replaceAll(' ', '_') || 'maze'
    const sheets = [layout(design, false), ...(withSolution ? [layout(design, true)] : [])]
    setStatus(t('working'))
    try {
      if (type === 'pdf') await exportPdf(sheets, name)
      else for (const [i, s] of sheets.entries()) await (type === 'png' ? exportPng : exportSvg)(s, i ? `${name}-solution` : name)
      track(`export_${type}`, { shape, across, walls: style })
      setStatus('')
    } catch {
      setStatus(t('exportErr'))
    }
  }

  const next = STEPS[STEPS.findIndex(([s]) => s === step) + 1]
  const problem = !grid ? t('noShape') : !enough ? t('tooFew') : ''

  return (
    <div className="app">
      <header>
        <strong className="logo"><img src="/logo.svg" alt="" width="30" height="30" />Mazelets</strong>
        <nav>{STEPS.map(([s, key]) => <button key={s} className={step === s ? 'on' : ''} aria-current={step === s ? 'step' : undefined} onClick={() => go(s)}>{t(key)}</button>)}</nav>
        <span className="spacer" />
        <button className={step === 'more' ? 'on' : ''} onClick={() => go('more')}>{t('moreTab')}</button>
        <select className="lang" aria-label={t('language')} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
          {(Object.keys(LANGS) as Lang[]).map((l) => <option key={l} value={l}>{LANGS[l]}</option>)}
        </select>
      </header>

      {step === 'more' && <main className="others"><More here="mazelets" lang={lang} place="home" /></main>}
      <div className="body" hidden={step === 'more'}>
        <aside>
          {step === 'shape' && (
            <>
              <h1 className="hint">{t('tagline')}</h1>
              <label className="drop">
                <b>{t('upload')}</b><span>{t('uploadSub')}</span>
                <input type="file" accept="image/*" onChange={(e) => { void openDrawing(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              <button onClick={() => { setPainting(true); scrollTo(0, 0) }}>🖌️ {t('paint')}</button>
              {shape === 'own' && (
                <>
                  <Slider label={t('tolerance')} value={cut.tolerance} min={5} max={160} step={5} onChange={(tolerance) => setCut({ ...cut, tolerance })} />
                  <Slider label={t('gap')} value={cut.gap} min={0} max={24} step={1} onChange={(gap) => setCut({ ...cut, gap })} />
                  <p className="hint">{t('ownHint')}</p>
                </>
              )}
              {source && <Slider label={t('backdrop')} value={behind} min={0} max={1} step={0.05} show={`${Math.round(behind * 100)}%`} onChange={setBehind} />}
              <h2>{t('drawings')}</h2>
              <div className="tiles">
                {own && <button className={shape === 'own' ? 'on' : ''} aria-pressed={shape === 'own'} onClick={() => pick('own')}><span className="mine">＋</span>{t('picture')}</button>}
                {SHAPE_IDS.map((id) => <button key={id} className={shape === id ? 'on' : ''} aria-pressed={shape === id} onClick={() => pick(id)}><img src={PREVIEWS[id]} alt="" />{t(id)}</button>)}
              </div>
              <h2>{t('classic')}</h2>
              <div className="tiles">
                {CLASSIC.map(([id, d]) => <button key={id} className={shape === id ? 'on' : ''} aria-pressed={shape === id} onClick={() => pick(id)}><svg viewBox="0 0 48 48"><path d={d} /></svg>{t(id)}</button>)}
              </div>
              <p className="hint">{t('privacy')}</p>
            </>
          )}

          {step === 'level' && (
            <>
              <Seg label={t('level')} value={LEVELS.find(([, n]) => n === across)?.[0] ?? null} options={LEVELS.map(([k]) => [k, t(k)])} onChange={(k) => setAcross(LEVELS.find(([l]) => l === k)![1])} />
              <Slider label={t('size')} value={across} min={5} max={70} step={1} show={String(across)} onChange={setAcross} />
              {pathMm > 0 && <p className={pathMm < 2.5 ? 'err' : 'hint'}>{t('pathMm', { mm: pathMm.toLocaleString(lang, { maximumFractionDigits: 1 }) })}{pathMm < 2.5 && ` ${t('pathThin')}`}</p>}
              <Slider label={t('branching')} value={branching} min={0} max={1} step={0.05} show={t(branching < 0.5 ? 'few' : 'many')} onChange={setBranching} />
              {shape !== 'round' && <Seg label={t('cells')} value={kind} options={[['square', t('cellSquare')], ['hex', t('cellHex')], ['triangle', t('cellTriangle')]]} onChange={setKind} />}
              <div className="row" role="group" aria-label={t('style')}>
                <span>{t('style')}</span>
                <div className="tiles">
                  {WALL_STYLES.map((s) => <button key={s} className={style === s ? 'on' : ''} aria-pressed={style === s} onClick={() => { setStyle(s); setColor(WALL_COLORS[s]) }}><span className="sample" dangerouslySetInnerHTML={{ __html: SAMPLES[s] }} />{t(s)}</button>)}
                </div>
              </div>
              <Slider label={t('wall')} value={wall} min={0.2} max={3} step={0.1} show={`${(sheet?.wall ?? wall).toLocaleString(lang, { maximumFractionDigits: 1 })} mm`} onChange={setWall} />
              <label className="check"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} />{t('color')}</label>
            </>
          )}

          {step === 'ends' && (
            <>
              <div className="row" role="group" aria-label={t('pairs')}>
                <span>{t('pairs')}</span>
                <div className="pairs">{PAIRS.map(([a, b]) => <button key={a} onClick={() => setPictures({ start: fromText(a), goal: fromText(b) })}>{a} {b}</button>)}</div>
              </div>
              {(['start', 'goal'] as End[]).map((end) => (
                <fieldset key={end}>
                  <legend>{t(end)}</legend>
                  {pictures[end] ? <img src={pictures[end].url} alt="" /> : <span className="none">{end === 'goal' && inMiddle ? '★' : '→'}</span>}
                  <input type="text" maxLength={12} placeholder={t('emoji')} aria-label={`${t(end)}: ${t('emoji')}`} onChange={(e) => { const v = e.target.value.trim(); if (v) setPicture(end, fromText(v)) }} />
                  <label className="btn">{t('picture')}<input type="file" accept="image/*" onChange={(e) => { void openPicture(end, e.target.files?.[0]); e.target.value = '' }} /></label>
                  <button disabled={!pictures[end]} onClick={() => setPicture(end, null)}>{t(end === 'goal' && inMiddle ? 'star2' : 'arrow')}</button>
                </fieldset>
              ))}
              {(pictures.start || pictures.goal) && <Slider label={t('markSize')} value={markSize} min={0.06} max={0.35} step={0.01} onChange={setMarkSize} />}
              {shape === 'round' && <label className="check"><input type="checkbox" checked={middle} onChange={(e) => setMiddle(e.target.checked)} />{t('middle')}</label>}
              <p className="hint">{t('dragHint')}</p>
              {(want.start || want.goal) && <button onClick={() => setWant({ start: null, goal: null })}>{t('auto')}</button>}
              {(['collect', 'avoid'] as Kind[]).map((kind) => (
                <fieldset key={kind} className="things">
                  <legend>{t(kind)}</legend>
                  <div className="pairs">{THINGS[kind].map((e) => <button key={e} onClick={() => setThing(kind, fromText(e))}>{e}</button>)}</div>
                  <input type="text" maxLength={12} placeholder={t('emoji')} aria-label={`${t(kind)}: ${t('emoji')}`} onChange={(e) => { const v = e.target.value.trim(); if (v) setThing(kind, fromText(v)) }} />
                  <label className="btn">{t('picture')}<input type="file" accept="image/*" onChange={(e) => { void openThing(kind, e.target.files?.[0]); e.target.value = '' }} /></label>
                  {things[kind].picture && <Slider label={t('howMany')} value={things[kind].n} min={0} max={20} step={1} show={String(things[kind].n)} onChange={(n) => setThings({ ...things, [kind]: { ...things[kind], n } })} />}
                </fieldset>
              ))}
              {blocked && <p className="err" role="alert">{t('blocked')}</p>}
              <p className="hint">{t('thingsHint')}</p>
              {placed.length > 0 && <button onClick={() => setSpread((s) => s + 1)}>{t('spread')}</button>}
            </>
          )}

          {step === 'print' && (
            <>
              <label className="row"><span>{t('title')}</span><input type="text" value={page.title} maxLength={60} onChange={(e) => setPage({ ...page, title: e.target.value })} /></label>
              <label className="row"><span>{t('text')}</span><input type="text" value={page.text} maxLength={100} placeholder={t('textEg')} onChange={(e) => setPage({ ...page, text: e.target.value })} /></label>
              <label className="row"><span>{t('paper')}</span>
                <select value={page.paper} onChange={(e) => setPage({ ...page, paper: e.target.value as Paper })}>
                  {(Object.keys(PAPERS) as Paper[]).map((p) => <option key={p} value={p}>{t(p)}</option>)}
                </select>
              </label>
              {page.paper !== 'square' && <Seg label={t('orientation')} value={page.landscape ? 'landscape' : 'portrait'} options={[['portrait', t('portrait')], ['landscape', t('landscape')]]} onChange={(v) => setPage({ ...page, landscape: v === 'landscape' })} />}
              <Slider label={t('margin')} value={page.margin} min={5} max={35} step={1} show={`${page.margin} mm`} onChange={(margin) => setPage({ ...page, margin })} />
              <label className="check"><input type="checkbox" checked={withSolution} onChange={(e) => setWithSolution(e.target.checked)} />{t('withSolution')}</label>
              {withSolution && <p className="hint">{t('solutionHint')}</p>}
              <button className="primary" disabled={!design} onClick={() => void save('pdf')}>{t('pdf')}</button>
              <div className="btns">
                <button disabled={!design} onClick={() => void save('png')}>{t('png')}</button>
                <button disabled={!design} onClick={() => void save('svg')}>{t('svg')}</button>
              </div>
            </>
          )}

          {status && <p className="busy" role="status">{status}</p>}
          {next && <button className="primary" onClick={() => go(next[0])}>{t('next')}: {t(next[1])} →</button>}
        </aside>

        <main className="work" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void openDrawing(e.dataTransfer.files[0]) }}>
          {painting ? <Painter t={t} from={source} onCancel={() => setPainting(false)} onDone={painted} /> : (
            <>
              <div className="bar">
                <button disabled={!design} onClick={() => setSeed((s) => s + 1)}>↻ {t('again')}</button>
                <label className="check"><input type="checkbox" checked={solved} onChange={(e) => setSolved(e.target.checked)} />{t('showSolution')}</label>
              </div>
              {problem && <p className="problem" role="alert">{problem}</p>}
              {sheet && svg && (
                <div className="paper" style={{ aspectRatio: `${sheet.w} / ${sheet.h}`, '--ratio': sheet.w / sheet.h } as React.CSSProperties}>
                  <div className="ink" dangerouslySetInnerHTML={{ __html: svg }} />
                  {/* at least 9 mm, big enough for a finger */}
                  {handle('start', t('start'), sheet.marks.start, 9, moveEnd('start'))}
                  {!inMiddle && handle('goal', t('goal'), sheet.marks.goal, 9, moveEnd('goal'))}
                  {placed.map((p, i) => handle(p.id, t(p.kind), sheet.things[i], 0, moveThing(p.id)))}
                </div>
              )}
            </>
          )}
        </main>
      </div>
      <footer>
        <small><a href="https://ko-fi.com/marabunta" target="_blank" rel="noopener noreferrer"
          onClick={() => track('kofi_click', { project: 'mazelets', link_url: 'https://ko-fi.com/marabunta' })}>{t('kofiText')}</a> · <a href="https://marabunta-labs.vercel.app">Marabunta Labs</a> · <a href="/privacy.html">{t('privacyLink')}</a></small>
      </footer>
    </div>
  )
}
