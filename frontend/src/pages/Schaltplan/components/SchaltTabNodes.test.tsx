// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG } from '../constantsSchalt'
import type { SchaltplanConfig } from '../typesSchalt'
import { SchaltTabNodes } from './SchaltTabNodes'

function Wrapper({ initial }: { initial: SchaltplanConfig }) {
  const [config, setConfig] = useState<SchaltplanConfig>(initial)
  return (
    <div>
      <SchaltTabNodes config={config} setConfig={setConfig} />
      <pre data-testid="config-json">{JSON.stringify(config)}</pre>
    </div>
  )
}

const SAMPLE_CONFIG: SchaltplanConfig = {
  ...DEFAULT_CONFIG,
  nodes: [
    { id: 'n1', name: 'A', x: 0, y: 0 },
    { id: 'n2', name: 'B', x: 3, y: 0 },
  ],
  components: [
    { id: 'c1', type_name: 'Widerstand (R)', from_node: 'A', to_node: 'B', label: 'R1', value: '100Ω', style: '' },
  ],
}

describe('SchaltTabNodes', () => {
  it('renames a node and cascades to linked components', async () => {
    const user = userEvent.setup()
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    const inputA = screen.getByLabelText('Name von Knoten A')
    await user.clear(inputA)
    await user.type(inputA, 'K1{Enter}')

    const updated: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(updated.nodes.map(n => n.name)).toEqual(['K1', 'B'])
    expect(updated.components[0]).toMatchObject({ from_node: 'K1', to_node: 'B' })
  })

  it('blocks empty and duplicate node names with inline error', async () => {
    const user = userEvent.setup()
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    const inputA = screen.getByLabelText('Name von Knoten A')
    await user.clear(inputA)
    await user.keyboard('{Enter}')
    expect(screen.getByText(/Name darf nicht leer sein/i)).toBeInTheDocument()

    await user.type(inputA, 'B{Enter}')
    expect(screen.getByText(/existiert bereits/i)).toBeInTheDocument()

    const updated: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(updated.nodes.map(n => n.name)).toEqual(['A', 'B'])
  })

  it('updates node coordinates inline', () => {
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    const xInput = screen.getByLabelText('X von Knoten A')
    fireEvent.change(xInput, { target: { value: '2.5' } })

    const updated: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(updated.nodes[0].x).toBe(2.5)
  })

  it('clears all nodes via inline confirmation without window.confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm')
    const user = userEvent.setup()
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    await user.click(screen.getByRole('button', { name: 'Alle löschen' }))
    expect(confirmSpy).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Ja, löschen' }))
    const updated: SchaltplanConfig = JSON.parse(screen.getByTestId('config-json').textContent || '{}')
    expect(updated.nodes).toHaveLength(0)
    expect(updated.components).toHaveLength(0)
    confirmSpy.mockRestore()
  })
})
