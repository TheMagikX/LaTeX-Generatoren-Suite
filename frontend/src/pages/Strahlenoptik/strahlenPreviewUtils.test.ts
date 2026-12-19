// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import {
  approximatePath,
  buildLightConePolygon,
  collectBarrierSegments,
  collectRefractionSegments,
  computeRayAngles,
  refractDirection,
  resolveTikzColor,
  tracePreviewRay,
} from './strahlenPreviewUtils'
import { DEFAULT_SOURCE } from './constantsStrahlen'

describe('strahlenPreviewUtils', () => {
  it('resolves TikZ xcolor expressions and hex colors', () => {
    expect(resolveTikzColor('black')).toBe('rgb(0, 0, 0)')
    expect(resolveTikzColor('yellow!90!black')).toBe('rgb(230, 218, 0)')
    expect(resolveTikzColor('cyan!50')).toBe('rgb(128, 215, 247)')
    expect(resolveTikzColor('#ff8800')).toBe('#ff8800')
    expect(resolveTikzColor('unknown_color', '#123456')).toBe('#123456')
  })

  it('approximates line, arc, and bezier paths', () => {
    const linePts = approximatePath(
      [
        { x: 0, y: 0, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
        { x: 4, y: 0, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
      ],
      false
    )
    expect(linePts).toHaveLength(2)

    const arcPts = approximatePath(
      [
        { x: 0, y: -2, connection: 'arc', bend: 30, out_angle: 0, in_angle: 0 },
        { x: 0, y: 2, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
      ],
      false,
      8
    )
    expect(arcPts).toHaveLength(9)
    expect(arcPts[0]).toEqual({ x: 0, y: -2 })
    expect(arcPts[8].x).toBeCloseTo(0, 5)
    expect(arcPts[8].y).toBeCloseTo(2, 5)
    // With positive bend along upward chord, midpoint bulges away from right-hand center (left)
    expect(arcPts[4].x).toBeLessThan(0)

    const bezierPts = approximatePath(
      [
        { x: 0, y: 0, connection: 'bezier', bend: 0, out_angle: 90, in_angle: 0 },
        { x: 3, y: 3, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
      ],
      false,
      8
    )
    expect(bezierPts).toHaveLength(9)
  })

  it('computes spread angles and cone polygon', () => {
    const src = { ...DEFAULT_SOURCE, angle: 0, spread: 40, num_rays: 3 }
    expect(computeRayAngles(src)).toEqual([-20, 0, 20])
    const bounds = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 }
    const cone = buildLightConePolygon(src, bounds)
    expect(cone).not.toBeNull()
    expect(cone![0]).toEqual({ x: src.x, y: src.y })
    expect(buildLightConePolygon({ ...src, spread: 0 }, bounds)).toBeNull()
  })

  it('stops rays at absorbing barriers and reflects off mirrors', () => {
    const bounds = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 }
    const absorbing = collectBarrierSegments([
      {
        nodes: [
          { x: 0, y: -5, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 0, y: 5, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
        ],
        is_closed: false,
        reflecting: false,
        color: 'black',
        line_width: 2,
        label: '',
      },
    ])
    const stopped = tracePreviewRay({ x: -5, y: 0 }, 0, absorbing, bounds)
    expect(stopped).toHaveLength(2)
    expect(stopped[1].x).toBeCloseTo(0, 5)

    const mirror = collectBarrierSegments([
      {
        nodes: [
          { x: 0, y: -5, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 0, y: 5, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
        ],
        is_closed: false,
        reflecting: true,
        color: 'black',
        line_width: 2,
        label: '',
      },
    ])
    const reflected = tracePreviewRay({ x: -5, y: 0 }, 0, mirror, bounds)
    expect(reflected).toHaveLength(3)
    expect(reflected[1].x).toBeCloseTo(0, 5)
    expect(reflected[2].x).toBeCloseTo(-10, 4)
  })

  it('applies Snell refraction entering and exiting a glass block', () => {
    // 30° incidence from air (n=1) into glass (n=1.5) along +x normal (-1, 0)
    const rad = (30 * Math.PI) / 180
    const refracted = refractDirection(
      { x: Math.cos(rad), y: Math.sin(rad) },
      { x: -1, y: 0 },
      1.0,
      1.5
    )
    expect(refracted).not.toBeNull()
    const sinTheta2 = Math.abs(refracted!.y)
    expect(sinTheta2).toBeCloseTo(Math.sin(rad) / 1.5, 6)

    // Trace through a parallel glass slab: exits parallel to incoming ray
    const bounds = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 }
    const slab = collectRefractionSegments([
      {
        mode: 'rectangle',
        x_min: 0,
        x_max: 4,
        y_min: -5,
        y_max: 5,
        nodes: [],
        refractive_index: 1.5,
        fill_color: 'cyan',
        fill_opacity: 0.2,
        border_color: 'cyan',
        border_width: 1,
        label: '',
      },
    ])
    const traced = tracePreviewRay({ x: -5, y: 0 }, 30, slab, bounds)
    // origin -> entry -> exit -> canvas exit
    expect(traced).toHaveLength(4)
    const outDx = traced[3].x - traced[2].x
    const outDy = traced[3].y - traced[2].y
    const outAngle = (Math.atan2(outDy, outDx) * 180) / Math.PI
    expect(outAngle).toBeCloseTo(30, 3)
  })

  it('triggers total internal reflection above critical angle', () => {
    // Critical angle for n=1.5 -> 1.0 is ~41.81°; test 60°
    const rad = (60 * Math.PI) / 180
    const tir = refractDirection(
      { x: Math.cos(rad), y: Math.sin(rad) },
      { x: 1, y: 0 },
      1.5,
      1.0
    )
    expect(tir).toBeNull()

    // Classic 90° prism TIR test: ray enters horizontally from air (n=1.0)
    // through the vertical face x=-2 into glass (n=1.5), then hits the 45°
    // hypotenuse at 45° (> critical angle ~41.81°) and reflects straight down.
    const bounds = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 }
    const prism = collectRefractionSegments([
      {
        mode: 'path',
        x_min: 0,
        x_max: 0,
        y_min: 0,
        y_max: 0,
        nodes: [
          { x: -2, y: -2, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 2, y: -2, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: -2, y: 2, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
        ],
        refractive_index: 1.5,
        fill_color: 'cyan',
        fill_opacity: 0.2,
        border_color: 'cyan',
        border_width: 1,
        label: '',
      },
    ])
    const traced = tracePreviewRay({ x: -6, y: 0 }, 0, prism, bounds, 3)
    // origin(-6,0) -> entry(-2,0) -> hypotenuse(0,0) -> bottom(-0,-2) -> canvas exit(0,-10)
    expect(traced).toHaveLength(5)
    expect(traced[1].x).toBeCloseTo(-2, 3)
    expect(traced[2].x).toBeCloseTo(0, 3)
    expect(traced[2].y).toBeCloseTo(0, 3)
    expect(traced[3].x).toBeCloseTo(0, 3)
    expect(traced[3].y).toBeCloseTo(-2, 3)
    expect(traced[4].y).toBeCloseTo(-10, 3)
  })

  it('computes outward normals for both CCW and CW path refraction areas', () => {
    const ccw = collectRefractionSegments([
      {
        mode: 'path',
        x_min: 0,
        x_max: 0,
        y_min: 0,
        y_max: 0,
        nodes: [
          { x: 0, y: 0, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 4, y: 0, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 4, y: 4, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 0, y: 4, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
        ],
        refractive_index: 1.5,
        fill_color: 'cyan',
        fill_opacity: 0.2,
        border_color: 'cyan',
        border_width: 1,
        label: '',
      },
    ])
    const cw = collectRefractionSegments([
      {
        mode: 'path',
        x_min: 0,
        x_max: 0,
        y_min: 0,
        y_max: 0,
        nodes: [
          { x: 0, y: 0, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 0, y: 4, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 4, y: 4, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
          { x: 4, y: 0, connection: 'line', bend: 0, out_angle: 0, in_angle: 0 },
        ],
        refractive_index: 1.5,
        fill_color: 'cyan',
        fill_opacity: 0.2,
        border_color: 'cyan',
        border_width: 1,
        label: '',
      },
    ])
    expect(ccw[0].normalMult).toBe(1)
    expect(cw[0].normalMult).toBe(-1)
  })
})
