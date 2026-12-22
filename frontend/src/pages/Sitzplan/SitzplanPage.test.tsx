// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as api from '../../api/client'
import SitzplanPage from './SitzplanPage'
import { DEFAULT_SITZPLAN_CONFIG } from './constantsSitz'

function renderSitzplanPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <SitzplanPage />
    </QueryClientProvider>
  )
}

describe('SitzplanPage Smoke-Test', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('deaktiviert Berechnen ohne Schüler und ruft solveSitzplan mit Schülern auf', async () => {
    const user = userEvent.setup()
    const solveSpy = vi.spyOn(api, 'solveSitzplan').mockResolvedValue({
      assignment: { '0,0': 0 },
      report: [
        {
          Schüler: 'Anna',
          Reihe: 1,
          Spalte: 1,
          'Front erfüllt': '-',
          'Neben erfüllt': '-',
          'Nicht erfüllte Wünsche': '-',
          'Abneigungen eingehalten': 'Ja',
        },
      ],
      per_student_report: {
        Anna: {
          wanted_neighbors: [],
          neighbors_ok: [],
          violates_dislike: false,
          front_wish: false,
          front_ok: false,
        },
      },
      solver_used: 'ortools',
    })

    const { unmount } = renderSitzplanPage()
    expect(screen.getByRole('button', { name: '👥 Schüler' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Berechnen/i })).toBeDisabled()
    unmount()

    localStorage.setItem(
      'sitzplan_config',
      JSON.stringify({
        ...DEFAULT_SITZPLAN_CONFIG,
        students: [
          {
            name: 'Anna',
            wants_front: false,
            wants_neighbors: [],
            dislikes_neighbors: [],
          },
        ],
      })
    )

    renderSitzplanPage()
    const calcBtn = screen.getByRole('button', { name: /Berechnen/i })
    expect(calcBtn).not.toBeDisabled()

    await user.click(calcBtn)

    await waitFor(() => {
      expect(solveSpy).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText('Anna')).toBeInTheDocument()
  })
})
