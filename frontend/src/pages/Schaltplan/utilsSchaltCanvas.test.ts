// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { COMP_CATEGORIES, COMP_TYPES, DEFAULT_CONFIG } from './constantsSchalt'
import type { CircuitComponent, CircuitNode, SchaltplanConfig } from './typesSchalt'
import {
  SCHALT_CANVAS_HEIGHT,
  SCHALT_CANVAS_PADDING,
  SCHALT_CANVAS_WIDTH,
  buildComponentContextTitle,
  calculateComponentGeometry,
  calculatePanOffset,
  clampContextMenuPosition,
  findSchaltNodeHit,
  getComponentStroke,
  getDefaultLabelForType,
  getNextComponentLabel,
  getNextNodeName,
  getNodeConnectionCount,
  getNodeMap,
  getPendingStatusLabel,
  getSchaltCanvasBounds,
  getSchaltGridLines,
  isJunctionNode,
  schaltCanvasToWorld,
  snapSchaltPoint,
  worldToSchaltCanvas,
} from './utilsSchaltCanvas'

const makeNode = (id: string, name: string, x: number, y: number, show_dot?: boolean | null): CircuitNode => ({
  id,
  name,
  x,
  y,
  ...(show_dot !== undefined ? { show_dot } : {}),
})

const makeComp = (
  id: string,
  type_name: string,
  from_node: string,
  to_node: string,
  label = '',
  value = '',
): CircuitComponent => ({
  id,
  type_name,
  from_node,
  to_node,
  label,
  value,
  style: '',
})

const makeConfig = (nodes: CircuitNode[] = [], components: CircuitComponent[] = []): SchaltplanConfig => ({
  ...DEFAULT_CONFIG,
  nodes,
  components,
})

describe('snapSchaltPoint', () => {
  it('snaps coordinates to integer grid by default', () => {
    expect(snapSchaltPoint({ x: 2.4, y: 3.6 })).toEqual({ x: 2, y: 4 })
  })

  it('supports custom snap step', () => {
    expect(snapSchaltPoint({ x: 1.24, y: 1.26 }, 0.5)).toEqual({ x: 1, y: 1.5 })
  })
})

describe('getNextNodeName', () => {
  it('returns A for empty list and skips existing names', () => {
    expect(getNextNodeName([])).toBe('A')
    expect(getNextNodeName([makeNode('1', 'A', 0, 0), makeNode('2', 'C', 1, 0)])).toBe('B')
  })

  it('wraps to A2 after A-Z are taken', () => {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
    const nodes = alphabet.map((ch, idx) => makeNode(String(idx), ch, idx, 0))
    expect(getNextNodeName(nodes)).toBe('A2')
  })
})

describe('canvas bounds & coordinate transforms', () => {
  it('uses default bounds [0..12] x [0..7] and applies panOffset', () => {
    const base = getSchaltCanvasBounds(makeConfig())
    expect(base).toEqual({ minX: 0, maxX: 12, minY: 0, maxY: 7 })

    const panned = getSchaltCanvasBounds(makeConfig(), { x: 2, y: -1 })
    expect(panned).toEqual({ minX: 2, maxX: 14, minY: -1, maxY: 6 })
  })

  it('expands bounds to fit nodes outside default range', () => {
    const bounds = getSchaltCanvasBounds(makeConfig([makeNode('1', 'A', -2.2, 8.3), makeNode('2', 'B', 14.1, -0.4)]))
    expect(bounds).toEqual({ minX: -3, maxX: 16, minY: -1, maxY: 10 })
  })

  it('roundtrips integer world points through worldToSchaltCanvas and schaltCanvasToWorld', () => {
    const bounds = getSchaltCanvasBounds(makeConfig())
    const point = { x: 4, y: 5 }
    const canvasPt = worldToSchaltCanvas(point, bounds)
    expect(schaltCanvasToWorld(canvasPt, bounds)).toEqual(point)
  })

  it('generates inclusive integer grid lines for bounds', () => {
    const grid = getSchaltGridLines({ minX: -1.2, maxX: 1.8, minY: 0, maxY: 2 })
    expect(grid.vertical).toEqual([-2, -1, 0, 1, 2])
    expect(grid.horizontal).toEqual([0, 1, 2])
  })
})

describe('findSchaltNodeHit', () => {
  it('finds topmost node within 22px hit radius and returns null outside', () => {
    const a = makeNode('1', 'A', 2, 2)
    const b = makeNode('2', 'B', 2, 2)
    const cfg = makeConfig([a, b])
    const bounds = getSchaltCanvasBounds(cfg)
    const center = worldToSchaltCanvas(a, bounds)

    expect(findSchaltNodeHit(cfg, { x: center.x + 10, y: center.y }, bounds)).toEqual({ id: '2', name: 'B' })
    expect(findSchaltNodeHit(cfg, { x: center.x + 25, y: center.y }, bounds)).toBeNull()
  })
})

describe('junction detection & node map', () => {
  it('counts connections and respects manual show_dot override', () => {
    const components = [
      makeComp('c1', 'Draht (Verbindung)', 'A', 'B'),
      makeComp('c2', 'Draht (Verbindung)', 'A', 'C'),
      makeComp('c3', 'Widerstand (R)', 'D', 'A'),
    ]
    expect(getNodeConnectionCount('A', components)).toBe(3)
    expect(isJunctionNode(makeNode('1', 'A', 0, 0), components)).toBe(true)
    expect(isJunctionNode(makeNode('1', 'A', 0, 0, false), components)).toBe(false)
    expect(isJunctionNode(makeNode('2', 'B', 0, 0), components)).toBe(false)
    expect(isJunctionNode(makeNode('2', 'B', 0, 0, true), components)).toBe(true)
  })

  it('builds lookup map keyed by node name', () => {
    const a = makeNode('1', 'A', 1, 2)
    const map = getNodeMap([a])
    expect(map.get('A')).toBe(a)
    expect(map.get('Z')).toBeUndefined()
  })
})

describe('styling, pan, geometry & UI helpers', () => {
  it('maps component types to expected stroke colors', () => {
    expect(getComponentStroke('Widerstand (R)')).toBe('rgb(245,158,11)')
    expect(getComponentStroke('Batterie')).toBe('rgb(59,130,246)')
    expect(getComponentStroke('Schalter (Offen)')).toBe('rgb(168,85,247)')
    expect(getComponentStroke('Masse (Ground)')).toBe('rgb(20,184,166)')
    expect(getComponentStroke('LED')).toBe('rgb(248,113,113)')
    expect(getComponentStroke('Voltmeter')).toBe('rgb(16,185,129)')
    expect(getComponentStroke('Draht (Verbindung)')).toBe('rgb(148,163,184)')
  })

  it('calculates pan offset using inner viewBox dimensions', () => {
    const bounds = { minX: 0, maxX: 12, minY: 0, maxY: 7 }
    const innerW = SCHALT_CANVAS_WIDTH - SCHALT_CANVAS_PADDING * 2
    const innerH = SCHALT_CANVAS_HEIGHT - SCHALT_CANVAS_PADDING * 2
    const result = calculatePanOffset(
      100 + innerW / 2,
      50 + innerH,
      { clientX: 100, clientY: 50, initialPan: { x: 1, y: 2 } },
      bounds,
    )
    expect(result.x).toBeCloseTo(1 - 6, 6)
    expect(result.y).toBeCloseTo(2 + 7, 6)
  })

  it('computes midpoint, deltas, and rotation angle for a component segment', () => {
    expect(calculateComponentGeometry({ x: 0, y: 0 }, { x: 10, y: 10 })).toEqual({
      mid: { x: 5, y: 5 },
      dx: 10,
      dy: 10,
      angle: 45,
    })
  })

  it('clamps context menu positions within canvas bounds', () => {
    expect(clampContextMenuPosition(-5, 2, 220, 210)).toEqual({ x: 10, y: 10 })
    expect(clampContextMenuPosition(999, 999, 220, 210)).toEqual({
      x: SCHALT_CANVAS_WIDTH - 220,
      y: SCHALT_CANVAS_HEIGHT - 210,
    })
  })

  it('builds component context menu title and pending status labels', () => {
    expect(buildComponentContextTitle(makeComp('1', 'Widerstand (R)', 'A', 'B', 'R1'))).toBe('Widerstand (R) (R1)')
    expect(buildComponentContextTitle(makeComp('2', 'Lampe', 'A', 'B'))).toBe('Lampe')

    expect(getPendingStatusLabel({ id: '1', name: 'A' }, 'Widerstand (R)')).toBe('A -> zweiter Punkt')
    expect(getPendingStatusLabel(null, 'Masse (Ground)')).toBe('Knoten anklicken')
    expect(getPendingStatusLabel(null, 'Draht (Verbindung)')).toBe('Startpunkt anklicken')
  })
})

describe('getNextComponentLabel & getDefaultLabelForType', () => {
  it('increments indexed labels and fills gaps', () => {
    expect(getNextComponentLabel('R1', [])).toBe('R2')
    expect(getNextComponentLabel('R1', [makeComp('c1', 'Widerstand (R)', 'A', 'B', 'R1')])).toBe('R2')
    expect(
      getNextComponentLabel('R1', [
        makeComp('c1', 'Widerstand (R)', 'A', 'B', 'R1'),
        makeComp('c3', 'Widerstand (R)', 'B', 'C', 'R3'),
      ]),
    ).toBe('R2')
    expect(
      getNextComponentLabel('R1', [
        makeComp('c1', 'Widerstand (R)', 'A', 'B', 'R1'),
        makeComp('c2', 'Widerstand (R)', 'B', 'C', 'R2'),
      ]),
    ).toBe('R3')
    expect(getNextComponentLabel('C1', [makeComp('c1', 'Kondensator (C)', 'A', 'B', 'C1')])).toBe('C2')
  })

  it('leaves empty strings and free-form labels unchanged', () => {
    expect(getNextComponentLabel('', [])).toBe('')
    expect(getNextComponentLabel('   ', [])).toBe('')
    expect(getNextComponentLabel('Hauptschalter', [makeComp('c1', 'Schalter (Offen)', 'A', 'B', 'S1')])).toBe(
      'Hauptschalter',
    )
  })

  it('returns default indexed labels for component types and empty for wire/ground', () => {
    expect(getDefaultLabelForType('Widerstand (R)', [])).toBe('R1')
    expect(getDefaultLabelForType('Widerstand (R)', [makeComp('c1', 'Widerstand (R)', 'A', 'B', 'R1')])).toBe('R2')
    expect(getDefaultLabelForType('Kondensator (C)', [])).toBe('C1')
    expect(getDefaultLabelForType('Draht (Verbindung)', [])).toBe('')
    expect(getDefaultLabelForType('Masse (Ground)', [])).toBe('')
  })
})

describe('COMP_CATEGORIES', () => {
  it('contains every COMP_TYPES entry exactly once without duplicates', () => {
    const flattened = COMP_CATEGORIES.flatMap(category => category.types)
    expect(flattened).toHaveLength(COMP_TYPES.length)
    expect(new Set(flattened).size).toBe(COMP_TYPES.length)
    expect(new Set(flattened)).toEqual(new Set(COMP_TYPES))
  })
})
