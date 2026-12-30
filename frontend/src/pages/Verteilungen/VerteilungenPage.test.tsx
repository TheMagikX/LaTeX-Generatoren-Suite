// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AiProvider } from '../../context/AiContext'
import * as api from '../../api/client'
import VerteilungenPage from './VerteilungenPage'

const MOCK_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

function renderVerteilungenPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AiProvider>
        <VerteilungenPage />
      </AiProvider>
    </QueryClientProvider>
  )
}

describe('VerteilungenPage Smoke- & Interaktionstests', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()

    vi.spyOn(api, 'getAiConfig').mockResolvedValue({
      active_provider: 'gemini',
      has_gemini_key: false,
      masked_gemini_key: null,
      gemini_default_model: 'gemini-2.5-flash',
      gemini_models: [],
    })
    vi.spyOn(api, 'getAiStatus').mockResolvedValue({
      available: false,
      models: [],
    })
  })

  it('rendert Standardwerte (Binomial n=20, p=0.4) und schaltet auf Normalverteilung um', async () => {
    const user = userEvent.setup()
    renderVerteilungenPage()

    expect(screen.getByText('Stichprobenumfang n')).toBeInTheDocument()
    expect(screen.getByText('Trefferwahrscheinlichkeit p')).toBeInTheDocument()
    expect(screen.getByText(/Laplace-Bedingung/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Normalverteilung' }))

    expect(screen.queryByText('Stichprobenumfang n')).not.toBeInTheDocument()
    expect(screen.getByText('Erwartungswert μ')).toBeInTheDocument()
    expect(screen.getByText(/Standardabweichung σ/i)).toBeInTheDocument()
  })

  it('zeigt Laplace-Warnung bei kleinem n und aktiviertem Normal-Overlay', async () => {
    const user = userEvent.setup()
    renderVerteilungenPage()

    const overlayLabel = screen.getByText('Normalverteilung überlagern')
    await user.click(overlayLabel)

    expect(
      screen.getByText(/nähert diese Binomialverteilung nur ungenau an/i)
    ).toBeInTheDocument()
  })

  it('kompiliert über die gemockte API, zeigt Kennwerte und unterstützt Aufgabe/Lösung-Umschalter', async () => {
    const user = userEvent.setup()
    const genSpy = vi.spyOn(api, 'generateVerteilungen').mockResolvedValue({
      latex: '\\documentclass{standalone}\\begin{document}\\begin{tikzpicture}\\end{tikzpicture}\\end{document}',
      metrics: {
        distribution_type: 'binomial',
        mu: 8,
        variance: 4.8,
        sigma: 2.19089,
        laplace_ok: false,
        exact_probability: 0.7469,
        normal_probability: null,
        continuity_correction_applied: false,
        effective_bounds_label: '6 ≤ X ≤ 10',
        effective_x_min: -0.5,
        effective_x_max: 20.5,
        effective_y_max: 0.25,
        bars_grouped: false,
        bar_group_size: 1,
        warnings: [],
      },
      warnings: [],
    })
    const compileSpy = vi.spyOn(api, 'compileLatex').mockResolvedValue({
      ok: true,
      png_base64: MOCK_PNG_BASE64,
      compile_time: 0.1,
      convert_time: 0.02,
    })

    renderVerteilungenPage()

    const compileBtn = screen.getByRole('button', { name: /Kompilieren/i })
    await user.click(compileBtn)

    await waitFor(() => {
      expect(genSpy).toHaveBeenCalledTimes(1)
      expect(compileSpy).toHaveBeenCalledWith(
        expect.stringContaining('\\begin{tikzpicture}'),
        600
      )
    })

    expect(await screen.findByText('Kennwerte')).toBeInTheDocument()
    expect(screen.getByText(/0,7469/)).toBeInTheDocument()
    expect(screen.getByText(/σ ≤ 3/)).toBeInTheDocument()

    // Switch preview toggle to Aufgabe -> triggers re-compile with output_mode='task'
    const taskButtons = screen.getAllByRole('button', { name: 'Aufgabe' })
    await user.click(taskButtons[taskButtons.length - 1])

    await waitFor(() => {
      expect(genSpy).toHaveBeenCalledTimes(2)
      expect(genSpy.mock.calls[1][0].output_mode).toBe('task')
    })
  })

  it('steuert show_label für X- und Y-Achse im Stil-Tab', async () => {
    const user = userEvent.setup()
    const genSpy = vi.spyOn(api, 'generateVerteilungen').mockResolvedValue({
      latex: '\\documentclass{standalone}\\begin{document}\\begin{tikzpicture}\\end{tikzpicture}\\end{document}',
      metrics: {
        distribution_type: 'binomial',
        mu: 8,
        variance: 4.8,
        sigma: 2.19089,
        laplace_ok: false,
        exact_probability: 0.7469,
        normal_probability: null,
        continuity_correction_applied: false,
        effective_bounds_label: '6 ≤ X ≤ 10',
        effective_x_min: -0.5,
        effective_x_max: 20.5,
        effective_y_max: 0.25,
        bars_grouped: false,
        bar_group_size: 1,
        warnings: [],
      },
      warnings: [],
    })
    vi.spyOn(api, 'compileLatex').mockResolvedValue({
      ok: true,
      png_base64: MOCK_PNG_BASE64,
      compile_time: 0.1,
      convert_time: 0.02,
    })

    renderVerteilungenPage()

    await user.click(screen.getByRole('button', { name: /Stil/i }))
    await user.click(screen.getByRole('button', { name: 'X-Achse' }))

    const switches = screen.getAllByText('Achsenbeschriftung anzeigen')
    expect(switches).toHaveLength(2)
    await user.click(switches[0])

    await user.click(screen.getByRole('button', { name: /Kompilieren/i }))
    await waitFor(() => {
      expect(genSpy).toHaveBeenCalledTimes(1)
      expect(genSpy.mock.calls[0][0].x_axis.show_label).toBe(true)
      expect(genSpy.mock.calls[0][0].y_axis.show_label).toBe(false)
    })
  })
})
