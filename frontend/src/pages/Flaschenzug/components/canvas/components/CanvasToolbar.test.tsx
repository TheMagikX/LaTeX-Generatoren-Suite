// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_CONFIG } from '../../../constantsFlasche'
import type { FlaschenzugConfig, RopeSegmentConfig } from '../../../typesFlasche'
import type { CanvasEditorMode, RopeSideMode } from '../../../utilsFlascheCanvas'
import { removeRopeSegment, toggleRopeSegmentSide } from '../utils/mutations'
import { CanvasToolbar } from './CanvasToolbar'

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
      mount: 'Keine',
      mount_angle: 90,
      mount_length: 0.5,
    },
  ],
  anchors: [
    { id: 'a1', name: 'A1', x: -1, y: 4, label: '', shape: 'Kreis', size: 2 },
  ],
  ropes: [
    {
      id: 'r1',
      name: 'Hauptseil',
      style: 'plain',
      color: 'black',
      width: 1,
      path: [
        { name: 'A1', side: 'none' },
        { name: 'R1', side: 'cw' },
      ],
    },
  ],
})

const Harness: React.FC<{ initialMode?: CanvasEditorMode; initialCfg?: FlaschenzugConfig }> = ({
  initialMode = 'rope',
  initialCfg = createFixture(),
}) => {
  const [mode, setMode] = useState<CanvasEditorMode>(initialMode)
  const [cfg, setCfg] = useState<FlaschenzugConfig>(initialCfg)
  const [selectedRopeId, setSelectedRopeId] = useState<string>(cfg.ropes[0]?.id ?? '')
  const [ropeSide, setRopeSide] = useState<RopeSegmentConfig['side']>('cw')
  const [ropeSideMode, setRopeSideMode] = useState<RopeSideMode>('auto')
  const [zoomLevel, setZoomLevel] = useState<number>(1)

  const activeRope = cfg.ropes.find(r => r.id === selectedRopeId) ?? cfg.ropes[0]

  return (
    <div>
      <CanvasToolbar
        mode={mode}
        setMode={setMode}
        zoomLevel={zoomLevel}
        setZoomLevel={setZoomLevel}
        panOffset={{ x: 0, y: 0 }}
        resetView={() => { setZoomLevel(1) }}
        cfg={cfg}
        activeRope={activeRope}
        selectedRopeId={selectedRopeId}
        setSelectedRopeId={setSelectedRopeId}
        addRope={() => {}}
        clearActiveRopePath={() => {
          if (!activeRope) return
          setCfg(c => ({
            ...c,
            ropes: c.ropes.map(r => (r.id === activeRope.id ? { ...r, path: [] } : r)),
          }))
        }}
        toggleActiveRopeSegmentSide={idx => {
          if (!activeRope) return
          setCfg(c => toggleRopeSegmentSide(c, activeRope.id, idx))
        }}
        removeActiveRopeSegment={idx => {
          if (!activeRope) return
          setCfg(c => removeRopeSegment(c, activeRope.id, idx))
        }}
        removeLastActiveRopePoint={() => {
          if (!activeRope || activeRope.path.length === 0) return
          setCfg(c => removeRopeSegment(c, activeRope.id, activeRope.path.length - 1))
        }}
        ropeSide={ropeSide}
        setRopeSide={setRopeSide}
        ropeSideMode={ropeSideMode}
        setRopeSideMode={setRopeSideMode}
      />
      <output data-testid="path-state">
        {activeRope?.path.map(s => `${s.name}:${s.side}`).join(' -> ')}
      </output>
      <output data-testid="side-state">{ropeSide}</output>
      <output data-testid="side-mode-state">{ropeSideMode}</output>
    </div>
  )
}

describe('CanvasToolbar', () => {
  it('blendet Seil-Steuerung außerhalb des Seil-Modus aus und bei Wechsel in Seil ein', async () => {
    const user = userEvent.setup()
    render(<Harness initialMode="move" />)

    expect(screen.queryByLabelText('Aktives Seil')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Aktueller Seilpfad')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Seil' }))
    expect(screen.getByLabelText('Aktives Seil')).toBeInTheDocument()
    expect(screen.getByLabelText('Aktueller Seilpfad')).toBeInTheDocument()
  })

  it('schaltet die Rollen-Seite per Segmented Button und kippt Rollen-Chips per Klick', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    expect(screen.getByTestId('side-mode-state')).toHaveTextContent('auto')
    expect(screen.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'ccw ↺' }))
    expect(screen.getByTestId('side-mode-state')).toHaveTextContent('ccw')
    expect(screen.getByTestId('side-state')).toHaveTextContent('ccw')

    await user.click(screen.getByRole('button', { name: 'Auto' }))
    expect(screen.getByTestId('side-mode-state')).toHaveTextContent('auto')

    // Anker-Chip hat keinen Toggle-Button
    expect(screen.queryByRole('button', { name: 'A1 Richtung umkehren' })).not.toBeInTheDocument()

    // Rollen-Chip kippt cw <-> ccw
    const toggleBtn = screen.getByRole('button', { name: 'R1 Richtung umkehren' })
    await user.click(toggleBtn)
    expect(screen.getByTestId('path-state')).toHaveTextContent('A1:none -> R1:ccw')
    await user.click(toggleBtn)
    expect(screen.getByTestId('path-state')).toHaveTextContent('A1:none -> R1:cw')
  })

  it('entfernt einzelne Segmente über × und das letzte Segment über Zurück', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Letzten Punkt zurück' }))
    expect(screen.getByTestId('path-state')).toHaveTextContent('A1:none')

    await user.click(screen.getByRole('button', { name: 'Pfadpunkt 1 (A1) entfernen' }))
    expect(screen.getByTestId('path-state')).toHaveTextContent('')
    expect(screen.getByRole('button', { name: 'Letzten Punkt zurück' })).toBeDisabled()
  })

  it('markiert ungültige Pfadsegmente mit Diagnose-Tooltip', () => {
    const invalid = createFixture()
    invalid.ropes[0].path = [
      { name: 'A1', side: 'none' },
      { name: 'UNBEKANNT', side: 'cw' },
    ]
    render(<Harness initialCfg={invalid} />)

    const unknownChip = screen.getByText('UNBEKANNT').closest('[title]')
    expect(unknownChip).toHaveAttribute('title', expect.stringContaining('unbekanntes Element'))
  })
})
