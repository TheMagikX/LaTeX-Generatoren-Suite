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
})
