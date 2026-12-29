import { loadImage } from './images.ts'
import { toSvg, type Sheet } from './sheet.ts'

export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

const px = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi)

export const exportSvg = (s: Sheet, name: string) => download(new Blob([toSvg(s)], { type: 'image/svg+xml' }), `${name}.svg`)

/** 300 dpi, what printers ask for. */
export async function exportPng(s: Sheet, name: string) {
  const url = URL.createObjectURL(new Blob([toSvg(s)], { type: 'image/svg+xml' }))
  try {
    const img = await loadImage(url)
    const c = Object.assign(document.createElement('canvas'), { width: px(s.w, 300), height: px(s.h, 300) })
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    download(await new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('png'))), 'image/png')), `${name}.png`)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** One sheet per page. Walls stay as lines, so they print sharp at any size. */
export async function exportPdf(sheets: Sheet[], name: string) {
  const { jsPDF } = await import('jspdf')
  const side = (s: Sheet) => (s.w > s.h ? 'landscape' : 'portrait')
  const pdf = new jsPDF({ unit: 'mm', format: [sheets[0].w, sheets[0].h], orientation: side(sheets[0]), compress: true })
  sheets.forEach((s, page) => {
    if (page) pdf.addPage([s.w, s.h], side(s))
    pdf.setLineCap('round').setLineJoin('round')
    for (const i of s.items) {
      if (i.t === 'lines') {
        pdf.setDrawColor(i.color).setLineWidth(i.width)
        for (const p of i.paths) pdf.lines(p.slice(1).map((q, k) => [q.x - p[k].x, q.y - p[k].y]), p[0].x, p[0].y)
      } else if (i.t === 'fill') {
        pdf.setFillColor(i.color)
        for (const p of i.paths) pdf.lines(p.slice(1).map((q, k) => [q.x - p[k].x, q.y - p[k].y]), p[0].x, p[0].y, [1, 1], 'F', true)
      } else if (i.t === 'image') {
        pdf.saveGraphicsState().setGState(pdf.GState({ opacity: i.opacity }))
        pdf.addImage(i.url, 'PNG', i.x, i.y, i.w, i.h, undefined, 'FAST')
        pdf.restoreGraphicsState()
      } else {
        // as a picture, because the PDF built-in fonts lack emojis and many alphabets
        const c = document.createElement('canvas'), g = c.getContext('2d')!, k = 24 // pixels per mm
        const font = `${i.bold ? '700 ' : ''}${i.size * k}px Arial, Helvetica, sans-serif`
        g.font = font
        c.width = Math.ceil(g.measureText(i.text).width) + 8
        c.height = Math.ceil(i.size * k * 1.5)
        g.font = font
        g.textBaseline = 'middle'
        g.fillStyle = '#111827'
        g.fillText(i.text, 4, c.height / 2)
        pdf.addImage(c.toDataURL('image/png'), 'PNG', i.x - c.width / k / 2, i.y - c.height / k / 2, c.width / k, c.height / k, undefined, 'FAST')
      }
    }
  })
  pdf.save(`${name}.pdf`)
}
