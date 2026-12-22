// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AiProvider } from '../../context/AiContext'
import * as api from '../../api/client'
import LatexImagePage from './LatexImagePage'

vi.mock('../../components/CodeEditor', () => ({
  CodeEditor: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea aria-label="LaTeX-Code" value={value} onChange={e => onChange(e.target.value)} />
  ),
}))

const MOCK_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

function renderLatexImagePage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AiProvider>
        <LatexImagePage />
      </AiProvider>
    </QueryClientProvider>
  )
}

describe('LatexImagePage Smoke-Test', () => {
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

  it('rendert ohne Fehler und kompiliert über die gemockte API', async () => {
    const user = userEvent.setup()
    const genSpy = vi.spyOn(api, 'generateLatexImage').mockResolvedValue({
      latex: '\\documentclass{standalone}\\begin{document}Test\\end{document}',
    })
    const compileSpy = vi.spyOn(api, 'compileLatex').mockResolvedValue({
      ok: true,
      png_base64: MOCK_PNG_BASE64,
      compile_time: 0.1,
      convert_time: 0.02,
    })

    renderLatexImagePage()

    expect(screen.getByRole('button', { name: /Snippet/i })).toBeInTheDocument()
    const compileBtn = screen.getByRole('button', { name: /Kompilieren/i })
    await user.click(compileBtn)

    await waitFor(() => {
      expect(genSpy).toHaveBeenCalledTimes(1)
      expect(compileSpy).toHaveBeenCalledWith(
        expect.stringContaining('\\begin{document}'),
        600
      )
    })

    expect(await screen.findByAltText('LaTeX Vorschau')).toBeInTheDocument()
  })
})
