// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FloatingToolbar } from './ui'

describe('FloatingToolbar', () => {
  it('rendert PNG kopieren und SVG kopieren und ruft die jeweiligen Handler auf', async () => {
    const onCopyPng = vi.fn().mockResolvedValue(undefined)
    const onCopySvg = vi.fn().mockResolvedValue(true)

    render(
      <FloatingToolbar
        dpi={300}
        setDpi={vi.fn()}
        isReady={true}
        onDownloadPng={vi.fn()}
        onDownloadSvg={vi.fn()}
        onDownloadPdf={vi.fn()}
        onCopyPng={onCopyPng}
        onCopySvg={onCopySvg}
      />
    )

    const pngBtn = screen.getByRole('button', { name: 'PNG kopieren' })
    const svgBtn = screen.getByRole('button', { name: 'SVG kopieren' })

    expect(pngBtn).not.toBeDisabled()
    expect(svgBtn).not.toBeDisabled()

    fireEvent.click(svgBtn)
    await waitFor(() => {
      expect(onCopySvg).toHaveBeenCalledTimes(1)
      expect(screen.getByText('Kopiert!')).toBeInTheDocument()
    })

    fireEvent.click(pngBtn)
    await waitFor(() => {
      expect(onCopyPng).toHaveBeenCalledTimes(1)
    })
  })

  it('deaktiviert SVG kopieren, wenn isReady false ist oder onCopySvg fehlt', () => {
    const { rerender } = render(
      <FloatingToolbar
        dpi={300}
        setDpi={vi.fn()}
        isReady={false}
        onDownloadPng={vi.fn()}
        onCopyPng={vi.fn()}
        onCopySvg={vi.fn()}
      />
    )

    expect(screen.getByRole('button', { name: 'SVG kopieren' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'PNG kopieren' })).toBeDisabled()

    rerender(
      <FloatingToolbar
        dpi={300}
        setDpi={vi.fn()}
        isReady={true}
        onDownloadPng={vi.fn()}
        onCopyPng={vi.fn()}
      />
    )

    expect(screen.getByRole('button', { name: 'SVG kopieren' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'PNG kopieren' })).not.toBeDisabled()
  })
})
