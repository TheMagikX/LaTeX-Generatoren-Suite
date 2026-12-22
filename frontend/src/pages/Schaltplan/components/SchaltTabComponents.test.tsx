// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../constantsSchalt'
import type { SchaltplanConfig } from '../typesSchalt'
import { SchaltTabComponents } from './SchaltTabComponents'

function Wrapper({ initial }: { initial: SchaltplanConfig }) {
  const [config, setConfig] = useState<SchaltplanConfig>(initial)
  return (
    <div>
      <SchaltTabComponents config={config} setConfig={setConfig} />
      <pre data-testid="config-json">{JSON.stringify(config.components)}</pre>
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
    { id: 'g1', type_name: 'Masse (Ground)', from_node: 'A', to_node: '', label: '', value: '', style: '' },
  ],
}

describe('SchaltTabComponents', () => {
  it('uses unified Bezeichnung and Wert field labels', () => {
    render(<Wrapper initial={SAMPLE_CONFIG} />)
    expect(screen.getAllByText('Bezeichnung').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Wert').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText(/Name \(l=\)/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Wert \(a=\)/)).not.toBeInTheDocument()
  })

  it('reverses two-pole components and disables reverse for Masse (Ground)', async () => {
    const user = userEvent.setup()
    render(<Wrapper initial={SAMPLE_CONFIG} />)

    const reverseButtons = screen.getAllByRole('button', { name: /Richtung umkehren/i })
    expect(reverseButtons).toHaveLength(2)
    expect(reverseButtons[0]).not.toBeDisabled()
    expect(reverseButtons[1]).toBeDisabled()

    await user.click(reverseButtons[0])

    const updated = JSON.parse(screen.getByTestId('config-json').textContent || '[]')
    expect(updated[0]).toMatchObject({ id: 'c1', from_node: 'B', to_node: 'A' })
  })
})
