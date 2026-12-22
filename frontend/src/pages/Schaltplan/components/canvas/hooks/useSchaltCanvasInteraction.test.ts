// SPDX-License-Identifier: AGPL-3.0-or-later

import type React from 'react'
import { useState } from 'react'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG } from '../../../constantsSchalt'
import type { CircuitNode, SchaltplanConfig } from '../../../typesSchalt'
import { SCHALT_CANVAS_HEIGHT, SCHALT_CANVAS_WIDTH, worldToSchaltCanvas } from '../../../utilsSchaltCanvas'
import { useSchaltCanvasInteraction } from './useSchaltCanvasInteraction'

function createMockSvg() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: SCHALT_CANVAS_WIDTH,
      height: SCHALT_CANVAS_HEIGHT,
      right: SCHALT_CANVAS_WIDTH,
      bottom: SCHALT_CANVAS_HEIGHT,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect
  svg.setPointerCapture = vi.fn()
  return svg
}

function makePointerEvent(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
  extra: Partial<React.PointerEvent<SVGSVGElement>> = {},
) {
  return {
    button: 0,
    pointerId: 1,
    clientX,
    clientY,
    shiftKey: false,
    currentTarget: svg,
    stopPropagation: vi.fn(),
    preventDefault: vi.fn(),
    ...extra,
  } as unknown as React.PointerEvent<SVGSVGElement>
}

function makeMouseEvent(svg: SVGSVGElement, clientX: number, clientY: number) {
  return {
    clientX,
    clientY,
    currentTarget: svg,
    stopPropagation: vi.fn(),
    preventDefault: vi.fn(),
  } as unknown as React.MouseEvent<SVGSVGElement>
}

function useHarness(initial: SchaltplanConfig) {
  const [config, setConfig] = useState<SchaltplanConfig>(initial)
  const interaction = useSchaltCanvasInteraction({ config, setConfig })
  return { config, setConfig, interaction }
}

const NODE_A: CircuitNode = { id: 'n1', name: 'A', x: 2, y: 2 }
const NODE_B: CircuitNode = { id: 'n2', name: 'B', x: 5, y: 2 }
const NODE_C: CircuitNode = { id: 'n3', name: 'C', x: 8, y: 2 }

describe('useSchaltCanvasInteraction', () => {
  it('snaps hoverWorldPoint to the grid during pointer move in component mode', () => {
    const svg = createMockSvg()
    const { result } = renderHook(() => useHarness({ ...DEFAULT_CONFIG, nodes: [NODE_A] }))
    const pt = worldToSchaltCanvas({ x: 4.2, y: 3.7 }, result.current.interaction.bounds)

    act(() => {
      result.current.interaction.handleCanvasPointerMove(makePointerEvent(svg, pt.x, pt.y))
    })

    expect(result.current.interaction.hoverWorldPoint).toEqual({ x: 4, y: 4 })
  })

  it('keeps end node as pendingNode in chain mode and clears it for Masse (Ground)', () => {
    const svg = createMockSvg()
    const { result } = renderHook(() =>
      useHarness({ ...DEFAULT_CONFIG, nodes: [NODE_A, NODE_B, NODE_C] }),
    )

    act(() => {
      result.current.interaction.toggleChainMode()
    })

    act(() => {
      result.current.interaction.handleNodePointerDown(makePointerEvent(svg, 0, 0), NODE_A)
    })
    expect(result.current.interaction.pendingNode?.name).toBe('A')

    act(() => {
      result.current.interaction.handleNodePointerDown(makePointerEvent(svg, 0, 0), NODE_B)
    })
    expect(result.current.config.components).toHaveLength(1)
    expect(result.current.config.components[0]).toMatchObject({ from_node: 'A', to_node: 'B' })
    expect(result.current.interaction.pendingNode?.name).toBe('B')

    act(() => {
      result.current.interaction.handleNodePointerDown(makePointerEvent(svg, 0, 0), NODE_C)
    })
    expect(result.current.config.components).toHaveLength(2)
    expect(result.current.config.components[1]).toMatchObject({ from_node: 'B', to_node: 'C' })
    expect(result.current.interaction.pendingNode?.name).toBe('C')

    act(() => {
      result.current.interaction.handleComponentTypeChange('Masse (Ground)')
    })
    act(() => {
      result.current.interaction.handleNodePointerDown(makePointerEvent(svg, 0, 0), NODE_C)
    })
    expect(result.current.interaction.pendingNode).toBeNull()
  })

  it('freezes bounds while dragging a node and recalculates after pointerUp', () => {
    const svg = createMockSvg()
    const { result } = renderHook(() => useHarness({ ...DEFAULT_CONFIG, nodes: [NODE_A] }))
    const initialBounds = result.current.interaction.bounds

    act(() => {
      result.current.interaction.handleModeChange('move')
    })

    const startPt = worldToSchaltCanvas(NODE_A, initialBounds)
    act(() => {
      result.current.interaction.handleNodePointerDown(makePointerEvent(svg, startPt.x, startPt.y), NODE_A)
    })

    const farRightPt = worldToSchaltCanvas({ x: 14, y: 2 }, initialBounds)
    act(() => {
      result.current.interaction.handleCanvasPointerMove(makePointerEvent(svg, farRightPt.x, farRightPt.y))
    })

    expect(result.current.config.nodes[0].x).toBeGreaterThanOrEqual(12)
    expect(result.current.interaction.bounds).toEqual(initialBounds)

    act(() => {
      result.current.interaction.handleCanvasPointerUp()
    })

    expect(result.current.interaction.bounds.maxX).toBeGreaterThan(initialBounds.maxX)
  })

  it('clamps canvas context menu position inside viewport bounds', () => {
    const edgeNode: CircuitNode = { id: 'edge', name: 'E', x: 12, y: 0 }
    const svg = createMockSvg()
    const { result } = renderHook(() => useHarness({ ...DEFAULT_CONFIG, nodes: [edgeNode] }))
    const pt = worldToSchaltCanvas(edgeNode, result.current.interaction.bounds)

    act(() => {
      result.current.interaction.handleCanvasContextMenu(makeMouseEvent(svg, pt.x, pt.y))
    })

    expect(result.current.interaction.contextMenu).not.toBeNull()
    expect(result.current.interaction.contextMenu!.x).toBeLessThanOrEqual(SCHALT_CANVAS_WIDTH - 180)
    expect(result.current.interaction.contextMenu!.y).toBeLessThanOrEqual(SCHALT_CANVAS_HEIGHT - 100)
  })

  it('allows Space + drag panning in component mode without changing mode', () => {
    const svg = createMockSvg()
    const { result } = renderHook(() => useHarness({ ...DEFAULT_CONFIG, nodes: [NODE_A] }))
    expect(result.current.interaction.mode).toBe('component')

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    })
    expect(result.current.interaction.spacePressed).toBe(true)

    act(() => {
      result.current.interaction.handleCanvasPointerDown(makePointerEvent(svg, 200, 200))
    })
    expect(result.current.interaction.isPanning).toBe(true)
    expect(result.current.interaction.mode).toBe('component')

    act(() => {
      result.current.interaction.handleCanvasPointerMove(makePointerEvent(svg, 260, 230))
    })
    expect(result.current.interaction.hasPanOffset).toBe(true)

    act(() => {
      result.current.interaction.handleCanvasPointerUp()
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
    })
    expect(result.current.interaction.isPanning).toBe(false)
    expect(result.current.interaction.spacePressed).toBe(false)
  })
})
