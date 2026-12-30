// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { AlertTriangle, Check, Copy, Layers, Package, Table2 } from 'lucide-react'
import { Card, CodeSection, FloatingToolbar, PreviewCard } from '../../../components/ui'
import { copySvgToClipboard } from '../../../utils/clipboard'
import type { CompileResponse } from '../../../api/client'

interface TabellePreviewProps {
  latexCode: string | null
  snippetCode: string | null
  requiredPackages: string[]
  warnings: string[]
  compileData: CompileResponse | null
  isCompiling: boolean
  previewDpi: number
  setPreviewDpi: (dpi: number) => void
}

export const TabellePreview = ({
  latexCode,
  snippetCode,
  requiredPackages,
  warnings,
  compileData,
  isCompiling,
  previewDpi,
  setPreviewDpi,
}: TabellePreviewProps) => {
  const [snippetCopied, setSnippetCopied] = useState(false)

  const downloadPng = () => {
    if (!compileData?.png_base64) return
    const link = document.createElement('a')
    link.href = `data:image/png;base64,${compileData.png_base64}`
    link.download = 'tabelle.png'
    link.click()
  }

  const downloadPdf = () => {
    if (!compileData?.pdf_base64) return
    const link = document.createElement('a')
    link.href = `data:application/pdf;base64,${compileData.pdf_base64}`
    link.download = 'tabelle.pdf'
    link.click()
  }

  const downloadSvg = () => {
    if (!compileData?.svg_base64) return
    const link = document.createElement('a')
    link.href = `data:image/svg+xml;base64,${compileData.svg_base64}`
    link.download = 'tabelle.svg'
    link.click()
  }

  const onCopyPng = async () => {
    if (!compileData?.png_base64) return
    const blob = await (
      await fetch(`data:image/png;base64,${compileData.png_base64}`)
    ).blob()
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  }

  const copySnippet = async () => {
    if (!snippetCode) return
    await navigator.clipboard.writeText(snippetCode)
    setSnippetCopied(true)
    window.setTimeout(() => setSnippetCopied(false), 1800)
  }

  const copyFullLatex = async () => {
    if (!latexCode) return
    await navigator.clipboard.writeText(latexCode)
  }

  return (
    <div className="w-[460px] flex flex-col gap-5 overflow-y-auto pr-2">
      <Card className="flex-none flex flex-col p-6 bg-panel border-line relative shadow-2xl overflow-hidden">
        <div className="flex justify-between items-center gap-3 mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Layers size={20} className="text-primary" /> Vorschau
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copySnippet}
              disabled={!snippetCode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary text-canvas disabled:opacity-40 transition-opacity cursor-pointer"
              title="Nur den tblr/table-Block für TeXstudio kopieren"
            >
              {snippetCopied ? <Check size={14} /> : <Copy size={14} />}
              {snippetCopied ? 'Snippet kopiert' : 'TeXstudio-Snippet'}
            </button>
            {isCompiling && (
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            )}
          </div>
        </div>

        <CodeSection
          code={snippetCode ?? latexCode ?? undefined}
          isLoading={isCompiling}
          onCopy={snippetCode ? copySnippet : copyFullLatex}
        />

        {requiredPackages.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted mr-1">
              <Package size={12} /> Pakete:
            </span>
            {requiredPackages.map(pkg => (
              <span
                key={pkg}
                className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-raised border border-line text-ink"
              >
                {pkg}
              </span>
            ))}
          </div>
        )}

        <div className="flex-1 mt-4">
          <PreviewCard
            isLoading={false}
            isCompiling={isCompiling}
            imgSrc={
              compileData?.png_base64
                ? `data:image/png;base64,${compileData.png_base64}`
                : null
            }
            errorLog={compileData?.log || null}
            emptyIcon={<Table2 size={48} />}
          />
        </div>

        <FloatingToolbar
          dpi={previewDpi}
          setDpi={setPreviewDpi}
          isReady={!!(compileData?.ok && compileData.png_base64)}
          onDownloadPng={downloadPng}
          onDownloadPdf={downloadPdf}
          onDownloadSvg={downloadSvg}
          onCopyPng={onCopyPng}
          onCopySvg={
            compileData?.svg_base64
              ? () => copySvgToClipboard(compileData.svg_base64!)
              : undefined
          }
        />
      </Card>

      {warnings.length > 0 && (
        <Card className="p-4 bg-amber-500/10 border-amber-500/30 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <AlertTriangle size={15} /> Hinweise
          </div>
          <ul className="space-y-1 text-xs text-amber-800 dark:text-amber-200 list-disc pl-4">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
