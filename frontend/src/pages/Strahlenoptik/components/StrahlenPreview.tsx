// SPDX-License-Identifier: AGPL-3.0-or-later

import { Layers, Flashlight, Radio, FileCode2 } from 'lucide-react'
import { Card, CodeSection, PreviewCard, FloatingToolbar } from '../../../components/ui'
import { copySvgToClipboard } from '../../../utils/clipboard'
import type { StrahlenoptikConfig } from '../typesStrahlen'
import { StrahlenLivePreview } from './StrahlenLivePreview'

export type StrahlenPreviewMode = 'live' | 'latex'

interface StrahlenPreviewProps {
  config: StrahlenoptikConfig
  previewMode: StrahlenPreviewMode
  setPreviewMode: (mode: StrahlenPreviewMode) => void
  latexCode: string | null
  compileData: {
    ok: boolean
    png_base64?: string
    pdf_base64?: string
    svg_base64?: string
    log?: string
  } | null
  isCompiling: boolean
  previewDpi: number
  setPreviewDpi: (dpi: number) => void
}

export const StrahlenPreview = ({
  config,
  previewMode,
  setPreviewMode,
  latexCode,
  compileData,
  isCompiling,
  previewDpi,
  setPreviewDpi
}: StrahlenPreviewProps) => {

  const copyLatexToClipboard = async () => {
    if (latexCode) await navigator.clipboard.writeText(latexCode)
  }

  const downloadPng = () => {
    if (!compileData?.png_base64) return
    const link = document.createElement('a')
    link.href = `data:image/png;base64,${compileData.png_base64}`
    link.download = 'strahlenoptik.png'
    link.click()
  }

  const downloadPdf = () => {
    if (!compileData?.pdf_base64) return
    const link = document.createElement('a')
    link.href = `data:application/pdf;base64,${compileData.pdf_base64}`
    link.download = 'strahlenoptik.pdf'
    link.click()
  }

  const downloadSvg = () => {
    if (!compileData?.svg_base64) return
    const link = document.createElement('a')
    link.href = `data:image/svg+xml;base64,${compileData.svg_base64}`
    link.download = 'strahlenoptik.svg'
    link.click()
  }

  const onCopyPng = async () => {
    if (!compileData?.png_base64) return
    const blob = await (await fetch(`data:image/png;base64,${compileData.png_base64}`)).blob()
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  }

  return (
    <div className="w-[450px] flex flex-col gap-6">
      <Card className="flex-1 flex flex-col p-6 bg-panel border-line relative shadow-2xl overflow-hidden">
        <div className="flex justify-between items-center mb-4 gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Layers size={20} className="text-primary" /> Vorschau
          </h2>
          <div className="inline-flex rounded-lg border border-line bg-raised/60 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setPreviewMode('live')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                previewMode === 'live'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
              title="Schematische Sofort-Vorschau ohne Server-Kompilierung"
            >
              <Radio size={12} /> Live
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('latex')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                previewMode === 'latex'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
              title="Kompilierte XeLaTeX-Vorschau"
            >
              <FileCode2 size={12} /> LaTeX
            </button>
          </div>
        </div>

        {previewMode === 'live' ? (
          <div className="flex-1 min-h-0">
            <StrahlenLivePreview config={config} />
          </div>
        ) : (
          <>
            <CodeSection
              code={latexCode ?? undefined}
              isLoading={isCompiling}
              onCopy={copyLatexToClipboard}
            />

            <div className="flex-1 mt-4">
              <PreviewCard
                isLoading={false}
                isCompiling={isCompiling}
                imgSrc={compileData?.png_base64 ? `data:image/png;base64,${compileData.png_base64}` : null}
                errorLog={compileData?.log || null}
                emptyIcon={<Flashlight size={48} />}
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
              onCopySvg={compileData?.svg_base64 ? () => copySvgToClipboard(compileData.svg_base64!) : undefined}
            />
          </>
        )}
      </Card>
    </div>
  )
}
