// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { Check, ChevronDown, ChevronRight, Pipette, RotateCcw, Settings } from 'lucide-react'
import {
  Card,
  Collapsible,
  Field,
  FontSelector,
  Input,
  Label,
  NumberInput,
  SecHead,
  Slider,
  Switch,
} from '../../../components/ui'
import {
  COLOR_PRESETS,
  LINE_STYLE_PRESETS,
  LINE_WIDTH_OPTIONS,
} from '../../../constants/stylePresets'
import type {
  LegendPos,
  TitleConfig,
  VerteilungenAxisUpdater,
  VerteilungenConfig,
  VerteilungenSetter,
} from '../typesVerteilungen'

const TITLE_FONT_SIZES = [
  { value: '\\tiny', label: 'Sehr klein (\\tiny)' },
  { value: '\\scriptsize', label: 'Skript (\\scriptsize)' },
  { value: '\\footnotesize', label: 'Fußnote (\\footnotesize)' },
  { value: '\\small', label: 'Klein (\\small)' },
  { value: '\\normalsize', label: 'Normal (\\normalsize)' },
  { value: '\\large', label: 'Groß (\\large)' },
  { value: '\\Large', label: 'Sehr groß (\\Large)' },
  { value: '\\LARGE', label: 'Riesig (\\LARGE)' },
  { value: '\\huge', label: 'Gigantisch (\\huge)' },
]

interface VerteilungenTabStilProps {
  config: VerteilungenConfig
  set: VerteilungenSetter
  updateAxis: VerteilungenAxisUpdater
}

const ColorRow = ({
  value,
  onChange,
}: {
  value: string
  onChange: (col: string) => void
}) => {
  const isCustom = !COLOR_PRESETS.some(
    cp => cp.color.toLowerCase() === value.toLowerCase()
  )
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {COLOR_PRESETS.map(cp => {
        const isActive = value.toLowerCase() === cp.color.toLowerCase()
        return (
          <button
            key={cp.id}
            type="button"
            onClick={() => onChange(cp.color)}
            className={`w-6 h-6 rounded-full border transition-all flex items-center justify-center cursor-pointer ${
              isActive
                ? 'ring-2 ring-primary ring-offset-1 ring-offset-panel scale-110 border-white/40 shadow-xs'
                : 'border-black/20 hover:scale-105 opacity-85 hover:opacity-100'
            }`}
            style={{ backgroundColor: cp.color }}
            title={cp.label}
          >
            {isActive && (
              <Check
                size={11}
                className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]"
                strokeWidth={3}
              />
            )}
          </button>
        )
      })}
      <label
        className={`h-6 px-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-all ml-0.5 ${
          isCustom
            ? 'border-primary bg-primary/20 ring-2 ring-primary/40 text-primary shadow-xs'
            : 'border-line hover:border-rim bg-panel/90 text-ghost hover:text-ink'
        }`}
        title={`Eigene Farbe wählen (aktuell: ${value})`}
      >
        <Pipette size={12} className={isCustom ? 'text-primary' : 'text-muted'} />
        <span
          className="w-3 h-3 rounded-full border border-black/20 shrink-0 shadow-2xs"
          style={{ backgroundColor: value.startsWith('#') ? value : '#2563eb' }}
        />
        <input
          type="color"
          value={value.startsWith('#') ? value : '#2563eb'}
          onChange={e => onChange(e.target.value)}
          className="sr-only"
        />
      </label>
    </div>
  )
}

const AutoResetField = ({
  label,
  value,
  placeholder,
  step,
  min,
  onChange,
  onReset,
}: {
  label: string
  value: number | null
  placeholder?: string
  step?: number
  min?: number
  onChange: (val: number | null) => void
  onReset: () => void
}) => (
  <Field label={label}>
    <div className="flex items-center gap-1.5">
      <NumberInput
        value={value ?? ''}
        placeholder={placeholder ?? 'Auto'}
        step={step}
        min={min}
        onChange={e =>
          onChange(e.target.value !== '' ? parseFloat(e.target.value) : null)
        }
        className="flex-1 min-w-0"
      />
      <button
        type="button"
        onClick={onReset}
        disabled={value === null || value === undefined}
        title="Auf Automatik zurücksetzen"
        className="h-[38px] w-9 rounded-lg bg-raised border border-line text-ghost hover:text-primary hover:border-primary/40 disabled:opacity-30 disabled:pointer-events-none transition-all flex items-center justify-center shrink-0 cursor-pointer"
      >
        <RotateCcw size={14} />
      </button>
    </div>
  </Field>
)

export const VerteilungenTabStil = ({
  config,
  set,
  updateAxis,
}: VerteilungenTabStilProps) => {
  const [titleExpanded, setTitleExpanded] = useState(
    () => config.title_opts?.show ?? false
  )
  const isBinom = config.distribution_type === 'binomial'
  const ann = config.annotations
  const st = config.style

  const updateTitleOpts = <K extends keyof TitleConfig>(
    field: K,
    value: TitleConfig[K]
  ) => set('title_opts', { ...config.title_opts, [field]: value })

  const updateStyle = <K extends keyof VerteilungenConfig['style']>(
    field: K,
    value: VerteilungenConfig['style'][K]
  ) => set('style', { ...config.style, [field]: value })

  const updateOverlay = <K extends keyof VerteilungenConfig['normal_overlay']>(
    field: K,
    value: VerteilungenConfig['normal_overlay'][K]
  ) => set('normal_overlay', { ...config.normal_overlay, [field]: value })

  const updateAnnotations = <K extends keyof VerteilungenConfig['annotations']>(
    field: K,
    value: VerteilungenConfig['annotations'][K]
  ) => set('annotations', { ...config.annotations, [field]: value })

  return (
    <div className="space-y-6">
      {/* ===== Diagramm-Titel ===== */}
      <Card className="border-line bg-panel/40 overflow-hidden transition-all hover:border-rim">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setTitleExpanded(!titleExpanded)}
          onKeyDown={e =>
            (e.key === 'Enter' || e.key === ' ') && setTitleExpanded(!titleExpanded)
          }
          className="w-full flex items-center justify-between p-3.5 text-left hover:bg-raised/20 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            {titleExpanded ? (
              <ChevronDown size={15} className="text-primary shrink-0" />
            ) : (
              <ChevronRight size={15} className="text-ghost shrink-0" />
            )}
            <div className="flex items-center gap-2.5">
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20 shadow-xs"
                style={{
                  backgroundColor: config.title_opts?.color?.startsWith('#')
                    ? config.title_opts.color
                    : '#1e293b',
                }}
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold text-ink">Diagramm-Titel</span>
                {!titleExpanded && (
                  <span className="text-xs text-metadata truncate max-w-[280px]">
                    {config.title_opts?.show
                      ? config.title_opts.text || '(kein Text)'
                      : 'Deaktiviert'}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
            <Switch
              checked={config.title_opts?.show ?? false}
              onChange={(v: boolean) => {
                updateTitleOpts('show', v)
                if (v && !titleExpanded) setTitleExpanded(true)
              }}
            />
          </div>
        </div>

        {titleExpanded && (
          <div className="px-4 pb-4 border-t border-line/50 space-y-4 pt-4">
            <Field label="Titel-Text (LaTeX)">
              <Input
                value={config.title_opts?.text ?? ''}
                onChange={e => updateTitleOpts('text', e.target.value)}
                placeholder="z. B. Binomialverteilung B(20; 0,4)"
                className="h-9 font-medium"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-raised/20 p-2.5 rounded-xl border border-line/40">
              <ColorRow
                value={config.title_opts?.color || '#1e293b'}
                onChange={col => updateTitleOpts('color', col)}
              />

              <div className="flex items-center gap-1.5 flex-1 min-w-[140px] max-w-[200px]">
                <span className="text-caption text-muted whitespace-nowrap">Größe:</span>
                <select
                  value={config.title_opts?.font_size || '\\large'}
                  onChange={e => updateTitleOpts('font_size', e.target.value)}
                  className="w-full h-7 px-2 bg-panel border border-line rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
                >
                  {TITLE_FONT_SIZES.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-[130px] max-w-[180px]">
                <span className="text-caption text-muted whitespace-nowrap">Position:</span>
                <select
                  value={config.title_opts?.align || 'center'}
                  onChange={e =>
                    updateTitleOpts('align', e.target.value as 'center' | 'left' | 'right')
                  }
                  className="w-full h-7 px-2 bg-panel border border-line rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
                >
                  <option value="center">Zentriert</option>
                  <option value="left">Links</option>
                  <option value="right">Rechts</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-[130px] max-w-[180px]">
                <span className="text-caption text-muted whitespace-nowrap">Stil:</span>
                <select
                  value={config.title_opts?.font_weight || 'bold'}
                  onChange={e =>
                    updateTitleOpts(
                      'font_weight',
                      e.target.value as 'bold' | 'normal' | 'italic'
                    )
                  }
                  className="w-full h-7 px-2 bg-panel border border-line rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
                >
                  <option value="bold">Fett</option>
                  <option value="normal">Normal</option>
                  <option value="italic">Kursiv</option>
                </select>
              </div>
            </div>

            <Collapsible title="Weitere Optionen (LaTeX)">
              <div className="pt-2">
                <Field label="Zusätzliche LaTeX-Optionen (optional)">
                  <Input
                    value={config.title_opts?.custom_style || ''}
                    onChange={e => updateTitleOpts('custom_style', e.target.value)}
                    className="h-8 text-xs font-mono"
                    placeholder="z. B. yshift=8pt, inner sep=2pt"
                  />
                </Field>
              </div>
            </Collapsible>
          </div>
        )}
      </Card>

      {/* ===== Diagramm-Größe ===== */}
      <div className="bg-raised/20 p-4 rounded-xl border border-line/50 space-y-4">
        <SecHead icon={<Settings size={14} />}>Diagramm-Größe</SecHead>
        <div className="grid grid-cols-2 gap-8">
          <Slider
            label="Breite (cm)"
            min={5}
            max={25}
            step={0.5}
            value={st.width_cm}
            onChange={v => updateStyle('width_cm', v)}
          />
          <Slider
            label="Höhe (cm)"
            min={3}
            max={20}
            step={0.5}
            value={st.height_cm}
            onChange={v => updateStyle('height_cm', v)}
          />
        </div>
      </div>

      {/* ===== Darstellung Balken / Kurve ===== */}
      <Collapsible title={isBinom ? 'Balken & Näherungskurve' : 'Dichtekurve'} defaultOpen={true}>
        <div className="space-y-4 p-1">
          {isBinom && (
            <>
              <div className="space-y-2">
                <Label>Balkenfarbe</Label>
                <ColorRow
                  value={st.bar_color}
                  onChange={col => updateStyle('bar_color', col)}
                />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <Slider
                  label={`Balken-Deckkraft (${st.bar_fill_opacity} %)`}
                  min={0}
                  max={100}
                  step={5}
                  value={st.bar_fill_opacity}
                  onChange={v => updateStyle('bar_fill_opacity', v)}
                />
                <Slider
                  label={`Balkenbreite (${st.bar_width_ratio.toFixed(2).replace('.', ',')})`}
                  min={0.3}
                  max={1.0}
                  step={0.05}
                  value={st.bar_width_ratio}
                  onChange={v => updateStyle('bar_width_ratio', v)}
                />
              </div>
            </>
          )}

          {(!isBinom || config.normal_overlay.enabled) && (
            <div className={`space-y-3 ${isBinom ? 'pt-3 border-t border-line/50' : ''}`}>
              <Label>{isBinom ? 'Farbe Näherungskurve' : 'Kurvenfarbe'}</Label>
              <ColorRow
                value={isBinom ? config.normal_overlay.color : st.curve_color}
                onChange={col =>
                  isBinom ? updateOverlay('color', col) : updateStyle('curve_color', col)
                }
              />

              <div className="grid grid-cols-2 gap-4">
                <Field label="Linienstärke">
                  <select
                    value={isBinom ? config.normal_overlay.line_width : st.curve_line_width}
                    onChange={e =>
                      isBinom
                        ? updateOverlay('line_width', e.target.value)
                        : updateStyle('curve_line_width', e.target.value)
                    }
                    className="w-full h-[38px] rounded-lg border border-rim bg-panel px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {LINE_WIDTH_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Linienstil">
                  <select
                    value={isBinom ? config.normal_overlay.line_style : st.curve_line_style}
                    onChange={e =>
                      isBinom
                        ? updateOverlay('line_style', e.target.value)
                        : updateStyle('curve_line_style', e.target.value)
                    }
                    className="w-full h-[38px] rounded-lg border border-rim bg-panel px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {LINE_STYLE_PRESETS.map(opt => (
                      <option key={opt.id} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Slider
                label={`Sampling-Punkte (${isBinom ? config.normal_overlay.samples : st.curve_samples})`}
                min={60}
                max={400}
                step={20}
                value={isBinom ? config.normal_overlay.samples : st.curve_samples}
                onChange={v =>
                  isBinom ? updateOverlay('samples', v) : updateStyle('curve_samples', v)
                }
              />
            </div>
          )}
        </div>
      </Collapsible>

      {/* ===== Beschriftungen & Hilfslinien ===== */}
      <Collapsible title="Beschriftungen & Hilfslinien" defaultOpen={false}>
        <div className="space-y-4 p-1">
          {isBinom && (
            <div className="space-y-3 pb-3 border-b border-line/50">
              <Switch
                label="Balkenwerte über Balken anzeigen"
                description="Automatisch ausgeblendet bei mehr als 45 oder gruppierten Balken"
                checked={ann.show_bar_values}
                onChange={v => updateAnnotations('show_bar_values', v)}
              />
              {ann.show_bar_values && (
                <div className="grid grid-cols-2 gap-4 pl-2">
                  <Field label="Nachkommastellen">
                    <NumberInput
                      min={1}
                      max={5}
                      step={1}
                      value={ann.bar_value_decimals}
                      onChange={e => {
                        const val = parseInt(e.target.value, 10)
                        if (!Number.isNaN(val)) {
                          updateAnnotations('bar_value_decimals', Math.max(1, Math.min(5, val)))
                        }
                      }}
                    />
                  </Field>
                  <Field label="Mindesthöhe (Schwelle)">
                    <NumberInput
                      min={0}
                      max={1}
                      step={0.005}
                      value={ann.bar_value_min_threshold}
                      onChange={e => {
                        const val = parseFloat(e.target.value)
                        if (!Number.isNaN(val)) {
                          updateAnnotations('bar_value_min_threshold', Math.max(0, Math.min(1, val)))
                        }
                      }}
                    />
                  </Field>
                </div>
              )}
            </div>
          )}

          <Switch
            label="Erwartungswert-Linie (μ) anzeigen"
            checked={ann.show_mu_line}
            onChange={v => updateAnnotations('show_mu_line', v)}
          />

          <Switch
            label="σ-Hilfslinien (μ ± j·σ) anzeigen"
            checked={ann.show_sigma_lines}
            onChange={v => updateAnnotations('show_sigma_lines', v)}
          />
          {ann.show_sigma_lines && (
            <div className="pl-2 max-w-[200px]">
              <Field label="Anzahl σ-Linien (je Seite)">
                <select
                  value={ann.sigma_lines_count}
                  onChange={e =>
                    updateAnnotations('sigma_lines_count', parseInt(e.target.value, 10))
                  }
                  className="w-full h-[38px] rounded-lg border border-rim bg-panel px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value={1}>1 (±σ)</option>
                  <option value={2}>2 (±σ, ±2σ)</option>
                  <option value={3}>3 (±σ, ±2σ, ±3σ)</option>
                </select>
              </Field>
            </div>
          )}

          <div className="pt-2 border-t border-line/50 space-y-3">
            <Switch
              label="Legende anzeigen"
              checked={ann.show_legend}
              onChange={v => updateAnnotations('show_legend', v)}
            />
            {ann.show_legend && (
              <div className="pl-2 max-w-[220px]">
                <Field label="Position der Legende">
                  <select
                    value={ann.legend_pos}
                    onChange={e =>
                      updateAnnotations('legend_pos', e.target.value as LegendPos)
                    }
                    className="w-full h-[38px] rounded-lg border border-rim bg-panel px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="north east">Oben rechts</option>
                    <option value="north west">Oben links</option>
                    <option value="south east">Unten rechts</option>
                    <option value="south west">Unten links</option>
                  </select>
                </Field>
              </div>
            )}
          </div>
        </div>
      </Collapsible>

      {/* ===== X-Achse & Y-Achse ===== */}
      {(['x_axis', 'y_axis'] as const).map(axisKey => {
        const axis = config[axisKey]
        const title = axisKey === 'x_axis' ? 'X-Achse' : 'Y-Achse'
        const labelPlaceholder =
          axisKey === 'x_axis'
            ? isBinom
              ? 'Standard: $k$'
              : 'Standard: $x$'
            : isBinom
              ? 'Standard: $P(X = k)$'
              : 'Standard: $\\varphi(x)$'

        return (
          <Collapsible key={axisKey} title={title} defaultOpen={false}>
            <div className="space-y-5 p-1">
              <div className="space-y-2.5">
                <Switch
                  label="Achsenbeschriftung anzeigen"
                  checked={axis.show_label}
                  onChange={v => updateAxis(axisKey, 'show_label', v)}
                />
                <div className={axis.show_label ? '' : 'opacity-50 pointer-events-none'}>
                  <Field label="Achsenbeschriftung (LaTeX)">
                    <Input
                      placeholder={labelPlaceholder}
                      value={axis.label}
                      disabled={!axis.show_label}
                      onChange={e => updateAxis(axisKey, 'label', e.target.value)}
                    />
                  </Field>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <AutoResetField
                  label={`${axisKey === 'x_axis' ? 'X' : 'Y'}-Minimum`}
                  value={axis.min}
                  onChange={v => updateAxis(axisKey, 'min', v)}
                  onReset={() => updateAxis(axisKey, 'min', null)}
                />
                <AutoResetField
                  label={`${axisKey === 'x_axis' ? 'X' : 'Y'}-Maximum`}
                  value={axis.max}
                  onChange={v => updateAxis(axisKey, 'max', v)}
                  onReset={() => updateAxis(axisKey, 'max', null)}
                />
              </div>

              <div className="flex items-center gap-6 bg-raised/20 p-3.5 rounded-xl border border-line/50">
                <Field label="Tick-Modus" className="flex-1">
                  <div className="flex gap-1 p-1 bg-panel rounded-lg border border-line">
                    {(['Automatisch', 'Manuell'] as const).map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateAxis(axisKey, 'tick_mode', m)}
                        className={`flex-1 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                          axis.tick_mode === m
                            ? 'bg-primary text-canvas shadow-sm'
                            : 'text-muted hover:text-ink hover:bg-raised'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </Field>
                <div className="flex flex-col gap-2 pt-4">
                  <Switch
                    label="Werte"
                    checked={axis.majorticklabels}
                    onChange={(v: boolean) => updateAxis(axisKey, 'majorticklabels', v)}
                  />
                  <Switch
                    label="Striche"
                    checked={axis.ticks_show}
                    onChange={(v: boolean) => updateAxis(axisKey, 'ticks_show', v)}
                  />
                </div>
              </div>

              <AutoResetField
                label="Schrittweite (optional)"
                value={axis.step}
                step={axisKey === 'y_axis' ? 0.01 : isBinom ? 1 : 0.5}
                min={0.001}
                onChange={v =>
                  updateAxis(axisKey, 'step', v !== null && v > 0 ? v : null)
                }
                onReset={() => updateAxis(axisKey, 'step', null)}
              />

              {axis.tick_mode === 'Manuell' && (
                <Field label="Ticks (z. B. 0,2,4,6)">
                  <Input
                    value={axis.tick_list}
                    onChange={e => updateAxis(axisKey, 'tick_list', e.target.value)}
                  />
                </Field>
              )}

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-line/40">
                <Switch
                  label="Gitternetz anzeigen"
                  checked={axis.show_grid}
                  onChange={v => updateAxis(axisKey, 'show_grid', v)}
                />
                {axis.show_grid && (
                  <Field label="Gitterstil">
                    <select
                      value={axis.grid_style}
                      onChange={e =>
                        updateAxis(
                          axisKey,
                          'grid_style',
                          e.target.value as 'major' | 'kaestchen'
                        )
                      }
                      className="w-full h-[38px] rounded-lg border border-rim bg-panel px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="major">Hauptgitter</option>
                      <option value="kaestchen">Kästchengitter</option>
                    </select>
                  </Field>
                )}
              </div>
            </div>
          </Collapsible>
        )
      })}

      {/* ===== Text & Schrift ===== */}
      <div className="space-y-4 pt-4 border-t border-line">
        <SecHead>Text & Schrift</SecHead>
        <div className="grid grid-cols-2 gap-6">
          <FontSelector
            value={config.font_family}
            onChange={(v: string) => set('font_family', v)}
          />
          <div className="space-y-3">
            <Label>Schriftgröße</Label>
            <select
              value={st.font_size}
              onChange={e => updateStyle('font_size', e.target.value)}
              className="w-full rounded-lg border border-rim bg-panel px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="tiny">Sehr klein</option>
              <option value="small">Klein</option>
              <option value="normalsize">Normal</option>
              <option value="large">Groß</option>
              <option value="Large">Sehr groß</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  )
}
