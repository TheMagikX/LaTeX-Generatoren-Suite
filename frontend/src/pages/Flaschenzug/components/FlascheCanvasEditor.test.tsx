// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_CONFIG } from '../constantsFlasche'
import type { FlaschenzugConfig } from '../typesFlasche'
import { FlascheCanvasEditor } from './FlascheCanvasEditor'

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
  anchors: [{ id: 'a1', name: 'A1', x: -1, y: 4, label: '', shape: 'Kreis', size: 2 }],
  masses: [{ id: 'm1', ref: 'R1', name: 'M1', length: 1, width: 0.8, height: 0.6, label: 'm1', relation: 'Links' }],
  ropes: [],
})

const Harness: React.FC = () => {
  const [cfg, setCfg] = useState<FlaschenzugConfig>(createFixture())
  return (
    <div>
      <FlascheCanvasEditor cfg={cfg} setCfg={setCfg} />
      <output data-testid="mass-count">{cfg.masses.length}</output>
    </div>
  )
}

describe('FlascheCanvasEditor selection & keyboard shortcuts', () => {
  it('selektiert eine Masse per Klick, ignoriert Backspace im Input und löscht mit Entf außerhalb', async () => {
    const user = userEvent.setup()
    const { container } = render(<Harness />)

    const massGroup = container.querySelector('[data-preview-element="mass"]')
    expect(massGroup).toBeInTheDocument()

    fireEvent.pointerDown(massGroup!, { button: 0 })
    expect(screen.getByTestId('canvas-inspector')).toBeInTheDocument()
    expect(screen.getByText(/Massestück: m1/i)).toBeInTheDocument()

    // Im fokussierten Input darf Backspace/Delete die Masse NICHT löschen
    const labelInput = screen.getByLabelText('Label')
    await user.click(labelInput)
    await user.keyboard('{Backspace}{Delete}')
    expect(screen.getByTestId('mass-count')).toHaveTextContent('1')

    // Fokus aus dem Input nehmen -> Delete löscht das selektierte Element
    labelInput.blur()
    fireEvent.keyDown(window, { key: 'Delete' })
    expect(screen.getByTestId('mass-count')).toHaveTextContent('0')
    expect(screen.queryByTestId('canvas-inspector')).not.toBeInTheDocument()
  })

  it('hebt Selektion und Nicht-Bewegen-Modus schrittweise mit Esc auf', async () => {
    const user = userEvent.setup()
    const { container } = render(<Harness />)

    const massGroup = container.querySelector('[data-preview-element="mass"]')
    fireEvent.pointerDown(massGroup!, { button: 0 })
    expect(screen.getByTestId('canvas-inspector')).toBeInTheDocument()

    // Erstes Esc hebt die Selektion auf
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('canvas-inspector')).not.toBeInTheDocument()

    // In den Seil-Modus wechseln -> Esc wechselt zurück zu Bewegen
    await user.click(screen.getByRole('button', { name: 'Seil' }))
    expect(screen.getByLabelText('Aktives Seil')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByLabelText('Aktives Seil')).not.toBeInTheDocument()
  })
})
