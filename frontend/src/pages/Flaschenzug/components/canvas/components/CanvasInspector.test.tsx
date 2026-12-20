// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_CONFIG } from '../../../constantsFlasche'
import type { FlaschenzugConfig } from '../../../typesFlasche'
import type { SelectedCanvasElement } from '../types'
import { CanvasInspector } from './CanvasInspector'

const createFixture = (): FlaschenzugConfig => ({
  ...DEFAULT_CONFIG,
  pulleys: [
    {
      id: 'p1',
      name: 'R1',
      x: 0,
      y: 2,
      radius: 0.5,
      label: 'Oben',
      label_pos: 'above right',
      mount: 'Keine',
      mount_angle: 90,
      mount_length: 0.5,
    },
  ],
  anchors: [{ id: 'a1', name: 'A1', x: -1, y: 4, label: 'Decke', shape: 'Kreis', size: 2 }],
  ropes: [
    {
      id: 'r1',
      name: 'Seil 1',
      style: 'plain',
      color: 'black',
      width: 1,
      path: [
        { name: 'A1', side: 'none' },
        { name: 'R1', side: 'cw' },
      ],
    },
  ],
  masses: [
    { id: 'm1', ref: 'R1', name: 'M1', length: 1, width: 0.8, height: 0.6, label: 'm', relation: 'Links' },
  ],
  manual_mounts: [{ id: 'hm1', x1: 0, y1: 0, x2: 1, y2: 0, type: 'Einseitig' }],
})

const Harness: React.FC<{ initialSelection: SelectedCanvasElement | null }> = ({
  initialSelection,
}) => {
  const [cfg, setCfg] = useState<FlaschenzugConfig>(createFixture())
  const [sel, setSel] = useState<SelectedCanvasElement | null>(initialSelection)
  return (
    <div>
      <CanvasInspector
        mode="move"
        selectedElement={sel}
        onClearSelection={() => setSel(null)}
        cfg={cfg}
        setCfg={setCfg}
      />
      <output data-testid="cfg-snapshot">
        {JSON.stringify({
          pulleys: cfg.pulleys.map(p => p.name),
          path: cfg.ropes[0]?.path.map(s => `${s.name}:${s.side}`),
          massRef: cfg.masses[0]?.ref,
          massRel: cfg.masses[0]?.relation,
          mountType: cfg.manual_mounts[0]?.type,
          mountCount: cfg.manual_mounts.length,
        })}
      </output>
      <output data-testid="sel-state">{sel ? sel.kind : 'none'}</output>
    </div>
  )
}

describe('CanvasInspector', () => {
  it('zeigt ohne Selektion den kompakten Bedienungshinweis', () => {
    render(<Harness initialSelection={null} />)
    expect(screen.queryByTestId('canvas-inspector')).not.toBeInTheDocument()
    expect(screen.getByText(/Schnell-Inspektor/i)).toBeInTheDocument()
  })

  it('benennt eine Rolle kaskadierend um und löscht sie sauber', async () => {
    const user = userEvent.setup()
    render(<Harness initialSelection={{ kind: 'pulley', id: 'p1' }} />)

    const nameInput = screen.getByLabelText('Name')
    await user.clear(nameInput)
    await user.type(nameInput, 'R_top')

    const snap = JSON.parse(screen.getByTestId('cfg-snapshot').textContent || '{}')
    expect(snap.pulleys).toEqual(['R_top'])
    expect(snap.path).toEqual(['A1:none', 'R_top:cw'])
    expect(snap.massRef).toBe('R_top')

    await user.click(screen.getByRole('button', { name: 'Rolle löschen' }))
    expect(screen.getByTestId('sel-state')).toHaveTextContent('none')
    expect(JSON.parse(screen.getByTestId('cfg-snapshot').textContent || '{}').pulleys).toEqual([])
  })

  it('erzwingt Mitte beim Umhängen einer Masse an einen Anker und deaktiviert Position', async () => {
    const user = userEvent.setup()
    render(<Harness initialSelection={{ kind: 'mass', id: 'm1' }} />)

    await user.selectOptions(screen.getByLabelText('Aufhängepunkt'), 'A1')
    expect(screen.getByLabelText('Position')).toBeDisabled()
    const snap = JSON.parse(screen.getByTestId('cfg-snapshot').textContent || '{}')
    expect(snap.massRef).toBe('A1')
    expect(snap.massRel).toBe('Mitte')
  })

  it('aktualisiert und löscht manuelle Halterungen', async () => {
    const user = userEvent.setup()
    render(<Harness initialSelection={{ kind: 'manual_mount', id: 'hm1' }} />)

    await user.selectOptions(screen.getByLabelText('Typ'), 'Zweiseitig')
    expect(JSON.parse(screen.getByTestId('cfg-snapshot').textContent || '{}').mountType).toBe('Zweiseitig')

    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    expect(JSON.parse(screen.getByTestId('cfg-snapshot').textContent || '{}').mountCount).toBe(0)
  })

  it('kehrt die Umlaufrichtung eines selektierten Seilsegments um', async () => {
    const user = userEvent.setup()
    render(<Harness initialSelection={{ kind: 'rope_segment', ropeId: 'r1', segmentIndex: 1 }} />)

    await user.click(screen.getByRole('button', { name: 'Umkehren' }))
    expect(JSON.parse(screen.getByTestId('cfg-snapshot').textContent || '{}').path).toEqual([
      'A1:none',
      'R1:ccw',
    ])
  })
})
