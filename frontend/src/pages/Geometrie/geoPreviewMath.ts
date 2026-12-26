// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Config } from './typesGeo'
import { resolveTikzColor } from '../../utils/tikzColor'

export type Pt = [number, number]

export interface GeoSolvedResult {
  coords: { A: Pt; B: Pt; C: Pt; D?: Pt }
  sides: { a: number; b: number; c: number; d?: number }
  angles: { alpha: number; beta: number; gamma: number; delta?: number }
  diagonals?: { e: number; f: number }
  area: number
  perimeter: number
}

export type GeoSolveOutcome =
  | { ok: true; result: GeoSolvedResult }
  | { ok: false; error: string }

export interface GeoViewport {
  xmin: number
  xmax: number
  ymin: number
  ymax: number
  scale: number
  toSvg: (p: Pt) => Pt
}

export interface PythagorasSquare {
  name: 'a' | 'b' | 'c'
  corners: [Pt, Pt, Pt, Pt]
  center: Pt
  value: number
  stroke: string
  fill: string
  showValue: boolean
}

const EPS = 1e-9
const DEG = Math.PI / 180
const RAD = 180 / Math.PI

const dist = (p: Pt, q: Pt) => Math.hypot(q[0] - p[0], q[1] - p[1])
const mid = (p: Pt, q: Pt): Pt => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]

function polygonArea(pts: Pt[]): number {
  let area = 0
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length
    area += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1]
  }
  return Math.abs(area) / 2
}

function angleAtVertex(prev: Pt, vertex: Pt, next: Pt): number {
  const v1x = prev[0] - vertex[0]
  const v1y = prev[1] - vertex[1]
  const v2x = next[0] - vertex[0]
  const v2y = next[1] - vertex[1]
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (mag < 1e-12) return 0
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / mag))
  return Math.acos(cos) * RAD
}

const r4 = (v: number) => Math.round(v * 10000) / 10000
const r2 = (v: number) => Math.round(v * 100) / 100

// ---------------------------------------------------------------------------
// 1. Solver (mirrors backend/generators/geometrie.py)
// ---------------------------------------------------------------------------

export function solveTriangle(cfg: Config['construction']): GeoSolveOutcome {
  const A: Pt = [0, 0]
  const { mode } = cfg

  if (mode === 'SSS') {
    const { a, b, c } = cfg
    if (a <= 0 || b <= 0 || c <= 0 || a + b <= c || a + c <= b || b + c <= a) {
      return { ok: false, error: 'Dreiecksungleichung verletzt (Seiten zu kurz/lang).' }
    }
    const alpha = Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c))))
    const beta = Math.acos(Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c))))
    const B: Pt = [c, 0]
    const C: Pt = [b * Math.cos(alpha), b * Math.sin(alpha)]
    return {
      ok: true,
      result: {
        coords: { A, B, C },
        sides: { a, b, c },
        angles: { alpha: alpha * RAD, beta: beta * RAD, gamma: (Math.PI - alpha - beta) * RAD },
        area: r4(polygonArea([A, B, C])),
        perimeter: r4(a + b + c),
      },
    }
  }

  if (mode === 'SWS') {
    const { b, c, alpha: alphaDeg } = cfg
    if (b <= 0 || c <= 0 || alphaDeg <= 0 || alphaDeg >= 180) {
      return { ok: false, error: 'Ungültige SWS-Eingabe (Seiten > 0, 0° < α < 180°).' }
    }
    const alpha = alphaDeg * DEG
    const B: Pt = [c, 0]
    const C: Pt = [b * Math.cos(alpha), b * Math.sin(alpha)]
    const a = dist(B, C)
    const beta = Math.acos(Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c))))
    return {
      ok: true,
      result: {
        coords: { A, B, C },
        sides: { a, b, c },
        angles: { alpha: alphaDeg, beta: beta * RAD, gamma: (Math.PI - alpha - beta) * RAD },
        area: r4(polygonArea([A, B, C])),
        perimeter: r4(a + b + c),
      },
    }
  }

  if (mode === 'WSW') {
    const { c, alpha: alphaDeg, beta: betaDeg } = cfg
    if (c <= 0 || alphaDeg <= 0 || betaDeg <= 0 || alphaDeg + betaDeg >= 180) {
      return { ok: false, error: 'Winkelsumme ≥ 180° oder ungültige Seite c.' }
    }
    const gammaDeg = 180 - alphaDeg - betaDeg
    const sinG = Math.sin(gammaDeg * DEG)
    const a = (c * Math.sin(alphaDeg * DEG)) / sinG
    const b = (c * Math.sin(betaDeg * DEG)) / sinG
    const B: Pt = [c, 0]
    const C: Pt = [b * Math.cos(alphaDeg * DEG), b * Math.sin(alphaDeg * DEG)]
    return {
      ok: true,
      result: {
        coords: { A, B, C },
        sides: { a, b, c },
        angles: { alpha: alphaDeg, beta: betaDeg, gamma: gammaDeg },
        area: r4(polygonArea([A, B, C])),
        perimeter: r4(a + b + c),
      },
    }
  }

  if (mode === 'Right') {
    let a = cfg.a
    let b = cfg.b
    let c = cfg.c
    let alphaDeg = cfg.alpha

    if (cfg.right_mode === 'catheti') {
      if (a <= 0 || b <= 0) return { ok: false, error: 'Katheten a und b müssen größer als 0 sein.' }
      c = Math.hypot(a, b)
      alphaDeg = Math.atan2(a, b) * RAD
    } else if (cfg.right_mode === 'cathetus_hypotenuse') {
      if (a <= 0 || c <= 0) return { ok: false, error: 'Seiten a und c müssen größer als 0 sein.' }
      if (a >= c) return { ok: false, error: 'Kathete a muss kürzer als die Hypotenuse c sein.' }
      b = Math.sqrt(c * c - a * a)
      alphaDeg = Math.asin(a / c) * RAD
    } else if (cfg.right_mode === 'thales') {
      if (c <= 0) return { ok: false, error: 'Hypotenuse c muss größer als 0 sein.' }
      if (alphaDeg <= 0 || alphaDeg >= 90) {
        return { ok: false, error: 'Im rechtwinkligen Dreieck muss 0° < α < 90° gelten.' }
      }
      a = c * Math.sin(alphaDeg * DEG)
      b = c * Math.cos(alphaDeg * DEG)
    }

    const B: Pt = [c, 0]
    const C: Pt = [(b * b) / c, (a * b) / c]
    return {
      ok: true,
      result: {
        coords: { A, B, C },
        sides: { a, b, c },
        angles: { alpha: alphaDeg, beta: 90 - alphaDeg, gamma: 90 },
        area: r4(0.5 * a * b),
        perimeter: r4(a + b + c),
      },
    }
  }

  return { ok: false, error: 'Modus nicht implementiert.' }
}

export function solveQuadrilateral(cfg: Config['quad_construction']): GeoSolveOutcome {
  const A: Pt = [0, 0]
  const { mode } = cfg

  if (mode === 'Rectangle') {
    const { a, b } = cfg
    if (a <= 0 || b <= 0) return { ok: false, error: 'Seiten a und b müssen größer als 0 sein.' }
    const B: Pt = [a, 0]
    const C: Pt = [a, b]
    const D: Pt = [0, b]
    return {
      ok: true,
      result: {
        coords: { A, B, C, D },
        sides: { a, b, c: a, d: b },
        angles: { alpha: 90, beta: 90, gamma: 90, delta: 90 },
        area: r4(a * b),
        perimeter: r4(2 * (a + b)),
      },
    }
  }

  if (mode === 'Parallelogram' || mode === 'Rhombus') {
    const a = cfg.a
    const b = mode === 'Rhombus' ? cfg.a : cfg.b
    const alphaDeg = cfg.alpha
    if (a <= 0 || b <= 0 || alphaDeg <= 0 || alphaDeg >= 180) {
      return { ok: false, error: 'Ungültige Seitenlängen oder Winkel α.' }
    }
    const alpha = alphaDeg * DEG
    const Dx = b * Math.cos(alpha)
    const Dy = b * Math.sin(alpha)
    const B: Pt = [a, 0]
    const D: Pt = [Dx, Dy]
    const C: Pt = [Dx + a, Dy]
    return {
      ok: true,
      result: {
        coords: { A, B, C, D },
        sides: { a, b, c: a, d: b },
        angles: { alpha: alphaDeg, beta: 180 - alphaDeg, gamma: alphaDeg, delta: 180 - alphaDeg },
        area: r4(a * b * Math.sin(alpha)),
        perimeter: r4(2 * (a + b)),
      },
    }
  }

  if (mode === 'Trapezoid') {
    const { a, c, height: h, offset_c: offset } = cfg
    if (a <= 0 || c <= 0 || h <= 0) {
      return { ok: false, error: 'Seiten a, c und Höhe h müssen größer als 0 sein.' }
    }
    const B: Pt = [a, 0]
    const D: Pt = [offset, h]
    const C: Pt = [offset + c, h]
    const bLen = dist(B, C)
    const dLen = dist(D, A)
    return {
      ok: true,
      result: {
        coords: { A, B, C, D },
        sides: { a, b: bLen, c, d: dLen },
        angles: {
          alpha: r2(angleAtVertex(D, A, B)),
          beta: r2(angleAtVertex(A, B, C)),
          gamma: r2(angleAtVertex(B, C, D)),
          delta: r2(angleAtVertex(C, D, A)),
        },
        area: r4(polygonArea([A, B, C, D])),
        perimeter: r4(a + bLen + c + dLen),
      },
    }
  }

  if (mode === 'Kite') {
    const { a, b, alpha: alphaDeg } = cfg
    const half = (alphaDeg / 2) * DEG
    const inner = b * b - (a * Math.sin(half)) ** 2
    if (inner < 0) return { ok: false, error: 'Seite b ist zu kurz für den gegebenen Winkel α.' }
    const Bx = a * Math.cos(half)
    const By = a * Math.sin(half)
    const B: Pt = [Bx, -By]
    const D: Pt = [Bx, By]
    const C: Pt = [Bx + Math.sqrt(inner), 0]
    return {
      ok: true,
      result: {
        coords: { A, B, C, D },
        sides: { a, b, c: b, d: a },
        angles: {
          alpha: alphaDeg,
          beta: r2(angleAtVertex(A, B, C)),
          gamma: r2(angleAtVertex(B, C, D)),
          delta: r2(angleAtVertex(C, D, A)),
        },
        area: r4(polygonArea([A, B, C, D])),
        perimeter: r4(2 * (a + b)),
      },
    }
  }

  if (mode === 'FreeQuad') {
    const pA: Pt = [cfg.p_ax, cfg.p_ay]
    const pB: Pt = [cfg.p_bx, cfg.p_by]
    const pC: Pt = [cfg.p_cx, cfg.p_cy]
    const pD: Pt = [cfg.p_dx, cfg.p_dy]
    const aLen = dist(pA, pB)
    const bLen = dist(pB, pC)
    const cLen = dist(pC, pD)
    const dLen = dist(pD, pA)
    return {
      ok: true,
      result: {
        coords: { A: pA, B: pB, C: pC, D: pD },
        sides: { a: r4(aLen), b: r4(bLen), c: r4(cLen), d: r4(dLen) },
        angles: {
          alpha: r2(angleAtVertex(pD, pA, pB)),
          beta: r2(angleAtVertex(pA, pB, pC)),
          gamma: r2(angleAtVertex(pB, pC, pD)),
          delta: r2(angleAtVertex(pC, pD, pA)),
        },
        diagonals: { e: r4(dist(pA, pC)), f: r4(dist(pB, pD)) },
        area: r4(polygonArea([pA, pB, pC, pD])),
        perimeter: r4(aLen + bLen + cLen + dLen),
      },
    }
  }

  return { ok: false, error: 'Modus nicht implementiert.' }
}

export function solveGeometry(cfg: Config): GeoSolveOutcome {
  return cfg.shape === 'Triangle'
    ? solveTriangle(cfg.construction)
    : solveQuadrilateral(cfg.quad_construction)
}

// ---------------------------------------------------------------------------
// 2. Constructions (heights, medians, bisectors, circles, Pythagoras)
// ---------------------------------------------------------------------------

export function projectOntoLine(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const lenSq = dx * dx + dy * dy
  if (lenSq < EPS) return a
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq
  return [a[0] + t * dx, a[1] + t * dy]
}

export function computeCircumcircle(A: Pt, B: Pt, C: Pt): { center: Pt; radius: number } | null {
  const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]))
  if (Math.abs(d) < EPS) return null
  const a2 = A[0] * A[0] + A[1] * A[1]
  const b2 = B[0] * B[0] + B[1] * B[1]
  const c2 = C[0] * C[0] + C[1] * C[1]
  const Ux = (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d
  const Uy = (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d
  const center: Pt = [Ux, Uy]
  return { center, radius: dist(center, A) }
}

export function computeIncircle(
  A: Pt, B: Pt, C: Pt, sides: { a: number; b: number; c: number }, area: number
): { center: Pt; radius: number } | null {
  const peri = sides.a + sides.b + sides.c
  if (peri < EPS || area < EPS) return null
  const Ix = (sides.a * A[0] + sides.b * B[0] + sides.c * C[0]) / peri
  const Iy = (sides.a * A[1] + sides.b * B[1] + sides.c * C[1]) / peri
  return { center: [Ix, Iy], radius: area / (peri / 2) }
}

export function computeAngleBisectorFoot(w1: number, p1: Pt, w2: number, p2: Pt): Pt {
  const sum = w1 + w2
  if (sum < EPS) return mid(p1, p2)
  return [(w1 * p1[0] + w2 * p2[0]) / sum, (w1 * p1[1] + w2 * p2[1]) / sum]
}

export function computePythagorasSquares(
  res: GeoSolvedResult,
  showSides: { a: boolean; b: boolean; c: boolean }
): PythagorasSquare[] {
  const { A, B, C } = res.coords
  const specs: Array<['a' | 'b' | 'c', Pt, Pt, number, boolean, string, string]> = [
    ['a', B, C, res.sides.a, showSides.a, 'blue!70!black', 'blue!10'],
    ['b', C, A, res.sides.b, showSides.b, 'blue!70!black', 'blue!10'],
    ['c', A, B, res.sides.c, showSides.c, 'red!70!black', 'red!10'],
  ]
  return specs.map(([name, p, q, value, showValue, stroke, fill]) => {
    const nx = q[1] - p[1]
    const ny = p[0] - q[0]
    const p2: Pt = [p[0] + nx, p[1] + ny]
    const q2: Pt = [q[0] + nx, q[1] + ny]
    return {
      name,
      corners: [p, q, q2, p2],
      center: [(p[0] + q[0] + nx) / 2, (p[1] + q[1] + ny) / 2],
      value,
      stroke: resolveTikzColor(stroke, '#1d4ed8'),
      fill: resolveTikzColor(fill, '#dbeafe'),
      showValue,
    }
  })
}

export const midpoint = mid
export const distance = dist

// ---------------------------------------------------------------------------
// 3. Viewport & Rotation
// ---------------------------------------------------------------------------

export function rotatePoint(p: Pt, deg: number): Pt {
  if (!deg) return p
  const r = deg * DEG
  const c = Math.cos(r)
  const s = Math.sin(r)
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]
}

export function buildViewport(
  points: Pt[],
  svgW: number,
  svgH: number,
  pad = 40
): GeoViewport {
  let xmin = Infinity
  let xmax = -Infinity
  let ymin = Infinity
  let ymax = -Infinity
  for (const [x, y] of points) {
    if (x < xmin) xmin = x
    if (x > xmax) xmax = x
    if (y < ymin) ymin = y
    if (y > ymax) ymax = y
  }
  if (!Number.isFinite(xmin)) { xmin = -2; xmax = 2; ymin = -2; ymax = 2 }
  const margin = Math.max(0.6, Math.max(xmax - xmin, ymax - ymin) * 0.08)
  xmin -= margin; xmax += margin; ymin -= margin; ymax += margin
  const spanX = Math.max(0.1, xmax - xmin)
  const spanY = Math.max(0.1, ymax - ymin)
  const scale = Math.min((svgW - pad * 2) / spanX, (svgH - pad * 2) / spanY)
  const ox = (svgW - spanX * scale) / 2
  const oy = (svgH - spanY * scale) / 2
  return {
    xmin, xmax, ymin, ymax, scale,
    toSvg: ([x, y]: Pt): Pt => [ox + (x - xmin) * scale, oy + (ymax - y) * scale],
  }
}

// ---------------------------------------------------------------------------
// 4. Label & Style Formatting
// ---------------------------------------------------------------------------

const LATEX_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\\alpha/g, 'α'],
  [/\\beta/g, 'β'],
  [/\\gamma/g, 'γ'],
  [/\\delta/g, 'δ'],
  [/\\circ/g, '°'],
  [/\\text\{([^}]*)\}/g, '$1'],
  [/\^2/g, '²'],
  [/\\_/g, '_'],
]

export function formatGeoLabel(raw: string | undefined): string {
  if (!raw) return ''
  let s = raw.replace(/\$/g, '').trim()
  for (const [re, rep] of LATEX_REPLACEMENTS) s = s.replace(re, rep)
  return s.replace(/[{}]/g, '').trim()
}

export function formatAngleText(
  orig: string | undefined, value: number, showOrig: boolean, showVal: boolean
): string {
  const clean = formatGeoLabel(orig)
  if (!showVal) return showOrig ? clean : ''
  const valStr = `${value.toFixed(1)}°`
  return !showOrig || !clean ? valStr : `${clean} = ${valStr}`
}

export function mapTikzLineWidth(w: string | undefined): number {
  switch (w) {
    case 'ultra thin': return 0.6
    case 'very thin': return 0.9
    case 'thin': return 1.1
    case 'semithick': return 1.7
    case 'thick': return 2.4
    case 'very thick': return 3.4
    case 'ultra thick': return 4.4
    default: {
      const m = /^line\s+width\s*=\s*(\d+(?:\.\d+)?)\s*pt$/i.exec(w?.trim() ?? '')
      if (m) {
        const pt = parseFloat(m[1])
        if (Number.isFinite(pt) && pt > 0) return pt * 2.8
      }
      return 3.4
    }
  }
}

const KNOWN_LINE_WIDTHS = [
  'ultra thin',
  'very thin',
  'very thick',
  'ultra thick',
  'semithick',
  'thick',
  'thin',
]

const KNOWN_LINE_STYLES: Array<{ value: string; dasharray?: string }> = [
  { value: 'densely dashed', dasharray: '3 2' },
  { value: 'loosely dashed', dasharray: '7 5' },
  { value: 'dashdotted', dasharray: '6 2 2 2' },
  { value: 'dashed', dasharray: '6 4' },
  { value: 'dotted', dasharray: '2 4' },
  { value: 'solid', dasharray: undefined },
]

const KNOWN_TIKZ_COLORS = new Set([
  'black', 'white', 'red', 'green', 'blue', 'cyan', 'magenta', 'yellow',
  'gray', 'grey', 'darkgray', 'lightgray', 'brown', 'lime', 'olive',
  'orange', 'pink', 'purple', 'teal', 'violet',
])

export interface ParsedHelperStyle {
  color: string
  lineWidth: string
  lineStyle: string
  extraTokens: string[]
}

function splitTopLevelCommas(raw: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const ch of raw) {
    if (ch === '{') depth++
    else if (ch === '}') depth = Math.max(0, depth - 1)
    if (ch === ',' && depth === 0) {
      const trimmed = current.trim()
      if (trimmed) parts.push(trimmed)
      current = ''
    } else {
      current += ch
    }
  }
  const tail = current.trim()
  if (tail) parts.push(tail)
  return parts
}

/**
 * Splits a TikZ helper-line style string (e.g. "dashed, color=#2563eb, thick, opacity=0.8")
 * into structured controls plus any leftover raw TikZ options.
 */
export function parseHelperStyle(raw: string | undefined): ParsedHelperStyle {
  const parts = splitTopLevelCommas(raw || '')

  let color = ''
  let lineWidth = 'thin'
  let lineStyle = 'dashed'
  let foundStyle = false
  let foundWidth = false
  const extraTokens: string[] = []

  for (const part of parts) {
    const low = part.toLowerCase()
    const colorOpt = /^(?:color|draw)\s*=\s*(.+)$/i.exec(part)
    if (colorOpt && !color) {
      color = colorOpt[1].trim()
      continue
    }
    if (!color && (/^#[0-9a-fA-F]{3,6}$/.test(part) || /^\{?\s*rgb\s*,\s*255/i.test(part))) {
      color = part
      continue
    }
    if (!color && KNOWN_TIKZ_COLORS.has(low.split('!')[0].trim())) {
      color = part
      continue
    }
    if (!foundStyle && KNOWN_LINE_STYLES.some(ls => ls.value === low)) {
      lineStyle = low
      foundStyle = true
      continue
    }
    if (!foundWidth && (KNOWN_LINE_WIDTHS.includes(low) || /^line\s+width\s*=\s*\d+(?:\.\d+)?\s*pt$/i.test(low))) {
      lineWidth = low
      foundWidth = true
      continue
    }
    extraTokens.push(part)
  }

  return {
    color: color || 'gray',
    lineWidth,
    lineStyle,
    extraTokens,
  }
}

export function buildHelperStyle(parsed: ParsedHelperStyle): string {
  const tokens: string[] = []
  if (parsed.lineStyle && parsed.lineStyle !== 'solid') {
    tokens.push(parsed.lineStyle)
  } else {
    tokens.push('solid')
  }
  if (parsed.color) {
    tokens.push(`color=${parsed.color}`)
  }
  if (parsed.lineWidth) {
    tokens.push(parsed.lineWidth)
  }
  for (const extra of parsed.extraTokens) {
    const trimmed = extra.trim()
    if (trimmed) tokens.push(trimmed)
  }
  return tokens.join(', ')
}

export function mapHelperStroke(style: string | undefined): { color: string; dasharray?: string; strokeWidth: number } {
  const parsed = parseHelperStyle(style)
  const color = resolveTikzColor(parsed.color, '#64748b')
  const matchedStyle = KNOWN_LINE_STYLES.find(ls => ls.value === parsed.lineStyle)
  return {
    color,
    dasharray: matchedStyle?.dasharray,
    strokeWidth: mapTikzLineWidth(parsed.lineWidth),
  }
}
