// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import QRPage from './QRPage'

const mockUpdate = vi.fn()
const mockAppend = vi.fn()
const mockDownload = vi.fn()
const mockGetRawData = vi.fn().mockResolvedValue(null)

vi.mock('qr-code-styling', () => {
  return {
    default: class MockQRCodeStyling {
      update = mockUpdate
      append = mockAppend
      download = mockDownload
      getRawData = mockGetRawData
    },
  }
})

describe('QRPage Smoke-Test', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('rendert den QR-Code Generator und initialisiert QRCodeStyling', () => {
    render(<QRPage />)

    expect(screen.getByText('QR-Code Generator Pro')).toBeInTheDocument()
    expect(mockAppend).toHaveBeenCalledTimes(1)
    expect(mockUpdate).toHaveBeenCalledTimes(1)
  })
})
