// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../constantsSchalt'
import type { SchaltplanConfig } from '../typesSchalt'
import { SchaltCanvasEditor } from './SchaltCanvasEditor'

function Wrapper({ initial }: { initial: SchaltplanConfig }) {
  const [config, setConfig] = useState<SchaltplanConfig>(initial)
  return (
    <div>
      <SchaltCanvasEditor config={config} setConfig={setConfig} />
      <pre data-testid="config-json">{JSON.stringify(config)}</pre>
    </div>
  )
}

const SAMPLE_CONFIG: SchaltplanConfig = {
  ...DEFAULT_CONFIG,
  nodes: [
    { id: 'n1', name: 'A', x: 1, y: 2 },
    { id: 'n2', name: 'B', x: 4, y: 2 },
  ],
  components: [
    { id: 'c1', type_name: 'Widerstand (R)', from_node: 'A', to_node: 'B', label: 'R1', value: '100Ω', style: '' },
  ],
}

describe('SchaltCanvasEditor', () => {
  it('renders directly without an outer collapsible Accordion', () => {
    render(<Wrapper initial={SAMPLE_CONFIG} />)
    expect(screen.queryByRole('button', { name: /Visueller Editor/i })).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Visueller Schaltplan-Editor' })).toBeInTheDocument()
  })

  it('loads example circuits from the empty state with unique IDs', async () => {
    const user = userEvent.setup()
    render(<Wrapper initial={DEFAULT_CONFIG} />)

    expect(screen.getByText(/Auf das Raster klicken oder mit einer Vorlage starten/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Einfacher Stromkreis' }))

    const updated: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(updated.nodes).toHaveLength(4)
    expect(updated.components).toHaveLength(4)
    const allIds = [...updated.nodes.map(n => n.id), ...updated.components.map(c => c.id)]
    expect(new Set(allIds).size).toBe(allIds.length)
    expect(screen.queryByText(/Auf das Raster klicken/i)).not.toBeInTheDocument()
  })

  it('switches to component mode when selecting a symbol from the palette', async () => {
    const user = userEvent.setup()
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    await user.click(screen.getByRole('button', { name: 'Bewegen' }))
    const resistorBtn = screen.getByRole('button', { name: 'Widerstand (R)' })
    await user.click(resistorBtn)

    expect(resistorBtn).toHaveAttribute('aria-pressed', 'true')
  })

  it('selects component on left click in move mode and edits via inspector', async () => {
    const user = userEvent.setup()
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    await user.click(screen.getByRole('button', { name: 'Bewegen' }))
    const compGroup = screen.getByTestId('component-c1')
    fireEvent.pointerDown(compGroup, { button: 0 })

    expect(compGroup).toHaveAttribute('data-selected', 'true')

    const labelInput = screen.getByLabelText('Bezeichnung', { selector: '#inspector-comp-label' })
    await user.clear(labelInput)
    await user.type(labelInput, 'R42')

    const updated1: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(updated1.components[0].label).toBe('R42')

    await user.click(screen.getByRole('button', { name: 'Richtung umkehren' }))
    const updated2: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(updated2.components[0]).toMatchObject({ from_node: 'B', to_node: 'A' })
  })

  it('guards keyboard shortcuts while typing inside an input and supports Delete/R/Esc/1-3 outside', async () => {
    const user = userEvent.setup()
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    await user.keyboard('1')
    fireEvent.pointerDown(screen.getByTestId('component-c1'), { button: 0 })

    const labelInput = screen.getByLabelText('Bezeichnung', { selector: '#inspector-comp-label' })
    await user.click(labelInput)
    await user.keyboard('r')
    await user.keyboard('{Backspace}')

    const whileTyping: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(whileTyping.components).toHaveLength(1)
    expect(whileTyping.components[0]).toMatchObject({ from_node: 'A', to_node: 'B' })

    labelInput.blur()
    await user.keyboard('r')
    const afterR: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(afterR.components[0]).toMatchObject({ from_node: 'B', to_node: 'A' })

    await user.keyboard('{Delete}')
    const afterDelete: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(afterDelete.components).toHaveLength(0)
  })
})
