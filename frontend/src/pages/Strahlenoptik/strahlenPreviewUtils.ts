// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Barrier, LightSource, PathNode, RefractionArea } from './typesStrahlen'

const EPS = 1e-9

export interface Point2D {
  x: number
  y: number
}

export interface CanvasBounds {
  xmin: number
  xmax: number
  ymin: number
  ymax: number
}

const XCOLOR_BASE: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  blue: [0, 0, 255],
  cyan: [0, 174, 239],
  magenta: [236, 0, 140],
  yellow: [255, 242, 0],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  darkgray: [64, 64, 64],
  lightgray: [191, 191, 191],
  brown: [191, 128, 64],
  lime: [191, 255, 0],
  olive: [128, 128, 0],
  orange: [255, 128, 0],
  pink: [255, 191, 191],
  purple: [191, 0, 64],
  teal: [0, 128, 128],
  violet: [128, 0, 128],
}

/**
 * Resolves simple TikZ/xcolor expressions such as "yellow!90!black",
 * "cyan!60", or CSS hex colors into a CSS rgb(...) string.
 */
export function resolveTikzColor(raw: string | undefined, fallback = '#64748b'): string {
  if (!raw) return fallback
  const trimmed = raw.trim()
  if (!trimmed) return fallback
  if (trimmed.startsWith('#') || trimmed.startsWith('rgb(') || trimmed.startsWith('rgba(')) {
    return trimmed
  }

  const parts = trimmed.split('!').map(p => p.trim())
  const baseRgb = XCOLOR_BASE[parts[0].toLowerCase()]
  if (!baseRgb) return fallback

  let [r, g, b] = baseRgb

  for (let i = 1; i < parts.length; i += 2) {
    const pct = parseFloat(parts[i])
    if (Number.isNaN(pct)) break
    const t = Math.max(0, Math.min(100, pct)) / 100
    const mixName = (parts[i + 1] ?? 'white').toLowerCase()
    const mixRgb = XCOLOR_BASE[mixName] ?? XCOLOR_BASE.white
    r = r * t + mixRgb[0] * (1 - t)
    g = g * t + mixRgb[1] * (1 - t)
    b = b * t + mixRgb[2] * (1 - t)
  }

  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
}

function getArcParams(p1: Point2D, p2: Point2D, bend: number) {
  if (Math.abs(bend) < 0.1) return null
  const dx = p2.x - p1.x
  const dy = p2.y - p1.y
  const len = Math.hypot(dx, dy)
  if (len < EPS) return null

  const safeBend = Math.max(-89.9, Math.min(89.9, bend))
  const theta = (safeBend * Math.PI) / 180
  const r = Math.abs(len / 2 / Math.sin(theta))
  const h = len / 2 / Math.tan(theta)

  const vx = dx / len
  const vy = dy / len
  const nx = vy
  const ny = -vx

  const cx = (p1.x + p2.x) / 2 + h * nx
  const cy = (p1.y + p2.y) / 2 + h * ny
  const startDeg = (Math.atan2(p1.y - cy, p1.x - cx) * 180) / Math.PI
  const sweepDeg = -2 * safeBend

  return { cx, cy, r, startDeg, sweepDeg }
}

/**
 * Approximates a sequence of Strahlenoptik PathNodes into a 2D polyline
 * matching backend/generators/strahlenoptik.py (_approximate_path).
 */
export function approximatePath(nodes: PathNode[], isClosed: boolean, subdivisions = 16): Point2D[] {
  if (!nodes || nodes.length === 0) return []
  const pts: Point2D[] = []
  const count = isClosed ? nodes.length : nodes.length - 1

  for (let i = 0; i < count; i++) {
    const n1 = nodes[i]
    const n2 = nodes[(i + 1) % nodes.length]
    const p1 = { x: n1.x, y: n1.y }
    const p2 = { x: n2.x, y: n2.y }

    if (i === 0) pts.push(p1)

    if (n1.connection === 'line') {
      pts.push(p2)
    } else if (n1.connection === 'arc') {
      const params = getArcParams(p1, p2, n1.bend)
      if (params) {
        for (let k = 1; k <= subdivisions; k++) {
          const angRad = ((params.startDeg + (params.sweepDeg * k) / subdivisions) * Math.PI) / 180
          pts.push({
            x: params.cx + params.r * Math.cos(angRad),
            y: params.cy + params.r * Math.sin(angRad),
          })
        }
      } else {
        pts.push(p2)
      }
    } else if (n1.connection === 'bezier') {
      const len = Math.hypot(p2.x - p1.x, p2.y - p1.y)
      const dist = len / 3
      const aOut = (n1.out_angle * Math.PI) / 180
      const aIn = (n1.in_angle * Math.PI) / 180
      const c1 = { x: p1.x + dist * Math.cos(aOut), y: p1.y + dist * Math.sin(aOut) }
      const c2 = { x: p2.x - dist * Math.cos(aIn), y: p2.y - dist * Math.sin(aIn) }

      for (let k = 1; k <= subdivisions; k++) {
        const t = k / subdivisions
        const u = 1 - t
        pts.push({
          x: u ** 3 * p1.x + 3 * u ** 2 * t * c1.x + 3 * u * t ** 2 * c2.x + t ** 3 * p2.x,
          y: u ** 3 * p1.y + 3 * u ** 2 * t * c1.y + 3 * u * t ** 2 * c2.y + t ** 3 * p2.y,
        })
      }
    }
  }

  return pts
}

export function buildSvgPathD(
  points: Point2D[],
  isClosed: boolean,
  toSvg: (x: number, y: number) => [number, number]
): string {
  if (points.length === 0) return ''
  const [x0, y0] = toSvg(points[0].x, points[0].y)
  let d = `M ${x0.toFixed(2)} ${y0.toFixed(2)}`
  for (let i = 1; i < points.length; i++) {
    const [xi, yi] = toSvg(points[i].x, points[i].y)
    d += ` L ${xi.toFixed(2)} ${yi.toFixed(2)}`
  }
  if (isClosed) d += ' Z'
  return d
}

export function computeRayAngles(src: LightSource): number[] {
  if (src.spread > 0 && src.num_rays > 1) {
    const half = src.spread / 2
    return Array.from(
      { length: src.num_rays },
      (_, k) => src.angle - half + (k / (src.num_rays - 1)) * src.spread
    )
  }
  return [src.angle]
}

export interface Segment2D {
  a: Point2D
  b: Point2D
  reflecting: boolean
  isRefracting: boolean
  nInside: number
  normalMult: number
}

function polygonSignedArea(pts: Point2D[]): number {
  if (pts.length < 3) return 1
  let area = 0
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i]
    const p2 = pts[(i + 1) % pts.length]
    area += p1.x * p2.y - p2.x * p1.y
  }
  return area
}

export function collectBarrierSegments(barriers: Barrier[]): Segment2D[] {
  const segs: Segment2D[] = []
  for (const barrier of barriers) {
    if (!barrier.nodes || barrier.nodes.length < 2) continue
    const pts = approximatePath(barrier.nodes, barrier.is_closed, 24)
    const count = barrier.is_closed ? pts.length : pts.length - 1
    for (let i = 0; i < count; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      if (Math.hypot(b.x - a.x, b.y - a.y) < EPS) continue
      segs.push({
        a,
        b,
        reflecting: barrier.reflecting,
        isRefracting: false,
        nInside: 1.0,
        normalMult: 1,
      })
    }
  }
  return segs
}

export function collectRefractionSegments(areas: RefractionArea[]): Segment2D[] {
  const segs: Segment2D[] = []
  for (const area of areas) {
    const nInside = Number.isFinite(area.refractive_index) && area.refractive_index > 0
      ? area.refractive_index
      : 1.0

    if (area.mode === 'rectangle') {
      const xMin = Math.min(area.x_min, area.x_max)
      const xMax = Math.max(area.x_min, area.x_max)
      const yMin = Math.min(area.y_min, area.y_max)
      const yMax = Math.max(area.y_min, area.y_max)
      if (xMax - xMin < EPS || yMax - yMin < EPS) continue

      // CCW order -> right-hand normal points outward
      const corners: Point2D[] = [
        { x: xMin, y: yMin },
        { x: xMax, y: yMin },
        { x: xMax, y: yMax },
        { x: xMin, y: yMax },
      ]
      for (let i = 0; i < 4; i++) {
        segs.push({
          a: corners[i],
          b: corners[(i + 1) % 4],
          reflecting: false,
          isRefracting: true,
          nInside,
          normalMult: 1,
        })
      }
    } else {
      if (!area.nodes || area.nodes.length < 2) continue
      // Higher subdivision count for smooth lens/curve refraction
      const pts = approximatePath(area.nodes, true, 32)
      if (pts.length < 3) continue
      const normalMult = polygonSignedArea(pts) >= 0 ? 1 : -1
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]
        const b = pts[(i + 1) % pts.length]
        if (Math.hypot(b.x - a.x, b.y - a.y) < EPS) continue
        segs.push({
          a,
          b,
          reflecting: false,
          isRefracting: true,
          nInside,
          normalMult,
        })
      }
    }
  }
  return segs
}

function reflectDirection(dir: Point2D, normal: Point2D): Point2D | null {
  let nx = normal.x
  let ny = normal.y
  if (dir.x * nx + dir.y * ny > 0) {
    nx = -nx
    ny = -ny
  }
  const dot = dir.x * nx + dir.y * ny
  const rx = dir.x - 2 * dot * nx
  const ry = dir.y - 2 * dot * ny
  const rLen = Math.hypot(rx, ry)
  if (rLen < EPS) return null
  return { x: rx / rLen, y: ry / rLen }
}

/**
 * Snell's law refraction matching backend/generators/strahlenoptik.py.
 * Returns null on total internal reflection (TIR).
 */
export function refractDirection(
  dir: Point2D,
  outwardNormal: Point2D,
  n1: number,
  n2: number
): Point2D | null {
  let nx = outwardNormal.x
  let ny = outwardNormal.y
  if (dir.x * nx + dir.y * ny > 0) {
    nx = -nx
    ny = -ny
  }

  const cosI = Math.max(-1, Math.min(1, -(dir.x * nx + dir.y * ny)))
  const eta = n1 / n2
  const sin2T = eta * eta * (1 - cosI * cosI)

  if (sin2T > 1) {
    return null
  }

  const cosT = Math.sqrt(Math.max(0, 1 - sin2T))
  const rx = eta * dir.x + (eta * cosI - cosT) * nx
  const ry = eta * dir.y + (eta * cosI - cosT) * ny
  const rLen = Math.hypot(rx, ry)
  if (rLen < EPS) return null
  return { x: rx / rLen, y: ry / rLen }
}

function intersectRaySegment(
  origin: Point2D,
  dir: Point2D,
  a: Point2D,
  b: Point2D
): { t: number; point: Point2D; normal: Point2D } | null {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const denom = dir.x * aby - dir.y * abx
  if (Math.abs(denom) < EPS) return null

  const aox = a.x - origin.x
  const aoy = a.y - origin.y
  const t = (aox * aby - aoy * abx) / denom
  const s = (aox * dir.y - aoy * dir.x) / denom

  if (t > 1e-4 && s >= -EPS && s <= 1 + EPS) {
    const nLen = Math.hypot(aby, -abx)
    if (nLen < EPS) return null
    return {
      t,
      point: { x: origin.x + t * dir.x, y: origin.y + t * dir.y },
      normal: { x: aby / nLen, y: -abx / nLen },
    }
  }
  return null
}

export function rayCanvasExit(origin: Point2D, dir: Point2D, bounds: CanvasBounds): Point2D {
  const edges: Array<[Point2D, Point2D]> = [
    [{ x: bounds.xmin, y: bounds.ymin }, { x: bounds.xmax, y: bounds.ymin }],
    [{ x: bounds.xmax, y: bounds.ymin }, { x: bounds.xmax, y: bounds.ymax }],
    [{ x: bounds.xmax, y: bounds.ymax }, { x: bounds.xmin, y: bounds.ymax }],
    [{ x: bounds.xmin, y: bounds.ymax }, { x: bounds.xmin, y: bounds.ymin }],
  ]

  let bestT = Infinity
  let bestPt: Point2D = { x: origin.x + dir.x * 50, y: origin.y + dir.y * 50 }
  for (const [a, b] of edges) {
    const hit = intersectRaySegment(origin, dir, a, b)
    if (hit && hit.t < bestT) {
      bestT = hit.t
      bestPt = hit.point
    }
  }
  return bestPt
}

/**
 * Lightweight preview ray tracer: stops at absorbing barriers, reflects off
 * reflecting barriers, applies Snell's law + TIR at refraction areas, and exits
 * at the canvas boundary.
 */
export function tracePreviewRay(
  origin: Point2D,
  angleDeg: number,
  segments: Segment2D[],
  bounds: CanvasBounds,
  maxReflections = 3
): Point2D[] {
  const rad = (angleDeg * Math.PI) / 180
  let o: Point2D = { x: origin.x, y: origin.y }
  let d: Point2D = { x: Math.cos(rad), y: Math.sin(rad) }
  const path: Point2D[] = [o]

  let remaining = Math.max(0, Math.min(maxReflections, 10))
  let currentN = 1.0

  for (let step = 0; step < 40; step++) {
    let bestT = Infinity
    let bestHit: { t: number; point: Point2D; normal: Point2D } | null = null
    let bestSeg: Segment2D | null = null

    for (const seg of segments) {
      const hit = intersectRaySegment(o, d, seg.a, seg.b)
      if (hit && hit.t < bestT) {
        bestT = hit.t
        bestHit = hit
        bestSeg = seg
      }
    }

    if (!bestHit || !bestSeg) {
      path.push(rayCanvasExit(o, d, bounds))
      break
    }

    path.push(bestHit.point)

    if (bestSeg.isRefracting) {
      const outwardNormal: Point2D = {
        x: bestHit.normal.x * bestSeg.normalMult,
        y: bestHit.normal.y * bestSeg.normalMult,
      }
      const entering = d.x * outwardNormal.x + d.y * outwardNormal.y < 0
      const n1 = currentN
      const n2 = entering ? bestSeg.nInside : 1.0
      const refracted = refractDirection(d, outwardNormal, n1, n2)

      if (refracted === null) {
        if (remaining <= 0) break
        const reflected = reflectDirection(d, outwardNormal)
        if (!reflected) break
        d = reflected
        remaining -= 1
      } else {
        d = refracted
        currentN = n2
      }
      o = { x: bestHit.point.x + d.x * 1e-3, y: bestHit.point.y + d.y * 1e-3 }
      continue
    }

    if (!bestSeg.reflecting || remaining <= 0) {
      break
    }

    const reflected = reflectDirection(d, bestHit.normal)
    if (!reflected) break
    remaining -= 1
    d = reflected
    o = { x: bestHit.point.x + d.x * 1e-3, y: bestHit.point.y + d.y * 1e-3 }
  }

  return path
}

export function buildLightConePolygon(
  src: LightSource,
  bounds: CanvasBounds
): Point2D[] | null {
  if (src.spread <= 0) return null
  const diag = Math.hypot(bounds.xmax - bounds.xmin, bounds.ymax - bounds.ymin)
  const radius = Math.max(diag * 1.2, 1)

  if (src.spread >= 359.5) {
    return [
      { x: bounds.xmin, y: bounds.ymin },
      { x: bounds.xmax, y: bounds.ymin },
      { x: bounds.xmax, y: bounds.ymax },
      { x: bounds.xmin, y: bounds.ymax },
    ]
  }

  const steps = Math.max(12, Math.ceil(src.spread / 5))
  const startAngle = src.angle - src.spread / 2
  const pts: Point2D[] = [{ x: src.x, y: src.y }]
  for (let i = 0; i <= steps; i++) {
    const a = ((startAngle + (src.spread * i) / steps) * Math.PI) / 180
    pts.push({
      x: src.x + radius * Math.cos(a),
      y: src.y + radius * Math.sin(a),
    })
  }
  return pts
}
