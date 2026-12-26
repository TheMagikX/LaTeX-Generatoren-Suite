// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { ChevronDown, ChevronRight, Copy, Trash2, RotateCcw, Check, Pipette } from 'lucide-react'
import { Card, Switch, Button, Field, Input, NumberInput, Collapsible } from '../../../../components/ui'
import { IntegralHelper, ShadeStyleEditor, StrokeStyleBar, resolveDisplayHex } from '../KoordControls'
import { NODE_FONT_SIZES } from './KoordNodeCard'
import { StyleCopyMenu } from '../StyleCopyMenu'
import { COLOR_PRESETS, LINE_STYLE_PRESETS, LINE_WIDTH_OPTIONS } from '../../constantsStylePresets'
import type { Config, Plot, ShadeConfig, BetweenConfig, SlopeConfig, TangentConfig } from '../../typesKoord'

const PLOT_LABEL_ANCHOR_OPTIONS = [
  { value: 'above', label: 'Oben (above)' },
  { value: 'below', label: 'Unten (below)' },
  { value: 'left', label: 'Links (left)' },
  { value: 'right', label: 'Rechts (right)' },
  { value: 'above left', label: 'Oben links (above left)' },
  { value: 'above right', label: 'Oben rechts (above right)' },
  { value: 'below left', label: 'Unten links (below left)' },
  { value: 'below right', label: 'Unten rechts (below right)' },
  { value: 'center', label: 'Zentriert (center)' },
]

interface KoordPlotCardProps {
  plot: Plot
  index: number
  config: Config
  expanded: boolean
  onToggleExpand: () => void
  onUpdate: (key: keyof Plot, value: unknown) => void
  onDuplicate: () => void
  onRemove: () => void
  onAddPlot: (plot: Plot) => void
  subTab: string
  onSetSubTab: (tab: string) => void
  onCopyStyle?: () => void
  onPasteStyle?: () => void
  onApplyStyleToAll?: () => void
  hasCopiedStyle?: boolean
}

export const KoordPlotCard = ({
  plot, index, config, expanded, onToggleExpand, onUpdate, onDuplicate, onRemove, onAddPlot, subTab, onSetSubTab,
  onCopyStyle, onPasteStyle, onApplyStyleToAll, hasCopiedStyle
}: KoordPlotCardProps) => {

  const [collapsedShades, setCollapsedShades] = useState<Record<number, boolean>>({})
  const [collapsedBetweens, setCollapsedBetweens] = useState<Record<number, boolean>>({})
  const [collapsedSlopes, setCollapsedSlopes] = useState<Record<number, boolean>>({})
  const [collapsedTangents, setCollapsedTangents] = useState<Record<number, boolean>>({})

  const toggleShadeCollapse = (si: number) =>
    setCollapsedShades(prev => ({ ...prev, [si]: !prev[si] }))
  const toggleBetweenCollapse = (bi: number) =>
    setCollapsedBetweens(prev => ({ ...prev, [bi]: !prev[bi] }))
  const toggleSlopeCollapse = (si: number) =>
    setCollapsedSlopes(prev => ({ ...prev, [si]: !prev[si] }))
  const toggleTangentCollapse = (ti: number) =>
    setCollapsedTangents(prev => ({ ...prev, [ti]: !prev[ti] }))

  const updateShade = (si: number, key: keyof ShadeConfig, value: unknown) => {
    const sh = [...plot.shades]; sh[si] = { ...sh[si], [key]: value }; onUpdate('shades', sh)
  }
  const addShade = () => onUpdate('shades', [...plot.shades, { show: true, a: config.xmin, b: config.xmax, fill: '#2563eb', pattern: 'none', pattern_distance: 3.0, alpha: 0.35, draw: 'none', draw_show: false, draw_color: null }])
  const removeShade = (si: number) => onUpdate('shades', plot.shades.filter((_, i) => i !== si))

  const updateBetween = (bi: number, key: keyof BetweenConfig, value: unknown) => {
    const bt = [...plot.betweens]; bt[bi] = { ...bt[bi], [key]: value }; onUpdate('betweens', bt)
  }
  const addBetween = () => {
    const other = config.plots.findIndex((_, i) => i !== index); if (other === -1) return
    onUpdate('betweens', [...plot.betweens, { show: true, other_index: other, a: config.xmin, b: config.xmax, fill: '#10b981', pattern: 'none', pattern_distance: 3.0, alpha: 0.35, draw: 'none', draw_show: false, draw_color: null }])
  }
  const removeBetween = (bi: number) => onUpdate('betweens', plot.betweens.filter((_, i) => i !== bi))

  const updateSlope = (si: number, key: keyof SlopeConfig, value: unknown) => {
    const sl = [...plot.slopes]; sl[si] = { ...sl[si], [key]: value }; onUpdate('slopes', sl)
  }
  const addSlope = () => onUpdate('slopes', [...plot.slopes, { show: true, x0: 1.0, dx: 1.0, color: '#1e293b', line_width: 'very thick', line_style: 'solid', custom_style: '', style: 'black, very thick', label_show: true, label_x: '$\\Delta x$', label_y: '$\\Delta y$', label_style: 'font=\\scriptsize' }])
  const removeSlope = (si: number) => onUpdate('slopes', plot.slopes.filter((_, i) => i !== si))

  const updateTangent = (ti: number, key: keyof TangentConfig, value: unknown) => {
    const ta = [...(plot.tangents ?? [])]; ta[ti] = { ...ta[ti], [key]: value }; onUpdate('tangents', ta)
  }
  const addTangent = () => onUpdate('tangents', [...(plot.tangents ?? []), { show: true, x0: 1.0, xmin: null, xmax: null, color: '#ef4444', line_width: 'very thick', line_style: 'solid', custom_style: '', style: 'red, very thick', is_normal: false, label_show: false, label_text: '', label_pos: 0.5 }])
  const removeTangent = (ti: number) => onUpdate('tangents', (plot.tangents ?? []).filter((_, i) => i !== ti))

  const copyTangentToPlot = (ti: number) => {
    const t = plot.tangents[ti]
    const func = plot.func
    const x0 = t.x0
    const eps = 0.001
    const m_expr = `(((${func.replace(/x/g, `(${x0}+${eps})`)}) - (${func.replace(/x/g, `(${x0}-${eps})`)}))/(2*${eps}))`
    const y0_expr = `(${func.replace(/x/g, `(${x0})`)})`
    let finalFunc: string
    if (t.is_normal) {
      finalFunc = `(-1/((${m_expr}) + 0.0000001)) * (x - ${x0}) + ${y0_expr}`
    } else {
      finalFunc = `${m_expr} * (x - ${x0}) + ${y0_expr}`
    }
    onAddPlot({
      show: true,
      func: finalFunc,
      color: t.color || '#ef4444',
      line_width: t.line_width || 'very thick',
      line_style: t.line_style || 'solid',
      custom_style: t.custom_style || '',
      xmin: t.xmin,
      xmax: t.xmax,
      label_show: Boolean(t.label_show && t.label_text),
      label_text: t.label_text,
      label_pos: t.label_pos,
      label_anchor: 'above',
      label_sloped: true,
      label_font_size: '\\small',
      label_bg_white: true,
      label_inner_sep: 1.0,
      label_custom_style: '',
      label_style: 'above, sloped, font=\\small, fill=white, inner sep=1pt',
      shades: [],
      betweens: [],
      slopes: [],
      tangents: [],
    })
  }

  const others = config.plots.map((p, idx) => ({ idx, func: p.func })).filter(p => p.idx !== index)
  const currentColor = plot.color || '#1e293b'
  const currentLineWidth = plot.line_width || 'very thick'
  const currentLineStyle = plot.line_style || 'solid'
  const isCustomColor = !COLOR_PRESETS.some(cp => cp.color.toLowerCase() === currentColor.toLowerCase())

  return (
    <Card className="border-line bg-canvas/40 overflow-hidden transition-all hover:border-rim">
      <div role="button" tabIndex={0} onClick={onToggleExpand} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onToggleExpand()} className="w-full flex items-center gap-3 p-3 text-left hover:bg-raised/20 transition-colors cursor-pointer">
        {expanded ? <ChevronDown size={14} className="text-primary shrink-0" /> : <ChevronRight size={14} className="text-ghost shrink-0" />}
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20 shadow-xs"
            style={{ backgroundColor: currentColor }}
          />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-ink">Plot {index + 1}</span>
            {!expanded && <span className="text-metadata truncate max-w-[200px]">{plot.func || '(leer)'}</span>}
          </div>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
          <Switch checked={plot.show} onChange={(v: boolean) => onUpdate('show', v)} />
          {onCopyStyle && (
            <StyleCopyMenu
              onCopyStyle={onCopyStyle}
              onPasteStyle={onPasteStyle}
              onApplyToAll={onApplyStyleToAll}
              hasCopiedStyle={hasCopiedStyle}
              itemTypeName="Funktion"
            />
          )}
          <Button onClick={onDuplicate} className="bg-primary/10 hover:bg-primary text-primary hover:text-white p-2" title="Duplizieren">
            <Copy size={15} />
          </Button>
          <Button onClick={onRemove} className="bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white p-2">
            <Trash2 size={15} />
          </Button>
        </div>
      </div>
      {expanded && (
        <div className="px-4 pb-4 border-t border-line/50 space-y-4 pt-4">
          {/* 1. Funktion f(x) */}
          <Field label="Funktion f(x)">
            <Input
              value={plot.func}
              onChange={e => onUpdate('func', e.target.value)}
              placeholder="z. B. 0.5*x^2 - 2 oder sin(deg(x))"
              className="h-9 font-mono text-xs"
            />
          </Field>

          {/* 2. Stil-Leiste: Farbe, Linienstärke & Linienstil in einer Zeile */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-raised/20 p-2.5 rounded-xl border border-line/40">
            {/* Farbe */}
            <div className="flex items-center gap-1.5">
              {COLOR_PRESETS.map(cp => {
                const isActive = currentColor.toLowerCase() === cp.color.toLowerCase()
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => onUpdate('color', cp.color)}
                    className={`w-6 h-6 rounded-full border transition-all flex items-center justify-center cursor-pointer ${
                      isActive
                        ? 'ring-2 ring-primary ring-offset-1 ring-offset-panel scale-110 border-white/40 shadow-xs'
                        : 'border-black/20 hover:scale-105 opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: cp.color }}
                    title={cp.label}
                  >
                    {isActive && <Check size={11} className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]" strokeWidth={3} />}
                  </button>
                )
              })}
              <label
                className={`h-6 px-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-all ml-0.5 ${
                  isCustomColor
                    ? 'border-primary bg-primary/20 ring-2 ring-primary/40 text-primary shadow-xs'
                    : 'border-line hover:border-rim bg-panel/90 text-ghost hover:text-ink'
                }`}
                title={`Eigene Farbe wählen (Farbpipette, aktuell: ${currentColor})`}
              >
                <Pipette size={12} className={isCustomColor ? 'text-primary' : 'text-muted'} />
                <span
                  className="w-3 h-3 rounded-full border border-black/20 shrink-0 shadow-2xs"
                  style={{ backgroundColor: currentColor }}
                />
                <input
                  type="color"
                  value={currentColor.startsWith('#') ? currentColor : '#1e293b'}
                  onChange={e => onUpdate('color', e.target.value)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="h-4 w-px bg-line/60 hidden sm:block" />

            {/* Linienstärke */}
            <div>
              <select
                value={currentLineWidth}
                onChange={e => onUpdate('line_width', e.target.value)}
                className="px-2.5 py-1 bg-panel border border-line rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer h-7"
                title="Linienstärke"
              >
                {LINE_WIDTH_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-4 w-px bg-line/60 hidden sm:block" />

            {/* Linienstil */}
            <div className="flex items-center gap-1">
              {LINE_STYLE_PRESETS.map(lsp => {
                const isActive = currentLineStyle === lsp.value
                return (
                  <button
                    key={lsp.id}
                    type="button"
                    onClick={() => onUpdate('line_style', lsp.value)}
                    className={`h-7 px-2.5 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                      isActive
                        ? 'border-primary ring-2 ring-primary/40 bg-primary/20 text-primary shadow-xs'
                        : 'border-line/70 hover:border-rim bg-panel/70 text-muted hover:text-ink'
                    }`}
                    title={lsp.label}
                  >
                    <svg width="26" height="6" viewBox="0 0 26 6" className="overflow-visible">
                      <line
                        x1="1"
                        y1="3"
                        x2="25"
                        y2="3"
                        stroke="currentColor"
                        strokeWidth={isActive ? '2.5' : '1.8'}
                        strokeDasharray={lsp.dashArray}
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )
              })}
            </div>
          </div>

          <Collapsible title="Weitere Optionen (Definitionsbereich, TikZ-Code, Labels, Flächen...)" defaultOpen={false}>
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Definitionsbereich (von x)">
                  <div className="flex items-center gap-1.5">
                    <NumberInput
                      step="0.1"
                      value={plot.xmin ?? ''}
                      placeholder={String(config.xmin).replace('.', ',')}
                      onChange={e => onUpdate('xmin', e.target.value !== '' ? parseFloat(e.target.value) : null)}
                      className="h-9 flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdate('xmin', null)}
                      disabled={plot.xmin === null || plot.xmin === undefined}
                      title="Auf Basis-Einstellung zurücksetzen"
                      className="h-9 px-2.5 rounded-lg bg-raised border border-line text-ghost hover:text-primary hover:border-primary/40 disabled:opacity-30 disabled:pointer-events-none transition-all flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                </Field>
                <Field label="Definitionsbereich (Bis x)">
                  <div className="flex items-center gap-1.5">
                    <NumberInput
                      step="0.1"
                      value={plot.xmax ?? ''}
                      placeholder={String(config.xmax).replace('.', ',')}
                      onChange={e => onUpdate('xmax', e.target.value !== '' ? parseFloat(e.target.value) : null)}
                      className="h-9 flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdate('xmax', null)}
                      disabled={plot.xmax === null || plot.xmax === undefined}
                      title="Auf Basis-Einstellung zurücksetzen"
                      className="h-9 px-2.5 rounded-lg bg-raised border border-line text-ghost hover:text-primary hover:border-primary/40 disabled:opacity-30 disabled:pointer-events-none transition-all flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                </Field>
              </div>

              <Field label="Zusätzliche TikZ-Optionen (z. B. smooth, samples=200)">
                <Input
                  value={plot.custom_style ?? ''}
                  onChange={e => onUpdate('custom_style', e.target.value)}
                  placeholder="z. B. smooth, opacity=0.8"
                  className="h-9 text-xs font-mono"
                />
              </Field>

              <div className="border border-line rounded-xl overflow-hidden bg-panel/30 shadow-sm">
                <div className="flex bg-panel/80 border-b border-line/60 p-1 gap-1">
                  {(['label', 'shades', 'betweens', 'slopes', 'tangents'] as const).map(t => (
                    <button key={t} onClick={() => onSetSubTab(t)}
                      className={`flex-1 py-1.5 rounded-lg text-caption tracking-tighter transition-all cursor-pointer ${
                        subTab === t
                          ? 'bg-raised text-primary font-bold shadow-sm border border-line/60'
                          : 'text-ghost hover:text-ink hover:bg-raised/40'
                      }`}>
                      {t === 'label'
                        ? ((plot.label_show ?? Boolean(plot.label_text)) && plot.label_text ? 'Label •' : 'Label')
                        : t === 'shades'
                        ? `Flächen (${plot.shades.length})`
                        : t === 'betweens'
                        ? `Zw.-Fl. (${plot.betweens.length})`
                        : t === 'slopes'
                        ? `Steig. (${plot.slopes.length})`
                        : `Tan/Norm (${(plot.tangents ?? []).length})`}
                    </button>
                  ))}
                </div>

                <div className="p-3 space-y-3 [overflow-anchor:none]">
                  {subTab === 'label' && (() => {
                    const labelShow = plot.label_show ?? Boolean(plot.label_text)
                    const labelAnchor = plot.label_anchor ?? 'above'
                    const labelSloped = plot.label_sloped ?? true
                    const labelFontSize = plot.label_font_size ?? '\\small'
                    const labelBgWhite = plot.label_bg_white ?? true
                    const labelInnerSep = plot.label_inner_sep ?? 1.0
                    const isCustomFont = !NODE_FONT_SIZES.some(opt => opt.value === labelFontSize)
                    const isCustomAnchor = !PLOT_LABEL_ANCHOR_OPTIONS.some(opt => opt.value === labelAnchor)

                    return (
                      <div className="space-y-3">
                        <Switch
                          checked={labelShow}
                          onChange={(v: boolean) => onUpdate('label_show', v)}
                          label="Beschriftung anzeigen"
                          description="Funktionslabel direkt an der Kurve einblenden"
                        />

                        {labelShow && (
                          <div className="space-y-3 pt-1">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <Field label="Text (LaTeX)" className="sm:col-span-2">
                                <Input
                                  value={plot.label_text}
                                  onChange={e => onUpdate('label_text', e.target.value)}
                                  placeholder="z. B. $f(x)$"
                                  className="h-8 text-xs font-mono"
                                />
                              </Field>
                              <Field label="Rel. Pos. (0–1)">
                                <NumberInput
                                  step="0.05"
                                  min="0"
                                  max="1"
                                  value={plot.label_pos}
                                  onChange={e => {
                                    const v = parseFloat(e.target.value)
                                    onUpdate('label_pos', Number.isNaN(v) ? 0.6 : Math.max(0, Math.min(1, v)))
                                  }}
                                  className="h-8 text-xs"
                                />
                              </Field>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-raised/20 p-2.5 rounded-xl border border-line/40">
                              <Field label="Positionierung">
                                <select
                                  value={labelAnchor}
                                  onChange={e => onUpdate('label_anchor', e.target.value)}
                                  className="w-full h-8 px-2 bg-panel border border-line rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
                                >
                                  {PLOT_LABEL_ANCHOR_OPTIONS.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                  {isCustomAnchor && labelAnchor && (
                                    <option value={labelAnchor}>{labelAnchor} (Benutzerdefiniert)</option>
                                  )}
                                </select>
                              </Field>
                              <Field label="Schriftgröße">
                                <select
                                  value={labelFontSize}
                                  onChange={e => onUpdate('label_font_size', e.target.value)}
                                  className="w-full h-8 px-2 bg-panel border border-line rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
                                >
                                  {NODE_FONT_SIZES.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                  {isCustomFont && labelFontSize && (
                                    <option value={labelFontSize}>{labelFontSize} (Benutzerdefiniert)</option>
                                  )}
                                </select>
                              </Field>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 bg-raised/20 p-2.5 rounded-xl border border-line/40">
                              <Switch
                                checked={labelSloped}
                                onChange={(v: boolean) => onUpdate('label_sloped', v)}
                                label="An Kurve neigen"
                              />
                              <div className="flex items-center gap-3">
                                <Switch
                                  checked={labelBgWhite}
                                  onChange={(v: boolean) => onUpdate('label_bg_white', v)}
                                  label="Weißer Hintergrund"
                                />
                                {labelBgWhite && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] uppercase tracking-wider text-ghost font-semibold whitespace-nowrap">Abstand (pt)</span>
                                    <NumberInput
                                      step="0.5"
                                      min="0"
                                      value={labelInnerSep}
                                      onChange={e => {
                                        const v = parseFloat(e.target.value)
                                        onUpdate('label_inner_sep', Number.isNaN(v) ? 1.0 : Math.max(0, v))
                                      }}
                                      className="h-7 w-[74px] text-xs"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>

                            <Field label="Zusätzliche TikZ-Optionen (optional)">
                              <Input
                                value={plot.label_custom_style ?? ''}
                                onChange={e => onUpdate('label_custom_style', e.target.value)}
                                placeholder="z. B. yshift=2pt, text=red"
                                className="h-8 text-xs font-mono"
                              />
                            </Field>
                          </div>
                        )}
                      </div>
                    )
                  })()}

                  {subTab === 'shades' && (
                    <div className="space-y-3">
                      <Button onClick={addShade} className="w-full py-1.5 bg-raised hover:bg-overlay text-caption tracking-wider text-ink border border-line/50">Fläche +</Button>
                      {plot.shades.map((sh, j) => {
                        const isCollapsed = !!collapsedShades[j]
                        const aDisp = String(sh.a ?? config.xmin).replace('.', ',')
                        const bDisp = String(sh.b ?? config.xmax).replace('.', ',')
                        const alphaPct = Math.round((Number.isNaN(Number(sh.alpha)) ? 0.5 : Math.max(0, Math.min(1, Number(sh.alpha)))) * 100)
                        return (
                          <div key={j} className={`bg-raised/30 rounded-xl border border-line/40 overflow-hidden transition-opacity ${sh.show ? '' : 'opacity-65'}`}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleShadeCollapse(j)}
                              onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleShadeCollapse(j)}
                              className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-raised/40 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isCollapsed ? <ChevronRight size={13} className="text-ghost shrink-0" /> : <ChevronDown size={13} className="text-primary shrink-0" />}
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                  style={{ backgroundColor: resolveDisplayHex(sh.fill) }}
                                />
                                <span className="text-caption tracking-widest shrink-0">Fläche {j + 1}</span>
                                {isCollapsed && (
                                  <span className="text-[11px] text-ghost truncate">
                                    [{aDisp}; {bDisp}] · {alphaPct} %{sh.pattern && sh.pattern !== 'none' ? ` · ${sh.pattern}` : ''}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                                <Switch checked={sh.show} onChange={(v: boolean) => updateShade(j, 'show', v)} className="scale-90 origin-right" />
                                <button onClick={() => removeShade(j)} className="text-caption text-red-400/60 hover:text-red-400 p-1 cursor-pointer">Löschen</button>
                              </div>
                            </div>
                            {!isCollapsed && (
                              <div className="px-3 pb-3 pt-2 border-t border-line/30 space-y-2.5">
                                <div className="grid grid-cols-2 gap-2">
                                  <Field label="a"><NumberInput step="0.1" value={sh.a ?? config.xmin} onChange={e => updateShade(j, 'a', parseFloat(e.target.value))} className="h-7 text-xs" /></Field>
                                  <Field label="b"><NumberInput step="0.1" value={sh.b ?? config.xmax} onChange={e => updateShade(j, 'b', parseFloat(e.target.value))} className="h-7 text-xs" /></Field>
                                </div>
                                <ShadeStyleEditor
                                  fill={sh.fill}
                                  alpha={sh.alpha}
                                  pattern={sh.pattern}
                                  patternDistance={sh.pattern_distance}
                                  draw={sh.draw}
                                  drawShow={sh.draw_show}
                                  drawColor={sh.draw_color}
                                  onChangeFill={v => updateShade(j, 'fill', v)}
                                  onChangeAlpha={v => updateShade(j, 'alpha', v)}
                                  onChangePattern={v => updateShade(j, 'pattern', v)}
                                  onChangePatternDistance={v => updateShade(j, 'pattern_distance', v)}
                                  onChangeDrawShow={v => updateShade(j, 'draw_show', v)}
                                  onChangeDrawColor={v => updateShade(j, 'draw_color', v)}
                                />
                                <IntegralHelper func={plot.func} a={sh.a ?? config.xmin} b={sh.b ?? config.xmax} />
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {subTab === 'betweens' && (
                    <div className="space-y-3">
                      <Button onClick={addBetween} disabled={others.length === 0} className="w-full py-1.5 bg-raised hover:bg-overlay text-caption tracking-wider disabled:opacity-30 text-ink border border-line/50">Zwischen-Fläche +</Button>
                      {plot.betweens.map((bt, j) => {
                        const isCollapsed = !!collapsedBetweens[j]
                        const aDisp = String(bt.a ?? config.xmin).replace('.', ',')
                        const bDisp = String(bt.b ?? config.xmax).replace('.', ',')
                        const alphaPct = Math.round((Number.isNaN(Number(bt.alpha ?? 0.5)) ? 0.5 : Math.max(0, Math.min(1, Number(bt.alpha ?? 0.5)))) * 100)
                        return (
                          <div key={j} className={`bg-raised/30 rounded-xl border border-line/40 overflow-hidden transition-opacity ${bt.show ? '' : 'opacity-65'}`}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleBetweenCollapse(j)}
                              onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleBetweenCollapse(j)}
                              className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-raised/40 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isCollapsed ? <ChevronRight size={13} className="text-ghost shrink-0" /> : <ChevronDown size={13} className="text-primary shrink-0" />}
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                  style={{ backgroundColor: resolveDisplayHex(bt.fill) }}
                                />
                                <span className="text-caption tracking-widest shrink-0">Zw.-Fläche {j + 1}</span>
                                {isCollapsed && (
                                  <span className="text-[11px] text-ghost truncate">
                                    Plot {bt.other_index + 1} · [{aDisp}; {bDisp}] · {alphaPct} %
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                                <Switch checked={bt.show} onChange={(v: boolean) => updateBetween(j, 'show', v)} className="scale-90 origin-right" />
                                <button onClick={() => removeBetween(j)} className="text-caption text-red-400/60 hover:text-red-400 p-1 cursor-pointer">Löschen</button>
                              </div>
                            </div>
                            {!isCollapsed && (
                              <div className="px-3 pb-3 pt-2 border-t border-line/30 space-y-2.5">
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                  <Field label="Gegen Plot" className="sm:col-span-2">
                                    <select value={bt.other_index} onChange={e => updateBetween(j, 'other_index', parseInt(e.target.value))}
                                      className="w-full px-2 py-1 bg-canvas border border-line rounded-md text-metadata text-ink focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer h-7">
                                      {others.map(p => <option key={p.idx} value={p.idx}>Plot {p.idx + 1}: {p.func || '(leer)'}</option>)}
                                    </select>
                                  </Field>
                                  <Field label="a"><NumberInput step="0.1" value={bt.a ?? config.xmin} onChange={e => updateBetween(j, 'a', parseFloat(e.target.value))} className="h-7 text-xs" /></Field>
                                  <Field label="b"><NumberInput step="0.1" value={bt.b ?? config.xmax} onChange={e => updateBetween(j, 'b', parseFloat(e.target.value))} className="h-7 text-xs" /></Field>
                                </div>
                                <ShadeStyleEditor
                                  fill={bt.fill}
                                  alpha={bt.alpha ?? 0.5}
                                  pattern={bt.pattern}
                                  patternDistance={bt.pattern_distance}
                                  draw={bt.draw}
                                  drawShow={bt.draw_show}
                                  drawColor={bt.draw_color}
                                  onChangeFill={v => updateBetween(j, 'fill', v)}
                                  onChangeAlpha={v => updateBetween(j, 'alpha', v)}
                                  onChangePattern={v => updateBetween(j, 'pattern', v)}
                                  onChangePatternDistance={v => updateBetween(j, 'pattern_distance', v)}
                                  onChangeDrawShow={v => updateBetween(j, 'draw_show', v)}
                                  onChangeDrawColor={v => updateBetween(j, 'draw_color', v)}
                                />
                                <IntegralHelper
                                  func={`abs((${plot.func}) - (${config.plots[bt.other_index]?.func || '0'}))`}
                                  a={bt.a ?? config.xmin}
                                  b={bt.b ?? config.xmax}
                                />
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {subTab === 'slopes' && (
                    <div className="space-y-3">
                      <Button onClick={addSlope} className="w-full py-1.5 bg-raised hover:bg-overlay text-caption tracking-wider text-ink border border-line/50">Steigungsdreieck +</Button>
                      {plot.slopes.map((sl, j) => {
                        const isCollapsed = !!collapsedSlopes[j]
                        const slColor = sl.color || '#1e293b'
                        return (
                          <div key={j} className={`bg-raised/30 rounded-xl border border-line/40 overflow-hidden transition-opacity ${sl.show ? '' : 'opacity-65'}`}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleSlopeCollapse(j)}
                              onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleSlopeCollapse(j)}
                              className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-raised/40 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isCollapsed ? <ChevronRight size={13} className="text-ghost shrink-0" /> : <ChevronDown size={13} className="text-primary shrink-0" />}
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                  style={{ backgroundColor: resolveDisplayHex(slColor, '#1e293b') }}
                                />
                                <span className="text-caption tracking-widest shrink-0">Dreieck {j + 1}</span>
                                {isCollapsed && (
                                  <span className="text-[11px] text-ghost truncate">
                                    x₀ = {String(sl.x0).replace('.', ',')} · Δx = {String(sl.dx).replace('.', ',')}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                                <Switch checked={sl.show} onChange={(v: boolean) => updateSlope(j, 'show', v)} className="scale-90 origin-right" />
                                <button onClick={() => removeSlope(j)} className="text-caption text-red-400/60 hover:text-red-400 p-1 cursor-pointer">Löschen</button>
                              </div>
                            </div>
                            {!isCollapsed && (
                              <div className="px-3 pb-3 pt-2 border-t border-line/30 space-y-2.5">
                                <div className="grid grid-cols-2 gap-2">
                                  <Field label="x0"><NumberInput step="0.5" value={sl.x0} onChange={e => updateSlope(j, 'x0', parseFloat(e.target.value))} className="h-7 text-xs" /></Field>
                                  <Field label="dx"><NumberInput step="0.5" value={sl.dx} onChange={e => updateSlope(j, 'dx', parseFloat(e.target.value))} className="h-7 text-xs" /></Field>
                                </div>
                                <StrokeStyleBar
                                  color={slColor}
                                  lineWidth={sl.line_width || 'very thick'}
                                  lineStyle={sl.line_style || 'solid'}
                                  onChangeColor={v => updateSlope(j, 'color', v)}
                                  onChangeLineWidth={v => updateSlope(j, 'line_width', v)}
                                  onChangeLineStyle={v => updateSlope(j, 'line_style', v)}
                                />
                                <Field label="Zusätzliche TikZ-Optionen (optional)">
                                  <Input value={sl.custom_style ?? ''} onChange={e => updateSlope(j, 'custom_style', e.target.value)} placeholder="z. B. opacity=0.8" className="h-7 text-xs font-mono" />
                                </Field>
                                <div className="flex items-center justify-between pt-1">
                                  <Switch checked={sl.label_show ?? true} onChange={(v: boolean) => updateSlope(j, 'label_show', v)} label="Beschriftung anzeigen" />
                                </div>
                                {(sl.label_show ?? true) && (
                                  <div className="grid grid-cols-3 gap-2 pt-1">
                                    <Field label="Label Δx (LaTeX)"><Input value={sl.label_x ?? '$\\Delta x$'} onChange={e => updateSlope(j, 'label_x', e.target.value)} placeholder="z. B. $\Delta x$" className="h-7 text-xs font-mono" /></Field>
                                    <Field label="Label Δy (LaTeX)"><Input value={sl.label_y ?? '$\\Delta y$'} onChange={e => updateSlope(j, 'label_y', e.target.value)} placeholder="z. B. $\Delta y$" className="h-7 text-xs font-mono" /></Field>
                                    <Field label="Label-Stil"><Input value={sl.label_style ?? 'font=\\scriptsize'} onChange={e => updateSlope(j, 'label_style', e.target.value)} placeholder="font=\scriptsize" className="h-7 text-xs font-mono" /></Field>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {subTab === 'tangents' && (
                    <div className="space-y-3">
                      <Button onClick={addTangent} className="w-full py-1.5 bg-raised hover:bg-overlay text-caption tracking-wider text-ink border border-line/50">Tangente/Normale +</Button>
                      {(plot.tangents ?? []).map((ta, j) => {
                        const isCollapsed = !!collapsedTangents[j]
                        const taColor = ta.color || '#ef4444'
                        return (
                          <div key={j} className={`bg-raised/30 rounded-xl border border-line/40 overflow-hidden transition-opacity ${ta.show ? '' : 'opacity-65'}`}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleTangentCollapse(j)}
                              onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleTangentCollapse(j)}
                              className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-raised/40 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isCollapsed ? <ChevronRight size={13} className="text-ghost shrink-0" /> : <ChevronDown size={13} className="text-primary shrink-0" />}
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                  style={{ backgroundColor: resolveDisplayHex(taColor, '#ef4444') }}
                                />
                                <span className="text-caption tracking-widest shrink-0">{ta.is_normal ? 'Normale' : 'Tangente'} {j + 1}</span>
                                {isCollapsed && (
                                  <span className="text-[11px] text-ghost truncate">
                                    x₀ = {String(ta.x0).replace('.', ',')}{ta.label_show && ta.label_text ? ` · ${ta.label_text}` : ''}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                                <Switch checked={ta.show} onChange={(v: boolean) => updateTangent(j, 'show', v)} className="scale-90 origin-right" />
                                <button onClick={() => removeTangent(j)} className="text-caption text-red-400/60 hover:text-red-400 p-1 cursor-pointer">Löschen</button>
                              </div>
                            </div>
                            {!isCollapsed && (
                              <div className="px-3 pb-3 pt-2 border-t border-line/30 space-y-2.5">
                                <div className="grid grid-cols-3 gap-2">
                                  <Field label="x0"><NumberInput step="0.5" value={ta.x0} onChange={e => updateTangent(j, 'x0', parseFloat(e.target.value))} className="h-7 text-xs" /></Field>
                                  <Field label="Von x (opt.)"><NumberInput step="0.5" value={ta.xmin ?? ''} onChange={e => updateTangent(j, 'xmin', e.target.value ? parseFloat(e.target.value) : null)} className="h-7 text-xs" placeholder="Auto" /></Field>
                                  <Field label="Bis x (opt.)"><NumberInput step="0.5" value={ta.xmax ?? ''} onChange={e => updateTangent(j, 'xmax', e.target.value ? parseFloat(e.target.value) : null)} className="h-7 text-xs" placeholder="Auto" /></Field>
                                </div>
                                <StrokeStyleBar
                                  color={taColor}
                                  lineWidth={ta.line_width || 'very thick'}
                                  lineStyle={ta.line_style || 'solid'}
                                  onChangeColor={v => updateTangent(j, 'color', v)}
                                  onChangeLineWidth={v => updateTangent(j, 'line_width', v)}
                                  onChangeLineStyle={v => updateTangent(j, 'line_style', v)}
                                />
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                                  <Switch checked={ta.is_normal} onChange={(v: boolean) => updateTangent(j, 'is_normal', v)} label="Ist Normale" />
                                  <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                                    <Switch checked={ta.label_show} onChange={(v: boolean) => updateTangent(j, 'label_show', v)} label="Label" />
                                    {ta.label_show && <Input value={ta.label_text} onChange={e => updateTangent(j, 'label_text', e.target.value)} className="h-7 text-xs flex-1" placeholder="Label Text" />}
                                  </div>
                                </div>
                                <Field label="Zusätzliche TikZ-Optionen (optional)">
                                  <Input value={ta.custom_style ?? ''} onChange={e => updateTangent(j, 'custom_style', e.target.value)} placeholder="z. B. opacity=0.8" className="h-7 text-xs font-mono" />
                                </Field>
                                <Button onClick={() => copyTangentToPlot(j)} className="w-full py-1 bg-primary/20 hover:bg-primary/40 text-[9px] font-bold uppercase text-primary border border-primary/20 flex items-center justify-center gap-1 mt-1">
                                  <Copy size={10} /> Als Plot kopieren (Manuell editieren)
                                </Button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Collapsible>
        </div>
      )}
    </Card>
  )
}
