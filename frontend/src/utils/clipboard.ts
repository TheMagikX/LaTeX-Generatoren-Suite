// SPDX-License-Identifier: AGPL-3.0-or-later

export const b64ToUint8Array = (base64: string): Uint8Array => {
  const binaryString = window.atob(base64)
  const len = binaryString.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }
  return bytes
}

export const copyPngToClipboard = async (base64: string): Promise<boolean> => {
  try {
    const bytes = b64ToUint8Array(base64)
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' })
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob })
    ])
    return true
  } catch (err) {
    console.error('Failed to copy PNG to clipboard:', err)
    return false
  }
}

export const copySvgToClipboard = async (svgBase64: string): Promise<boolean> => {
  try {
    const bytes = b64ToUint8Array(svgBase64)
    const svgText = new TextDecoder('utf-8').decode(bytes)
    const svgBlob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/svg+xml' })
    const textBlob = new Blob([svgText], { type: 'text/plain' })

    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'image/svg+xml': svgBlob,
          'text/plain': textBlob,
        })
      ])
      return true
    } catch {
      // Fallback: write text directly (e.g. if browser rejects image/svg+xml in ClipboardItem)
      await navigator.clipboard.writeText(svgText)
      return true
    }
  } catch (err) {
    console.error('Failed to copy SVG to clipboard:', err)
    return false
  }
}
