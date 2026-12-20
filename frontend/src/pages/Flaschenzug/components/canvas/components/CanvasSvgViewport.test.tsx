// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { DEFAULT_CONFIG } from '../../../constantsFlasche'
import type { FlaschenzugConfig } from '../../../typesFlasche'
import { getCanvasBounds, getCanvasScale, getGridLines } from '../../../utilsFlascheCanvas'
import { CanvasSvgViewport } from './CanvasSvgViewport'

const createFixture = (): FlaschenzugConfig => ({
  ...DEFAULT_CONFIG,
  pulleys: [
    {
      id: 'p1',
      name: 'R1',
      x: 0,
      y: 2,
      radius: 0.5,
      label: '',
      label_pos: 'above right',
      mount: 'Einseitig',
      mount_angle: 90,
      mount_length: 0.8,
    },
  ],
  anchors: [{ id: 'a1', name: 'A1', x: -1, y: 3, label: 'Decke', shape: 'Kreis', size: 2 }],
  masses: [{ id: 'm1', ref: 'R1', name: 'M1', length: 1, width: 0.8, height: 0.6, label: 'm', relation: 'Links' }],
  manual_mounts: [
    { id: 'hm1', x1: -2, y1: 3, x2: -1, y2: 3, type: 'Zweiseitig' },
    { id: 'hm2', x1: 1, y1: 3, x2: 2, y2: 3, type: 'Einseitig' },
  ],
  forces: [
    { id: 'f1', ref_type: 'mass', ref_name: 'M1', magnitude: 1.2, angle: -90, label: '$F_G$', color: 'red' },
  ],
  environment: {
    show_boden: true,
    boden_y: -1,
    boden_width: 6,
    show_decke: true,
    decke_y: 3,
    decke_width: 6,
  },
})

describe('CanvasSvgViewport preview elements', () => {
  it('zeichnet Boden, Decke, manuelle Halterungen, Kraftpfeile und klickbare Massestücke', () => {
    const cfg = createFixture()
    const bounds = getCanvasBounds(cfg)
    const handleElementPointerDown = vi.fn()

    const { container, getByText } = render(
      <CanvasSvgViewport
        mode="move"
        isPanning={false}
        dragging={null}
        bounds={bounds}
        zoomLevel={1}
        grid={getGridLines(bounds, 1)}
        canvasScale={getCanvasScale(bounds, 1)}
        cfg={cfg}
        handleCanvasPointerDown={vi.fn()}
        handleCanvasPointerMove={vi.fn()}
        handleCanvasPointerUp={vi.fn()}
        handleCanvasContextMenu={vi.fn()}
        handleElementPointerDown={handleElementPointerDown}
        handlePulleyContextMenu={vi.fn()}
        handleAnchorContextMenu={vi.fn()}
        handleRopeSegmentContextMenu={vi.fn()}
      />,
    )

    expect(container.querySelector('[data-preview-element="boden"]')).toBeInTheDocument()
    expect(container.querySelector('[data-preview-element="decke"]')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-preview-element="manual-mount"]')).toHaveLength(2)
    expect(container.querySelector('[data-preview-element="force"]')).toBeInTheDocument()
    expect(getByText('F_G')).toBeInTheDocument()

    const massGroup = container.querySelector('[data-preview-element="mass"]')
    expect(massGroup).toBeInTheDocument()
    expect(massGroup).toHaveAttribute('pointer-events', 'all')
    expect(massGroup).toHaveAttribute('data-editor-element', 'true')

    fireEvent.pointerDown(massGroup!, { button: 0 })
    expect(handleElementPointerDown).toHaveBeenCalledTimes(1)
    expect(handleElementPointerDown.mock.calls[0][1]).toEqual({ kind: 'mass', id: 'm1', name: 'M1' })
  })

  it('rendert Gummiband-Vorschau im Seil-Modus und kehrt Seilbogen per Einzelklick um', () => {
    const cfg = createFixture()
    cfg.ropes = [
      {
        id: 'rope-1',
        name: 'Seil 1',
        style: 'plain',
        color: 'black',
        width: 1,
        path: [
          { name: 'A1', side: 'none' },
          { name: 'R1', side: 'cw' },
        ],
      },
    ]
    const bounds = getCanvasBounds(cfg)
    const handleRopeArcClick = vi.fn()

    const { container, rerender } = render(
      <CanvasSvgViewport
        mode="rope"
        isPanning={false}
        dragging={null}
        bounds={bounds}
        zoomLevel={1}
        grid={getGridLines(bounds, 1)}
        canvasScale={getCanvasScale(bounds, 1)}
        cfg={cfg}
        activeRope={cfg.ropes[0]}
        ropeSideMode="auto"
        hoverWorldPoint={{ x: 2, y: 1 }}
        hoverTarget={null}
        handleCanvasPointerDown={vi.fn()}
        handleCanvasPointerMove={vi.fn()}
        handleCanvasPointerUp={vi.fn()}
        handleCanvasContextMenu={vi.fn()}
        handleElementPointerDown={vi.fn()}
        handlePulleyContextMenu={vi.fn()}
        handleAnchorContextMenu={vi.fn()}
        handleRopeSegmentContextMenu={vi.fn()}
        handleRopeArcClick={handleRopeArcClick}
      />,
    )

    expect(container.querySelector('[data-preview-element="rope-rubberband"]')).toBeInTheDocument()

    const arcHitPath = container.querySelector('[data-rope-arc="rope-1:1"]')
    expect(arcHitPath).toBeInTheDocument()
    fireEvent.click(arcHitPath!)
    expect(handleRopeArcClick).toHaveBeenCalledWith('rope-1', 1)

    // Beim Hovern über eine andere Rolle wird ein Bogen-Preview inkl. Label angezeigt
    cfg.pulleys.push({
      id: 'p2',
      name: 'R2',
      x: 1,
      y: 0,
      radius: 0.5,
      label: '',
      label_pos: 'above right',
      mount: 'Keine',
      mount_angle: 90,
      mount_length: 0.5,
    })
    rerender(
      <CanvasSvgViewport
        mode="rope"
        isPanning={false}
        dragging={null}
        bounds={getCanvasBounds(cfg)}
        zoomLevel={1}
        grid={getGridLines(getCanvasBounds(cfg), 1)}
        canvasScale={getCanvasScale(getCanvasBounds(cfg), 1)}
        cfg={cfg}
        activeRope={cfg.ropes[0]}
        ropeSideMode="auto"
        hoverWorldPoint={{ x: 1.4, y: 0 }}
        hoverTarget={{ kind: 'pulley', id: 'p2', name: 'R2' }}
        handleCanvasPointerDown={vi.fn()}
        handleCanvasPointerMove={vi.fn()}
        handleCanvasPointerUp={vi.fn()}
        handleCanvasContextMenu={vi.fn()}
        handleElementPointerDown={vi.fn()}
        handlePulleyContextMenu={vi.fn()}
        handleAnchorContextMenu={vi.fn()}
        handleRopeSegmentContextMenu={vi.fn()}
        handleRopeArcClick={handleRopeArcClick}
      />,
    )

    const rubberband = container.querySelector('[data-preview-element="rope-rubberband"]')
    expect(rubberband).toBeInTheDocument()
    expect(rubberband?.querySelectorAll('path').length).toBeGreaterThanOrEqual(2)
    expect(rubberband?.textContent).toMatch(/cw ↻|ccw ↺/)
  })

  it('markiert selektierte Elemente im SVG mit data-selected="true"', () => {
    const cfg = createFixture()
    cfg.ropes = [
      {
        id: 'rope-1',
        name: 'Seil 1',
        style: 'plain',
        color: 'black',
        width: 1,
        path: [
          { name: 'A1', side: 'none' },
          { name: 'R1', side: 'cw' },
        ],
      },
    ]
    const bounds = getCanvasBounds(cfg)
    const commonProps = {
      mode: 'move' as const,
      isPanning: false,
      dragging: null,
      bounds,
      zoomLevel: 1,
      grid: getGridLines(bounds, 1),
      canvasScale: getCanvasScale(bounds, 1),
      cfg,
      activeRope: cfg.ropes[0],
      handleCanvasPointerDown: vi.fn(),
      handleCanvasPointerMove: vi.fn(),
      handleCanvasPointerUp: vi.fn(),
      handleCanvasContextMenu: vi.fn(),
      handleElementPointerDown: vi.fn(),
      handlePulleyContextMenu: vi.fn(),
      handleAnchorContextMenu: vi.fn(),
      handleRopeSegmentContextMenu: vi.fn(),
    }

    const { container, rerender } = render(
      <CanvasSvgViewport {...commonProps} selectedElement={{ kind: 'mass', id: 'm1' }} />,
    )
    expect(container.querySelector('[data-preview-element="mass"]')).toHaveAttribute('data-selected', 'true')

    rerender(<CanvasSvgViewport {...commonProps} selectedElement={{ kind: 'manual_mount', id: 'hm1' }} />)
    expect(container.querySelector('[data-preview-element="manual-mount"]')).toHaveAttribute('data-selected', 'true')

    rerender(
      <CanvasSvgViewport
        {...commonProps}
        selectedElement={{ kind: 'rope_segment', ropeId: 'rope-1', segmentIndex: 1 }}
      />,
    )
    expect(container.querySelector('[data-selected="true"]')).toBeInTheDocument()
  })
})
