// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { copyPngToClipboard, copySvgToClipboard } from './clipboard'

describe('clipboard utilities', () => {
  const originalClipboard = navigator.clipboard
  const originalClipboardItem = globalThis.ClipboardItem

  beforeEach(() => {
    class MockClipboardItem {
      data: Record<string, Blob>
      constructor(data: Record<string, Blob>) {
        this.data = data
      }
    }
    vi.stubGlobal('ClipboardItem', MockClipboardItem)
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        write: vi.fn().mockResolvedValue(undefined),
        writeText: vi.fn().mockResolvedValue(undefined),
      },
      configurable: true,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      configurable: true,
    })
    if (originalClipboardItem) {
      globalThis.ClipboardItem = originalClipboardItem
    }
    vi.restoreAllMocks()
  })

  it('kopiert SVG als image/svg+xml und text/plain in die Zwischenablage', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="5" r="4"/></svg>'
    const svgB64 = btoa(svg)

    const ok = await copySvgToClipboard(svgB64)

    expect(ok).toBe(true)
    expect(navigator.clipboard.write).toHaveBeenCalledTimes(1)
    const items = (navigator.clipboard.write as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(items[0].data['image/svg+xml']).toBeInstanceOf(Blob)
    expect(items[0].data['text/plain']).toBeInstanceOf(Blob)
  })

  it('fällt auf writeText zurück, wenn ClipboardItem für image/svg+xml fehlschlägt', async () => {
    ;(navigator.clipboard.write as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('NotSupportedError'))
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
    const svgB64 = btoa(svg)

    const ok = await copySvgToClipboard(svgB64)

    expect(ok).toBe(true)
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(svg)
  })

  it('gibt false zurück, wenn Base64-Dekodierung fehlschlägt', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const ok = await copySvgToClipboard('!!!invalid-base64!!!')
    expect(ok).toBe(false)
  })

  it('kopiert PNG als image/png in die Zwischenablage', async () => {
    const pngB64 = btoa('png-bytes')
    const ok = await copyPngToClipboard(pngB64)

    expect(ok).toBe(true)
    expect(navigator.clipboard.write).toHaveBeenCalledTimes(1)
    const items = (navigator.clipboard.write as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(items[0].data['image/png']).toBeInstanceOf(Blob)
  })
})
