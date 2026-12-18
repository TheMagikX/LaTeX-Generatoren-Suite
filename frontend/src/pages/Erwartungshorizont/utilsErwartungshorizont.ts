// SPDX-License-Identifier: AGPL-3.0-or-later

import JSZip from 'jszip'
import { b64ToUint8Array, copyPngToClipboard, copySvgToClipboard } from '../../utils/clipboard'

export { b64ToUint8Array, copyPngToClipboard, copySvgToClipboard }

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const downloadFileFromBase64 = (base64: string, filename: string, mimeType: string): void => {
  const bytes = b64ToUint8Array(base64)
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType })
  downloadBlob(blob, filename)
}

export interface ZipExportData {
  pages_png_base64?: string[]
  pages_svg_base64?: string[]
  pages_pdf_base64?: string[]
  pdf_base64?: string
  latexCode?: string | null
}

export const indexToSubtaskLetter = (index: number): string => {
  const safeIndex = Math.max(0, Math.floor(index))
  let n = safeIndex
  let result = ''
  while (n >= 0) {
    result = String.fromCharCode(97 + (n % 26)) + result
    n = Math.floor(n / 26) - 1
  }
  return result
}

export const downloadZipArchive = async (data: ZipExportData, baseFilename: string = 'erwartungshorizont'): Promise<void> => {
  const zip = new JSZip()
  const pngPages = data.pages_png_base64 ?? []
  const svgPages = data.pages_svg_base64 ?? []
  const pdfPages = data.pages_pdf_base64 ?? []

  // Add individual PNGs
  pngPages.forEach((b64, index) => {
    const letter = indexToSubtaskLetter(index)
    zip.file(`Teilaufgabe_${letter}.png`, b64ToUint8Array(b64))
  })

  // Add individual SVGs if available
  svgPages.forEach((b64, index) => {
    const letter = indexToSubtaskLetter(index)
    zip.file(`Teilaufgabe_${letter}.svg`, b64ToUint8Array(b64))
  })

  // Add individual single-page PDFs if available
  pdfPages.forEach((b64, index) => {
    const letter = indexToSubtaskLetter(index)
    zip.file(`Teilaufgabe_${letter}.pdf`, b64ToUint8Array(b64))
  })

  // Add complete document PDF if available
  if (data.pdf_base64) {
    zip.file(`${baseFilename}_gesamt.pdf`, b64ToUint8Array(data.pdf_base64))
  }

  // Add LaTeX source file
  if (data.latexCode) {
    zip.file(`${baseFilename}.tex`, data.latexCode)
  }

  const content = await zip.generateAsync({ type: 'blob' })
  downloadBlob(content, `${baseFilename}.zip`)
}
