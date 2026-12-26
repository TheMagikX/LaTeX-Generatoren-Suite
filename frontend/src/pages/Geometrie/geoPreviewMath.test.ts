// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from './constantsGeo'
import {
  computeCircumcircle,
  computeIncircle,
  computePythagorasSquares,
  formatAngleText,
  formatGeoLabel,
  buildHelperStyle,
  mapHelperStroke,
  parseHelperStyle,
  projectOntoLine,
  rotatePoint,
  solveQuadrilateral,
  solveTriangle,
} from './geoPreviewMath'

describe('solveTriangle', () => {
  it('solves SSS 3-4-5 right triangle accurately', () => {
    const out = solveTriangle({ ...DEFAULT_CONFIG.construction, mode: 'SSS', a: 3, b: 4, c: 5 })
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.result.angles.gamma).toBeCloseTo(90, 4)
    expect(out.result.area).toBeCloseTo(6, 4)
    expect(out.result.perimeter).toBeCloseTo(12, 4)
  })

  it('rejects violated triangle inequality', () => {
    const out = solveTriangle({ ...DEFAULT_CONFIG.construction, mode: 'SSS', a: 1, b: 2, c: 5 })
    expect(out.ok).toBe(false)
  })

  it('solves SWS, WSW and Right modes', () => {
    const sws = solveTriangle({ ...DEFAULT_CONFIG.construction, mode: 'SWS', b: 4, c: 5, alpha: 90 })
    expect(sws.ok && sws.result.sides.a).toBeCloseTo(Math.sqrt(41), 4)

    const wsw = solveTriangle({ ...DEFAULT_CONFIG.construction, mode: 'WSW', c: 6, alpha: 60, beta: 60 })
    expect(wsw.ok && wsw.result.sides.a).toBeCloseTo(6, 4)
    expect(wsw.ok && wsw.result.angles.gamma).toBeCloseTo(60, 4)

    const badWsw = solveTriangle({ ...DEFAULT_CONFIG.construction, mode: 'WSW', c: 6, alpha: 100, beta: 80 })
    expect(badWsw.ok).toBe(false)

    const thales = solveTriangle({
      ...DEFAULT_CONFIG.construction,
      mode: 'Right',
      right_mode: 'thales',
      c: 10,
      alpha: 30,
    })
    expect(thales.ok && thales.result.sides.a).toBeCloseTo(5, 4)
    expect(thales.ok && thales.result.angles.gamma).toBeCloseTo(90, 4)

    const badRight = solveTriangle({
      ...DEFAULT_CONFIG.construction,
      mode: 'Right',
      right_mode: 'cathetus_hypotenuse',
      a: 6,
      c: 5,
    })
    expect(badRight.ok).toBe(false)
  })
})

describe('solveQuadrilateral', () => {
  it('solves all 6 quadrilateral modes', () => {
    const q = DEFAULT_CONFIG.quad_construction
    const rect = solveQuadrilateral({ ...q, mode: 'Rectangle', a: 5, b: 3 })
    expect(rect.ok && rect.result.area).toBeCloseTo(15, 4)

    const para = solveQuadrilateral({ ...q, mode: 'Parallelogram', a: 5, b: 4, alpha: 30 })
    expect(para.ok && para.result.area).toBeCloseTo(10, 4)

    const trap = solveQuadrilateral({ ...q, mode: 'Trapezoid', a: 6, c: 2, height: 3, offset_c: 1 })
    expect(trap.ok && trap.result.area).toBeCloseTo(12, 4)

    const rhom = solveQuadrilateral({ ...q, mode: 'Rhombus', a: 4, alpha: 90 })
    expect(rhom.ok && rhom.result.area).toBeCloseTo(16, 4)

    const kite = solveQuadrilateral({ ...q, mode: 'Kite', a: 3, b: 5, alpha: 60 })
    expect(kite.ok).toBe(true)

    const badKite = solveQuadrilateral({ ...q, mode: 'Kite', a: 5, b: 1, alpha: 90 })
    expect(badKite.ok).toBe(false)

    const free = solveQuadrilateral({ ...q, mode: 'FreeQuad', p_ax: 0, p_ay: 0, p_bx: 4, p_by: 0, p_cx: 4, p_cy: 3, p_dx: 0, p_dy: 3 })
    expect(free.ok && free.result.area).toBeCloseTo(12, 4)
    expect(free.ok && free.result.diagonals?.e).toBeCloseTo(5, 4)
  })
})

describe('constructions, rotation and formatting', () => {
  it('computes orthogonal projection, circumcircle, incircle and Pythagoras squares', () => {
    const out = solveTriangle({ ...DEFAULT_CONFIG.construction, mode: 'SSS', a: 3, b: 4, c: 5 })
    expect(out.ok).toBe(true)
    if (!out.ok) return
    const { A, B, C } = out.result.coords

    const hc = projectOntoLine(C, A, B)
    expect(hc[1]).toBeCloseTo(0, 5)

    const cc = computeCircumcircle(A, B, C)
    expect(cc?.radius).toBeCloseTo(2.5, 4)

    const ic = computeIncircle(A, B, C, out.result.sides, out.result.area)
    expect(ic?.radius).toBeCloseTo(1, 4)

    const sqs = computePythagorasSquares(out.result, { a: true, b: false, c: false })
    expect(sqs).toHaveLength(3)
    expect(sqs[2].value).toBeCloseTo(5, 4)
  })

  it('rotates points and formats labels/styles', () => {
    const [rx, ry] = rotatePoint([1, 0], 90)
    expect(rx).toBeCloseTo(0, 5)
    expect(ry).toBeCloseTo(1, 5)

    expect(formatGeoLabel('$w_\\alpha$')).toBe('w_α')
    expect(formatAngleText('$\\alpha$', 36.87, true, true)).toBe('α = 36.9°')
    expect(formatAngleText('$\\alpha$', 36.87, false, true)).toBe('36.9°')

    expect(mapHelperStroke('dashed, color=teal')).toEqual({
      color: 'rgb(0, 128, 128)',
      dasharray: '6 4',
      strokeWidth: 1.1,
    })

    expect(mapHelperStroke('dashdotted, color=#2563eb, thick')).toEqual({
      color: '#2563eb',
      dasharray: '6 2 2 2',
      strokeWidth: 2.4,
    })

    const parsedRgb = parseHelperStyle('densely dashed, color={rgb,255:red,230; green,126; blue,34}, semithick, opacity=0.8')
    expect(parsedRgb).toEqual({
      color: '{rgb,255:red,230; green,126; blue,34}',
      lineWidth: 'semithick',
      lineStyle: 'densely dashed',
      extraTokens: ['opacity=0.8'],
    })
    expect(buildHelperStyle(parsedRgb)).toBe('densely dashed, color={rgb,255:red,230; green,126; blue,34}, semithick, opacity=0.8')

    expect(mapHelperStroke('solid, color=#1e293b, line width=2pt')).toEqual({
      color: '#1e293b',
      dasharray: undefined,
      strokeWidth: 5.6,
    })

    const parsedCustomPt = parseHelperStyle('dashed, color=#ef4444, line width=3pt')
    expect(parsedCustomPt).toEqual({
      color: '#ef4444',
      lineWidth: 'line width=3pt',
      lineStyle: 'dashed',
      extraTokens: [],
    })
    expect(buildHelperStyle(parsedCustomPt)).toBe('dashed, color=#ef4444, line width=3pt')
  })
})
