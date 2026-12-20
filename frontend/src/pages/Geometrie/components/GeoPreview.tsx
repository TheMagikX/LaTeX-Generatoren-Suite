// SPDX-License-Identifier: AGPL-3.0-or-later

import { FileCode2, Radio, Triangle } from 'lucide-react'
import { CodeSection, PreviewCard, FloatingToolbar } from '../../../components/ui'
import { copySvgToClipboard } from '../../../utils/clipboard'
import type { Config } from '../typesGeo'
import { GeoLivePreview } from './GeoLivePreview'

export type GeoPreviewMode = 'live' | 'latex'

interface GeoPreviewProps {
  cfg: Config
  previewMode: GeoPreviewMode
  setPreviewMode: (mode: GeoPreviewMode) => void
  latexCode?: string
  isCompiling: boolean
  compileResult: {
    ok: boolean; png_base64?: string; pdf_base64?: string; svg_base64?: string; log?: string
  } | null
  dpi: number
  setDpi: (dpi: number) => void
  onDownloadPng: () => void
  onDownloadPdf: () => void
  onDownloadSvg: () => void
  onCopyPng: () => void
}

export const GeoPreview = ({
  cfg,
  previewMode,
  setPreviewMode,
  latexCode,
  isCompiling,
  compileResult,
  dpi,
  setDpi,
  onDownloadPng,
  onDownloadPdf,
  onDownloadSvg,
  onCopyPng
}: GeoPreviewProps) => {
  return (
    <div className="flex-1 w-full max-w-full h-full min-w-0 min-h-0 flex flex-col gap-4 pb-24 pr-2 overflow-y-auto overflow-x-hidden relative">
      <div className="flex items-center justify-between pt-1">
        <span className="text-sm font-semibold text-ink/90">Vorschau</span>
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
        <GeoLivePreview cfg={cfg} />
      ) : (
        <>
          <div className="shrink-0 min-h-[580px] flex flex-col">
            <PreviewCard
              isLoading={false}
              isCompiling={isCompiling}
              imgSrc={compileResult?.png_base64 ? `data:image/png;base64,${compileResult.png_base64}` : null}
              errorLog={compileResult?.log || null}
              emptyIcon={<Triangle size={48} />}
            />
          </div>

          <CodeSection
            code={latexCode}
            isLoading={isCompiling}
            onCopy={async () => {
              if (latexCode) await navigator.clipboard.writeText(latexCode)
            }}
          />

          <FloatingToolbar
            dpi={dpi}
            setDpi={setDpi}
            isReady={!!(compileResult?.ok && compileResult.png_base64)}
            onDownloadPng={onDownloadPng}
            onDownloadPdf={onDownloadPdf}
            onDownloadSvg={onDownloadSvg}
            onCopyPng={onCopyPng}
            onCopySvg={compileResult?.svg_base64 ? () => copySvgToClipboard(compileResult.svg_base64!) : undefined}
          />
        </>
      )}
    </div>
  )
}
