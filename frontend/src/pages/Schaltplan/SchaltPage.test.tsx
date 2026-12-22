// SPDX-License-Identifier: AGPL-3.0-or-later

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SchaltPage from './SchaltPage'

const mockGenerateSchaltplan = vi.fn()
const mockCompileLatex = vi.fn()

vi.mock('../../api/client', () => ({
  generateSchaltplan: (...args: unknown[]) => mockGenerateSchaltplan(...args),
  compileLatex: (...args: unknown[]) => mockCompileLatex(...args),
  extractApiErrorMessage: (_err: unknown, fallback: string) => fallback,
}))

vi.mock('../../components/PresetManager', () => ({
  PresetManager: () => <div data-testid="preset-manager-mock" />,
}))

describe('SchaltPage outdated preview indicator', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockGenerateSchaltplan.mockResolvedValue({ latex: '\\begin{circuitikz}\\end{circuitikz}' })
    mockCompileLatex.mockResolvedValue({ ok: true, png_base64: 'ZmFrZQ==' })
  })

  it('shows the outdated badge after config changes and clears it after recompiling', async () => {
    const user = userEvent.setup()
    render(<SchaltPage />)

    expect(screen.queryByText(/Vorschau veraltet/i)).not.toBeInTheDocument()

    const compileButton = screen.getByRole('button', { name: /Kompilieren/i })
    await user.click(compileButton)

    await waitFor(() => {
      expect(mockCompileLatex).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText(/Vorschau veraltet/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Knotenpunkte' }))
    expect(screen.getByText(/Vorschau veraltet – neu kompilieren/i)).toBeInTheDocument()

    await user.click(compileButton)
    await waitFor(() => {
      expect(mockCompileLatex).toHaveBeenCalledTimes(2)
    })
    expect(screen.queryByText(/Vorschau veraltet/i)).not.toBeInTheDocument()
  })
})
