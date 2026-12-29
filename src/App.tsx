import { useMemo, useState } from 'react'
import { LANGS, useI18n, type Key, type Lang } from './i18n'
import { exportPdf, exportPng, exportSvg } from './lib/export'
import { extent, rings, tiles, type CellKind, type Pt } from './lib/grid'
import { cutout, drawn, fromFile, fromText, trim, type Picture } from './lib/images'
import { guessGap, silhouette } from './lib/mask'
import { carve, place } from './lib/maze'
import { drawShape, SHAPE_IDS, type ShapeId } from './lib/shapes'
import { layout, PAPERS, room, toSvg, type Design, type Page, type Paper } from './lib/sheet'
import { track } from './lib/track'

type Step = 'shape' | 'level' | 'ends' | 'print'
const STEPS: [Step, Key][] = [['shape', 'stepShape'], ['level', 'stepLevel'], ['ends', 'stepEnds'], ['print', 'stepPrint']]
const CLASSIC: ['page' | 'squareShape' | 'round', string][] = [['page', 'M8 4h32v40H8z'], ['squareShape', 'M6 6h36v36H6z'], ['round', 'M24 5a19 19 0 1 0 .01 0z']]
const LEVELS: [Key, number][] = [['easy', 8], ['medium', 15], ['hard', 26], ['expert', 42]]
const PAIRS = [['🐰', '🥕'], ['🐭', '🧀'], ['🐶', '🦴'], ['🐵', '🍌'], ['🐝', '🌻'], ['🐧', '🐟'], ['🚀', '🌍'], ['🐿️', '🌰']]
const PREVIEWS = Object.fromEntries(SHAPE_IDS.map((id) => [id, cutout(drawn((g) => drawShape(g, id))).url])) as Record<ShapeId, string>

type End = 'start' | 'goal'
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
  const [wall, setWall] = useState(0.8)
  const [color, setColor] = useState('#111827')
  const [pictures, setPictures] = useState<Record<End, Picture | null>>({ start: null, goal: null })
  const [markSize, setMarkSize] = useState(0.16)
  const [middle, setMiddle] = useState(true)
  // where the user dropped each end, as a fraction of the maze; null lets the app choose
  const [want, setWant] = useState<Record<End, Pt | null>>({ start: null, goal: null })
  const [page, setPage] = useState<Page>({ paper: 'a4', landscape: false, margin: 12, title: '', text: '' })
  const [withSolution, setWithSolution] = useState(true)
  const [solved, setSolved] = useState(false)
  const [status, setStatus] = useState('')

  // ---------- from the drawing to the sheet ----------
  const source = useMemo(() => (shape === 'own' ? own : isDrawing(shape) ? drawn((g) => drawShape(g, shape)) : null), [shape, own])
  const mask = useMemo(() => source && silhouette(source, cut.tolerance, cut.gap), [source, cut])
  const seen = behind > 0
  const back = useMemo(() => (seen && source && mask ? cutout(source, mask.on) : null), [source, mask, seen])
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

  const design = useMemo((): Design | null => {
    if (!grid || !links) return null
    const box = extent(grid), span = Math.max(box.w, box.h)
    const radius = (end: End) => (pictures[end] ? (span * markSize) / 2 : Math.max(grid.path * 0.7, span * 0.022))
    const r = { start: radius('start'), goal: inMiddle ? Math.hypot(...Object.values(grid.cells[0].sides[0].pts[0])) * 0.85 : radius('goal') }
    // on a whole page the ends go in opposite corners, which leaves the most room
    const corner = shape === 'page' ? { start: { x: r.start / span, y: -r.start / span }, goal: { x: (box.w - r.goal) / span, y: (box.h + r.goal) / span } } : null
    const real = (p: Pt | null | undefined) => (p ? { x: box.x + p.x * span, y: box.y + p.y * span } : null)
    const ends = place(grid, links, r, { start: real(want.start ?? corner?.start), goal: real(want.goal ?? corner?.goal) }, inMiddle)
    return { grid, links, ends, r, ...pictures, back: back && { picture: back, opacity: behind }, wall, color, page }
  }, [grid, links, shape, pictures, markSize, want, inMiddle, back, behind, wall, color, page])
  const sheet = useMemo(() => design && layout(design, solved), [design, solved])
  const svg = useMemo(() => sheet && toSvg(sheet), [sheet])
  const pathMm = sheet && grid ? grid.path * sheet.scale : 0

  // ---------- changes ----------
  const go = (s: Step) => { setStep(s); scrollTo(0, 0) }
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
  const drag = (end: End) => (e: React.PointerEvent<HTMLElement>) => {
    if (!sheet || !grid || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = e.currentTarget.parentElement!.getBoundingClientRect(), box = extent(grid), span = Math.max(box.w, box.h)
    const x = (((e.clientX - r.left) / r.width) * sheet.w - sheet.dx) / sheet.scale, y = (((e.clientY - r.top) / r.height) * sheet.h - sheet.dy) / sheet.scale
    setWant((w) => ({ ...w, [end]: { x: (x - box.x) / span, y: (y - box.y) / span } }))
  }

  const save = async (type: 'pdf' | 'png' | 'svg') => {
    if (!design) return
    const name = page.title.trim().replace(/[^\p{L}\p{N}-]+/gu, ' ').trim().replaceAll(' ', '_') || 'maze'
    const sheets = [layout(design, false), ...(withSolution ? [layout(design, true)] : [])]
    setStatus(t('working'))
    try {
      if (type === 'pdf') await exportPdf(sheets, name)
      else for (const [i, s] of sheets.entries()) await (type === 'png' ? exportPng : exportSvg)(s, i ? `${name}-solution` : name)
      track(`export_${type}`, { shape, across })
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
        <select className="lang" aria-label={t('language')} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
          {(Object.keys(LANGS) as Lang[]).map((l) => <option key={l} value={l}>{LANGS[l]}</option>)}
        </select>
      </header>

      <div className="body">
        <aside>
          {step === 'shape' && (
            <>
              <h1 className="hint">{t('tagline')}</h1>
              <label className="drop">
                <b>{t('upload')}</b><span>{t('uploadSub')}</span>
                <input type="file" accept="image/*" onChange={(e) => { void openDrawing(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {shape === 'own' && (
                <>
                  <Slider label={t('tolerance')} value={cut.tolerance} min={5} max={160} step={5} onChange={(tolerance) => setCut({ ...cut, tolerance })} />
                  <Slider label={t('gap')} value={cut.gap} min={0} max={24} step={1} onChange={(gap) => setCut({ ...cut, gap })} />
                  <p className="hint">{t('ownHint')}</p>
                </>
              )}
              {source && <Slider label={t('backdrop')} value={behind} min={0} max={0.6} step={0.05} show={`${Math.round(behind * 100)}%`} onChange={setBehind} />}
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
              <Slider label={t('wall')} value={wall} min={0.2} max={3} step={0.1} show={`${wall.toLocaleString(lang)} mm`} onChange={setWall} />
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
          <footer>
            <small><a href="https://ko-fi.com/marabunta" target="_blank" rel="noopener noreferrer"
              onClick={() => track('kofi_click', { project: 'mazelets', link_url: 'https://ko-fi.com/marabunta' })}>{t('kofiText')}</a> · <a href="https://marabunta-labs.vercel.app">Marabunta Labs</a> · <a href="/privacy.html">{t('privacyLink')}</a></small>
          </footer>
        </aside>

        <main className="work" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void openDrawing(e.dataTransfer.files[0]) }}>
          <div className="bar">
            <button disabled={!design} onClick={() => setSeed((s) => s + 1)}>↻ {t('again')}</button>
            <label className="check"><input type="checkbox" checked={solved} onChange={(e) => setSolved(e.target.checked)} />{t('showSolution')}</label>
          </div>
          {problem && <p className="problem" role="alert">{problem}</p>}
          {sheet && svg && (
            <div className="paper" style={{ aspectRatio: `${sheet.w} / ${sheet.h}`, '--ratio': sheet.w / sheet.h } as React.CSSProperties}>
              <div className="ink" dangerouslySetInnerHTML={{ __html: svg }} />
              {(['start', 'goal'] as End[]).filter((end) => end === 'start' || !inMiddle).map((end) => {
                const m = sheet.marks[end], d = Math.max(m.r * 2, 9) // big enough for a finger
                return <div key={end} className={step === 'ends' ? 'handle shown' : 'handle'} title={t(end)}
                  style={{ left: `${(m.x / sheet.w) * 100}%`, top: `${(m.y / sheet.h) * 100}%`, width: `${(d / sheet.w) * 100}%` }}
                  onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={drag(end)} />
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
