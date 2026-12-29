/** Ready-made drawings, on an 800 × 800 sheet. Only their closed outline matters for the maze. */
type G = CanvasRenderingContext2D

const dot = (g: G, x: number, y: number, r: number, fill = true) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (fill) g.fill(); else g.stroke() }
const line = (g: G, d: string) => g.stroke(new Path2D(d))
const spikes = (n: number, big: number, small: number, y: number) => {
  const p = Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2, r = i % 2 ? small : big; return `${400 + Math.cos(a) * r} ${y + Math.sin(a) * r}` })
  return `M${p.join('L')}Z`
}

const SHAPES = {
  heart: (g: G) => line(g, 'M400 710C80 480 60 160 260 130C340 118 390 170 400 220C410 170 460 118 540 130C740 160 720 480 400 710Z'),
  star: (g: G) => {
    line(g, spikes(5, 370, 195, 430))
    dot(g, 340, 410, 14); dot(g, 460, 410, 14)
    line(g, 'M340 470Q400 530 460 470')
  },
  cat: (g: G) => {
    line(g, 'M170 340L150 90L330 210Q400 195 470 210L650 90L630 340C710 440 690 620 570 690C480 735 320 735 230 690C110 620 90 440 170 340Z')
    dot(g, 300, 420, 26); dot(g, 500, 420, 26)
    line(g, 'M370 510L430 510L400 545ZM400 545V580M335 600Q380 620 400 580Q420 620 465 600')
    line(g, 'M250 540L130 515M250 575L130 585M550 540L670 515M550 575L670 585')
  },
  fish: (g: G) => {
    line(g, 'M70 420C160 230 400 190 570 350L730 220Q690 420 730 620L570 490C400 650 160 610 70 420Z')
    dot(g, 215, 370, 20)
    line(g, 'M320 300Q390 420 320 540M400 330Q450 420 400 510M480 350Q515 420 480 490M105 440Q150 460 180 440')
  },
  butterfly: (g: G) => {
    line(g, 'M400 260C460 60 740 60 730 260C725 380 620 420 520 420C650 430 690 560 610 660C520 740 430 640 400 540C370 640 280 740 190 660C110 560 150 430 280 420C180 420 75 380 70 260C60 60 340 60 400 260Z')
    dot(g, 590, 240, 55, false); dot(g, 210, 240, 55, false); dot(g, 545, 560, 38, false); dot(g, 255, 560, 38, false)
    line(g, 'M400 260V540')
  },
  rocket: (g: G) => {
    line(g, 'M400 50C540 160 560 330 540 470L670 640L520 620L480 740L400 660L320 740L280 620L130 640L260 470C240 330 260 160 400 50Z')
    dot(g, 400, 300, 62, false); dot(g, 400, 300, 42, false)
    line(g, 'M255 470Q400 510 545 470M280 620Q400 650 520 620')
  },
  dino: (g: G) => {
    line(g, 'M95 210C90 120 170 80 245 105C330 135 345 230 335 330C420 300 530 310 600 370C660 420 690 500 760 520C700 590 640 570 610 540L605 700H495V600Q430 620 370 600V700H260L250 570C190 480 220 380 205 285C150 300 100 270 95 210Z')
    dot(g, 185, 175, 14)
    line(g, 'M100 235Q140 250 175 235')
    dot(g, 420, 420, 26, false); dot(g, 510, 400, 20, false); dot(g, 500, 480, 24, false); dot(g, 350, 480, 18, false)
  },
  tree: (g: G) => {
    line(g, 'M400 50L560 260H490L630 440H550L710 640H460V750H340V640H90L250 440H170L310 260H240Z')
    dot(g, 400, 200, 16); dot(g, 340, 370, 16); dot(g, 470, 390, 16); dot(g, 260, 570, 16); dot(g, 410, 530, 16); dot(g, 560, 575, 16)
  },
  house: (g: G) => {
    line(g, 'M400 80L540 200V130H630V278L750 380H670V720H130V380H50Z')
    line(g, 'M130 380H670M345 720V520H455V720M200 450H290V540H200ZM510 450H600V540H510Z')
    dot(g, 435, 625, 8)
  },
}

export type ShapeId = keyof typeof SHAPES
export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[]

export function drawShape(g: G, id: ShapeId) {
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 800, 800)
  g.strokeStyle = g.fillStyle = '#111827'
  g.lineWidth = 10
  g.lineCap = g.lineJoin = 'round'
  SHAPES[id](g)
}
