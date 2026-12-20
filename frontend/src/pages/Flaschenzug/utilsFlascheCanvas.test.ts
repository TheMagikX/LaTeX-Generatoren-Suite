// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from './constantsFlasche'
import type { FlaschenzugConfig } from './typesFlasche'
import {
  computeRopeCanvasPath,
  findCanvasElementHit,
  getCanvasBounds,
  getForceOriginWorld,
  getMassGeometry,
  inferRopeSide,
  resolveSvgColor,
} from './utilsFlascheCanvas'

const createBaseConfig = (): FlaschenzugConfig => ({
  ...DEFAULT_CONFIG,
  anchors: [
    { id: 'a1', name: 'A1', x: -1, y: 4, label: '', shape: 'Kreis', size: 2 },
    { id: 'a2', name: 'A2', x: 1, y: 4, label: '', shape: 'Kreis', size: 2 },
  ],
  pulleys: [
    {
      id: 'p1',
      name: 'R1',
      x: 0,
      y: 2,
      radius: 0.5,
      label: '',
      label_pos: 'above right',
      mount: 'Keine',
      mount_angle: 90,
      mount_length: 0.5,
    },
    {
      id: 'p2',
      name: 'R2',
      x: 0,
      y: 0,
      radius: 0.5,
      label: '',
      label_pos: 'above right',
      mount: 'Keine',
      mount_angle: 90,
      mount_length: 0.5,
    },
  ],
  ropes: [],
})

describe('computeRopeCanvasPath segmentIndex', () => {
  it('ordnet Bögen und Linien dem jeweiligen Original-Index in rope.path zu', () => {
    const cfg = createBaseConfig()
    const rope = {
      id: 'rope-1',
      name: 'Seil 1',
      style: 'plain' as const,
      color: 'black',
      width: 1,
      path: [
        { name: 'A1', side: 'none' as const },
        { name: 'R2', side: 'ccw' as const },
        { name: 'R1', side: 'cw' as const },
        { name: 'A2', side: 'none' as const },
      ],
    }
    const parts = computeRopeCanvasPath(cfg, rope, getCanvasBounds(cfg), 1)
    const arcs = parts.filter(p => p.type === 'arc')
    const lines = parts.filter(p => p.type === 'line')

    expect(arcs.map(a => a.segmentIndex)).toEqual([1, 2])
    expect(lines.map(l => l.segmentIndex)).toEqual([0, 1, 2])
  })

  it('behält Original-Indizes auch wenn unbekannte Segmente übersprungen werden', () => {
    const cfg = createBaseConfig()
    const rope = {
      id: 'rope-1',
      name: 'Seil 1',
      style: 'plain' as const,
      color: 'black',
      width: 1,
      path: [
        { name: 'A1', side: 'none' as const }, // 0
        { name: 'MISSING', side: 'cw' as const }, // 1 (übersprungen)
        { name: 'R2', side: 'ccw' as const }, // 2
        { name: 'R1', side: 'cw' as const }, // 3
      ],
    }
    const parts = computeRopeCanvasPath(cfg, rope, getCanvasBounds(cfg), 1)
    const arcs = parts.filter(p => p.type === 'arc')
    const lines = parts.filter(p => p.type === 'line')

    expect(arcs.map(a => a.segmentIndex)).toEqual([2, 3])
    expect(lines.map(l => l.segmentIndex)).toEqual([0, 2])
  })
})

describe('getCanvasBounds environment & manual mounts', () => {
  it('berücksichtigt sichtbare Decke/Boden nur in Y und manuelle Halterungen in X/Y', () => {
    const cfg = createBaseConfig()
    cfg.environment = {
      show_boden: true,
      boden_y: -5,
      boden_width: 40,
      show_decke: true,
      decke_y: 8,
      decke_width: 40,
    }
    cfg.manual_mounts = [{ id: 'hm1', x1: -7, y1: 1, x2: 6, y2: 2, type: 'Einseitig' }]

    const bounds = getCanvasBounds(cfg)
    expect(bounds.minY).toBeLessThanOrEqual(-6)
    expect(bounds.maxY).toBeGreaterThanOrEqual(9)
    // X orientiert sich an den manuellen Halterungen, nicht an boden_width=40
    expect(bounds.minX).toBe(-8)
    expect(bounds.maxX).toBe(7)
  })

  it('ignoriert unsichtbare Decke/Boden bei der Bounds-Berechnung', () => {
    const cfg = createBaseConfig()
    cfg.environment = {
      show_boden: false,
      boden_y: -20,
      boden_width: 40,
      show_decke: false,
      decke_y: 20,
      decke_width: 40,
    }
    const bounds = getCanvasBounds(cfg)
    expect(bounds.minY).toBe(-3)
    expect(bounds.maxY).toBe(6)
  })
})

describe('mass hit-testing, force origin & color mapping', () => {
  it('trifft ein Massestück per Hit-Test und verfehlt außerhalb des Rechtecks', () => {
    const cfg = createBaseConfig()
    cfg.masses = [
      { id: 'm1', ref: 'R1', name: 'M1', length: 1, width: 0.8, height: 0.6, label: 'm', relation: 'Links' },
    ]
    const bounds = getCanvasBounds(cfg)
    const geom = getMassGeometry(cfg, cfg.masses[0], bounds, 1)
    expect(geom).not.toBeNull()

    const inside = { x: geom!.massPt.x, y: geom!.massPt.y + geom!.massH / 2 }
    const hit = findCanvasElementHit(cfg, inside, bounds, 1)
    expect(hit).toEqual({ kind: 'mass', id: 'm1', name: 'M1' })

    const outside = { x: geom!.massPt.x + geom!.massW + 40, y: geom!.massPt.y + geom!.massH / 2 }
    expect(findCanvasElementHit(cfg, outside, bounds, 1)).toBeNull()
  })

  it('berechnet Kraft-Ursprung für Rolle, Anker und Masse (inkl. Relation)', () => {
    const cfg = createBaseConfig()
    cfg.masses = [
      { id: 'm1', ref: 'R1', name: 'M1', length: 1, width: 0.8, height: 0.6, label: 'm', relation: 'Rechts' },
    ]

    expect(
      getForceOriginWorld(cfg, { id: 'f1', ref_type: 'pulley', ref_name: 'R1', magnitude: 1, angle: 0, label: '', color: 'red' }),
    ).toEqual({ x: 0, y: 2 })
    expect(
      getForceOriginWorld(cfg, { id: 'f2', ref_type: 'anchor', ref_name: 'A1', magnitude: 1, angle: 0, label: '', color: 'blue' }),
    ).toEqual({ x: -1, y: 4 })
    expect(
      getForceOriginWorld(cfg, { id: 'f3', ref_type: 'mass', ref_name: 'M1', magnitude: 1, angle: -90, label: 'FG', color: 'red' }),
    ).toEqual({ x: 0.5, y: 0.7 })
  })

  it('löst Hex-, hexcol- und xcolor-Farben sicher für SVG auf', () => {
    expect(resolveSvgColor('#123456')).toBe('#123456')
    expect(resolveSvgColor('hexcol=abcdef')).toBe('#abcdef')
    expect(resolveSvgColor('blue')).toBe('#3b82f6')
    expect(resolveSvgColor('red!60!black')).toBe('#ef4444')
    expect(resolveSvgColor('unknown-color', '#111111')).toBe('#111111')
  })
})

describe('inferRopeSide', () => {
  it('bestimmt cw/ccw korrekt aus allen vier Anflugrichtungen', () => {
    const c = { x: 0, y: 2 }

    // Von oben kommend: rechts -> cw, links -> ccw
    expect(inferRopeSide({ x: 0, y: 4 }, c, { x: 0.4, y: 2 })).toBe('cw')
    expect(inferRopeSide({ x: 0, y: 4 }, c, { x: -0.4, y: 2 })).toBe('ccw')

    // Von unten kommend: links -> cw, rechts -> ccw
    expect(inferRopeSide({ x: 0, y: 0 }, c, { x: -0.4, y: 2 })).toBe('cw')
    expect(inferRopeSide({ x: 0, y: 0 }, c, { x: 0.4, y: 2 })).toBe('ccw')

    // Von links kommend: oben -> cw, unten -> ccw
    expect(inferRopeSide({ x: -2, y: 2 }, c, { x: 0, y: 2.4 })).toBe('cw')
    expect(inferRopeSide({ x: -2, y: 2 }, c, { x: 0, y: 1.6 })).toBe('ccw')

    // Von rechts kommend: unten -> cw, oben -> ccw
    expect(inferRopeSide({ x: 2, y: 2 }, c, { x: 0, y: 1.6 })).toBe('cw')
    expect(inferRopeSide({ x: 2, y: 2 }, c, { x: 0, y: 2.4 })).toBe('ccw')
  })

  it('nutzt X-Seite beim ersten Punkt ohne Vorgänger und den Fallback exakt auf der Mitte', () => {
    const c = { x: 0, y: 2 }
    expect(inferRopeSide(null, c, { x: 0.3, y: 2 })).toBe('cw')
    expect(inferRopeSide(null, c, { x: -0.3, y: 2 })).toBe('ccw')
    expect(inferRopeSide(null, c, { x: 0, y: 2 }, 'ccw')).toBe('ccw')
    expect(inferRopeSide({ x: 0, y: 4 }, c, { x: 0, y: 2 }, 'ccw')).toBe('ccw')
    expect(inferRopeSide({ x: 0, y: 4 }, c, { x: 0, y: 2 }, 'none')).toBe('cw')
  })
})
