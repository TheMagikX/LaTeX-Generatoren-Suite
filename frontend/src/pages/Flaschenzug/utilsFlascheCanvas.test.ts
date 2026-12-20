// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from './constantsFlasche'
import type { FlaschenzugConfig } from './typesFlasche'
import { computeRopeCanvasPath, getCanvasBounds } from './utilsFlascheCanvas'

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
