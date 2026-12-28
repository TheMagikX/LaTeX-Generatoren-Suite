// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  AlertTriangle,
  ChartArea,
  CheckCircle2,
  Hash,
  Info,
  Layers,
} from 'lucide-react'
import { Card, CodeSection, FloatingToolbar, PreviewCard } from '../../../components/ui'
import { copySvgToClipboard } from '../../../utils/clipboard'
import type { CompileResponse } from '../../../api/client'
import type {
  OutputMode,
  VerteilungenMetrics,
  VerteilungenWarning,
} from '../typesVerteilungen'

interface VerteilungenPreviewProps {
  latexCode: string | null
  compileData: CompileResponse | null
  isCompiling: boolean
  previewDpi: number
  setPreviewDpi: (dpi: number) => void
  outputMode: OutputMode
  onChangeOutputMode: (mode: OutputMode) => void
  metrics: VerteilungenMetrics | null
  warnings: VerteilungenWarning[]
}

const formatDe = (val: number, decimals = 4) =>
  val.toFixed(decimals).replace('.', ',')

export const VerteilungenPreview = ({
  latexCode,
  compileData,
  isCompiling,
  previewDpi,
  setPreviewDpi,
  outputMode,
  onChangeOutputMode,
  metrics,
  warnings,
}: VerteilungenPreviewProps) => {
  const downloadPng = () => {
    if (!compileData?.png_base64) return
    const link = document.createElement('a')
    link.href = `data:image/png;base64,${compileData.png_base64}`
    link.download = 'verteilungen.png'
    link.click()
  }

  const downloadPdf = () => {
    if (!compileData?.pdf_base64) return
    const link = document.createElement('a')
    link.href = `data:application/pdf;base64,${compileData.pdf_base64}`
    link.download = 'verteilungen.pdf'
    link.click()
  }

  const downloadSvg = () => {
    if (!compileData?.svg_base64) return
    const link = document.createElement('a')
    link.href = `data:image/svg+xml;base64,${compileData.svg_base64}`
    link.download = 'verteilungen.svg'
    link.click()
  }

  const onCopyPng = async () => {
    if (!compileData?.png_base64) return
    const blob = await (
      await fetch(`data:image/png;base64,${compileData.png_base64}`)
    ).blob()
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  }

  const copyLatexToClipboard = async () => {
    if (!latexCode) return
    await navigator.clipboard.writeText(latexCode)
  }

  return (
    <div className="w-[450px] flex flex-col gap-6 overflow-y-auto pr-2">
      <Card className="flex-none flex flex-col p-6 bg-panel border-line relative shadow-2xl overflow-hidden">
        <div className="flex justify-between items-center gap-3 mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Layers size={20} className="text-primary" /> Vorschau
          </h2>

          <div className="flex items-center gap-2">
            <div className="flex p-0.5 rounded-lg bg-raised border border-line">
              {(['solution', 'task'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeOutputMode(mode)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    outputMode === mode
                      ? 'bg-primary text-canvas shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {mode === 'solution' ? 'Lösung' : 'Aufgabe'}
                </button>
              ))}
            </div>
            {isCompiling && (
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            )}
          </div>
        </div>

        <CodeSection
          code={latexCode ?? undefined}
          isLoading={isCompiling}
          onCopy={copyLatexToClipboard}
        />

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
            emptyIcon={<ChartArea size={48} />}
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

      {metrics && (
        <Card className="p-6 bg-panel border-line shadow-2xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Hash size={20} className="text-primary" /> Kennwerte
            </h2>
            {metrics.laplace_ok !== null && metrics.laplace_ok !== undefined && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  metrics.laplace_ok
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/35'
                }`}
              >
                {metrics.laplace_ok ? (
                  <>
                    <CheckCircle2 size={12} /> σ &gt; 3 ✓
                  </>
                ) : (
                  <>
                    <AlertTriangle size={12} /> σ ≤ 3
                  </>
                )}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="bg-raised/30 border border-line/60 rounded-lg p-2.5">
              <div className="text-ghost">μ</div>
              <div className="font-semibold text-ink text-sm">
                {formatDe(metrics.mu, 2)}
              </div>
            </div>
            <div className="bg-raised/30 border border-line/60 rounded-lg p-2.5">
              <div className="text-ghost">σ</div>
              <div className="font-semibold text-ink text-sm">
                {formatDe(metrics.sigma, 3)}
              </div>
            </div>
            <div className="bg-raised/30 border border-line/60 rounded-lg p-2.5">
              <div className="text-ghost">σ²</div>
              <div className="font-semibold text-ink text-sm">
                {formatDe(metrics.variance, 3)}
              </div>
            </div>
          </div>

          {(metrics.exact_probability !== null &&
            metrics.exact_probability !== undefined) ||
          (metrics.normal_probability !== null &&
            metrics.normal_probability !== undefined) ? (
            <div className="space-y-1.5 text-xs bg-primary/5 border border-primary/20 rounded-lg p-3">
              {metrics.effective_bounds_label && (
                <div className="text-muted font-medium">
                  Bereich: <span className="text-ink">{metrics.effective_bounds_label}</span>
                </div>
              )}
              {metrics.exact_probability !== null &&
                metrics.exact_probability !== undefined && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted">P_exakt (Binomial):</span>
                    <span className="font-semibold text-ink">
                      {formatDe(metrics.exact_probability, 4)} (
                      {formatDe(metrics.exact_probability * 100, 2)} %)
                    </span>
                  </div>
                )}
              {metrics.normal_probability !== null &&
                metrics.normal_probability !== undefined && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted">
                      P_Normal
                      {metrics.continuity_correction_applied
                        ? ' (mit Stetigkeitskorrektur)'
                        : ''}
                      :
                    </span>
                    <span className="font-semibold text-ink">
                      {formatDe(metrics.normal_probability, 4)} (
                      {formatDe(metrics.normal_probability * 100, 2)} %)
                    </span>
                  </div>
                )}
            </div>
          ) : null}

          <div className="text-xs text-muted flex justify-between border-t border-line/50 pt-2.5">
            <span>Darstellungsbereich:</span>
            <span className="font-mono text-ink">
              [{formatDe(metrics.effective_x_min, 2)}; {formatDe(metrics.effective_x_max, 2)}]
            </span>
          </div>

          {warnings.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {warnings.map((w, idx) => (
                <div
                  key={`${w.code}-${idx}`}
                  className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs leading-relaxed ${
                    w.severity === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300'
                      : 'bg-raised/40 border-line text-muted'
                  }`}
                >
                  {w.severity === 'warning' ? (
                    <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                  ) : (
                    <Info size={13} className="shrink-0 mt-0.5" />
                  )}
                  <span>{w.message}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
