// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useState } from 'react'
import { AlertCircle, ArrowLeftRight, Divide, PieChart, Plus } from 'lucide-react'
import { Card, PreviewCard, FloatingToolbar, CodeSection } from '../../../components/ui'
import { copySvgToClipboard } from '../../../utils/clipboard'
import type { BruchConfig, CompileResult } from '../typesBruch'
import { getBruchSummary } from '../utilsBruch'

type PreviewMode = 'main' | 'erweitern' | 'kuerzen'

interface BruchPreviewProps {
  config: BruchConfig
  compiledConfig: BruchConfig | null
  isStale: boolean
  isCompiling: boolean
  latexCode: string | null
  erweiternLatex: string | null
  kuerzenLatex: string | null
  mainPreview: CompileResult | null
  erweiternPreview: CompileResult | null
  kuerzenPreview: CompileResult | null
  dpi: number
  setDpi: (dpi: number) => void
}

export function BruchPreview({
  config,
  compiledConfig,
  isStale,
  isCompiling,
  latexCode,
  erweiternLatex,
  kuerzenLatex,
  mainPreview,
  erweiternPreview,
  kuerzenPreview,
  dpi,
  setDpi,
}: BruchPreviewProps) {
  const [activeView, setActiveView] = useState<PreviewMode>('main')

  const showErweiternTab = config.show_erweitern || !!erweiternPreview
  const showKuerzenTab = config.show_kuerzen || !!kuerzenPreview
  const hasMultipleViews = showErweiternTab || showKuerzenTab

  useEffect(() => {
    if (activeView === 'erweitern' && !showErweiternTab) setActiveView('main')
    if (activeView === 'kuerzen' && !showKuerzenTab) setActiveView('main')
  }, [activeView, showErweiternTab, showKuerzenTab])

  const labelCfg = compiledConfig ?? config
  const labelSummary = getBruchSummary(labelCfg.zaehler, labelCfg.nenner)

  const currentPreview =
    activeView === 'erweitern'
      ? erweiternPreview
      : activeView === 'kuerzen'
        ? kuerzenPreview
        : mainPreview

  const currentLatex =
    activeView === 'erweitern'
      ? erweiternLatex
      : activeView === 'kuerzen'
        ? kuerzenLatex
        : latexCode

  const fileSuffix =
    activeView === 'erweitern'
      ? `bruch_${labelCfg.zaehler}_${labelCfg.nenner}_erweitert_${labelCfg.erweiter_faktor}`
      : activeView === 'kuerzen'
        ? `bruch_${labelCfg.zaehler}_${labelCfg.nenner}_gekuerzt`
        : `bruch_${labelCfg.zaehler}_${labelCfg.nenner}`

  const currentTitle =
    activeView === 'erweitern'
      ? `Erweitern: ${labelCfg.zaehler}/${labelCfg.nenner} → ${labelCfg.zaehler * labelCfg.erweiter_faktor}/${labelCfg.nenner * labelCfg.erweiter_faktor}`
      : activeView === 'kuerzen'
        ? labelSummary.canReduce
          ? `Kürzen: ${labelCfg.zaehler}/${labelCfg.nenner} → ${labelSummary.reducedZ}/${labelSummary.reducedN}`
          : `Kürzen: ${labelCfg.zaehler}/${labelCfg.nenner}`
        : `Hauptansicht: ${labelCfg.zaehler}/${labelCfg.nenner}`

  const emptyIcon =
    activeView === 'erweitern' ? (
      <Plus size={48} />
    ) : activeView === 'kuerzen' ? (
      <Divide size={48} />
    ) : (
      <PieChart size={48} />
    )

  const downloadPng = () => {
    if (!currentPreview?.png_base64) return
    const link = document.createElement('a')
    link.href = `data:image/png;base64,${currentPreview.png_base64}`
    link.download = `${fileSuffix}.png`
    link.click()
  }

  const downloadPdf = () => {
    if (!currentPreview?.pdf_base64) return
    const link = document.createElement('a')
    link.href = `data:application/pdf;base64,${currentPreview.pdf_base64}`
    link.download = `${fileSuffix}.pdf`
    link.click()
  }

  const downloadSvg = () => {
    if (!currentPreview?.svg_base64) return
    const link = document.createElement('a')
    link.href = `data:image/svg+xml;base64,${currentPreview.svg_base64}`
    link.download = `${fileSuffix}.svg`
    link.click()
  }

  const onCopyPng = async () => {
    if (!currentPreview?.png_base64) return
    const response = await fetch(`data:image/png;base64,${currentPreview.png_base64}`)
    const blob = await response.blob()
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  }

  const viewTabs: { id: PreviewMode; label: string; show: boolean }[] = [
    { id: 'main', label: 'Hauptansicht', show: true },
    { id: 'erweitern', label: 'Erweitern', show: showErweiternTab },
    { id: 'kuerzen', label: 'Kürzen', show: showKuerzenTab },
  ]

  return (
    <div className="w-[500px] shrink-0 flex flex-col gap-4 sticky top-0 h-full overflow-y-auto pb-20">
      {hasMultipleViews && (
        <div className="flex items-center gap-1 p-1 bg-raised border border-line rounded-xl shrink-0">
          {viewTabs
            .filter((t) => t.show)
            .map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeView === tab.id
                    ? 'bg-primary text-canvas shadow-sm'
                    : 'text-muted hover:text-ink hover:bg-overlay/60'
                }`}
              >
                {tab.id === 'erweitern' && <ArrowLeftRight size={13} />}
                {tab.id === 'kuerzen' && <Divide size={13} />}
                {tab.label}
              </button>
            ))}
        </div>
      )}

      {isStale && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-500 text-xs shrink-0">
          <AlertCircle size={14} className="shrink-0" />
          <span>Einstellungen geändert – klicke auf <strong>Generieren</strong>, um die Vorschau zu aktualisieren.</span>
        </div>
      )}

      <Card className="flex-1 flex flex-col min-h-[380px]">
        <div className="p-4 border-b border-line flex justify-between items-center bg-panel/50">
          <span className="text-sm font-bold text-ink flex items-center gap-2">
            {currentTitle}
          </span>
        </div>
        <PreviewCard
          isLoading={false}
          isCompiling={isCompiling}
          imgSrc={currentPreview?.ok ? `data:image/png;base64,${currentPreview.png_base64}` : null}
          errorLog={currentPreview?.ok ? null : (currentPreview?.log ?? null)}
          emptyIcon={emptyIcon}
        />
      </Card>

      <CodeSection
        isLoading={isCompiling}
        code={currentLatex ?? undefined}
        onCopy={() => navigator.clipboard.writeText(currentLatex || '')}
      />

      <FloatingToolbar
        dpi={dpi}
        setDpi={setDpi}
        isReady={!!(currentPreview?.ok && currentPreview.png_base64)}
        onDownloadPng={downloadPng}
        onDownloadPdf={downloadPdf}
        onDownloadSvg={downloadSvg}
        onCopyPng={onCopyPng}
        onCopySvg={
          currentPreview?.svg_base64
            ? () => copySvgToClipboard(currentPreview.svg_base64!)
            : undefined
        }
      />
    </div>
  )
}
