// SPDX-License-Identifier: AGPL-3.0-or-later

import { AlertTriangle, Check, Pipette } from 'lucide-react'
import {
  Collapsible,
  Field,
  Input,
  Label,
  NumberInput,
  Slider,
  Switch,
} from '../../../components/ui'
import { COLOR_PRESETS } from '../../../constants/stylePresets'
import type {
  FillPattern,
  HighlightConfig,
  HighlightMode,
  VerteilungenConfig,
  VerteilungenSetter,
} from '../typesVerteilungen'

interface VerteilungenTabVerteilungProps {
  config: VerteilungenConfig
  set: VerteilungenSetter
}

const HIGHLIGHT_MODES: { value: HighlightMode; label: string }[] = [
  { value: 'none', label: 'Keine' },
  { value: 'interval', label: 'a ≤ X ≤ b' },
  { value: 'left_tail', label: 'X ≤ a' },
  { value: 'right_tail', label: 'X ≥ b' },
  { value: 'two_sided_outer', label: 'Beidseitig außen' },
  { value: 'sigma_band', label: 'σ-Umgebung' },
  { value: 'single_value', label: 'X = k' },
]

const FILL_PATTERNS: { value: FillPattern; label: string }[] = [
  { value: 'solid', label: 'Durchgängig' },
  { value: 'north east lines', label: 'Schräg ///' },
  { value: 'north west lines', label: 'Schräg \\\\\\' },
  { value: 'dots', label: 'Punkte' },
]

const formatDe = (val: number, decimals = 2) =>
  val.toFixed(decimals).replace('.', ',')

export const VerteilungenTabVerteilung = ({
  config,
  set,
}: VerteilungenTabVerteilungProps) => {
  const isBinom = config.distribution_type === 'binomial'
  const hl = config.highlight
  const tv = config.task_visibility

  const mu = isBinom
    ? config.binomial.n * config.binomial.p
    : config.normal.mu
  const variance = isBinom
    ? config.binomial.n * config.binomial.p * (1 - config.binomial.p)
    : config.normal.sigma * config.normal.sigma
  const sigma = Math.sqrt(Math.max(0, variance))
  const laplaceOk = isBinom ? sigma > 3.0 : null

  const updateBinomial = <K extends keyof VerteilungenConfig['binomial']>(
    field: K,
    value: VerteilungenConfig['binomial'][K]
  ) => {
    set('binomial', { ...config.binomial, [field]: value })
  }

  const updateNormal = <K extends keyof VerteilungenConfig['normal']>(
    field: K,
    value: VerteilungenConfig['normal'][K]
  ) => {
    set('normal', { ...config.normal, [field]: value })
  }

  const updateOverlay = <K extends keyof VerteilungenConfig['normal_overlay']>(
    field: K,
    value: VerteilungenConfig['normal_overlay'][K]
  ) => {
    set('normal_overlay', { ...config.normal_overlay, [field]: value })
  }

  const updateHighlight = <K extends keyof HighlightConfig>(
    field: K,
    value: HighlightConfig[K]
  ) => {
    set('highlight', { ...config.highlight, [field]: value })
  }

  const updateTaskVis = <K extends keyof VerteilungenConfig['task_visibility']>(
    field: K,
    value: VerteilungenConfig['task_visibility'][K]
  ) => {
    set('task_visibility', { ...config.task_visibility, [field]: value })
  }

  const isHlCustomColor = !COLOR_PRESETS.some(
    cp => cp.color.toLowerCase() === hl.color.toLowerCase()
  )

  return (
    <div className="space-y-5">
      {/* ===== Verteilungstyp ===== */}
      <div className="space-y-2.5">
        <Label>Verteilungstyp</Label>
        <div className="grid grid-cols-2 gap-2 p-1 bg-panel rounded-xl border border-line">
          <button
            type="button"
            onClick={() => set('distribution_type', 'binomial')}
            className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              isBinom
                ? 'bg-primary text-canvas shadow-sm'
                : 'text-muted hover:text-ink hover:bg-raised'
            }`}
          >
            Binomialverteilung
          </button>
          <button
            type="button"
            onClick={() => set('distribution_type', 'normal')}
            className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              !isBinom
                ? 'bg-primary text-canvas shadow-sm'
                : 'text-muted hover:text-ink hover:bg-raised'
            }`}
          >
            Normalverteilung
          </button>
        </div>
      </div>

      {/* ===== Parameter ===== */}
      <Collapsible title="Parameter" defaultOpen={true}>
        <div className="space-y-4 p-1">
          {isBinom ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Stichprobenumfang n">
                  <NumberInput
                    min={1}
                    max={100000}
                    step={1}
                    value={config.binomial.n}
                    onChange={e => {
                      const val = parseInt(e.target.value, 10)
                      if (!Number.isNaN(val)) {
                        updateBinomial('n', Math.max(1, Math.min(100000, val)))
                      }
                    }}
                  />
                </Field>
                <Field label="Trefferwahrscheinlichkeit p">
                  <NumberInput
                    min={0}
                    max={1}
                    step={0.01}
                    value={config.binomial.p}
                    onChange={e => {
                      const val = parseFloat(e.target.value)
                      if (!Number.isNaN(val)) {
                        updateBinomial('p', Math.max(0, Math.min(1, val)))
                      }
                    }}
                  />
                </Field>
              </div>

              <Slider
                label={`p = ${formatDe(config.binomial.p, 2)}`}
                min={0}
                max={1}
                step={0.01}
                value={config.binomial.p}
                onChange={v => updateBinomial('p', v)}
              />

              <div className="flex flex-wrap items-center gap-4 text-xs bg-raised/30 border border-line/60 rounded-lg px-3 py-2">
                <span className="text-muted">
                  μ = <span className="font-semibold text-ink">{formatDe(mu, 2)}</span>
                </span>
                <span className="text-muted">
                  σ = <span className="font-semibold text-ink">{formatDe(sigma, 2)}</span>
                </span>
                <span className="text-muted">
                  σ² = <span className="font-semibold text-ink">{formatDe(variance, 2)}</span>
                </span>
              </div>

              <div className="pt-2 border-t border-line/50 space-y-3">
                <Switch
                  label="Normalverteilung überlagern"
                  description="Zeichnet die Näherungskurve N(μ; σ²) über das Histogramm"
                  checked={config.normal_overlay.enabled}
                  onChange={v => updateOverlay('enabled', v)}
                />

                {laplaceOk === false && (
                  <div
                    role="status"
                    className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                      config.normal_overlay.enabled
                        ? 'bg-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300'
                        : 'bg-raised/40 border-line text-muted'
                    }`}
                  >
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    <span>
                      Hinweis: Laplace-Bedingung (σ &gt; 3) nicht erfüllt – aktuell{' '}
                      <strong className="font-semibold">σ = {formatDe(sigma, 2)}</strong>.
                      {config.normal_overlay.enabled
                        ? ' Die Normalverteilung nähert diese Binomialverteilung nur ungenau an (wird nur hier angezeigt, nicht in der Grafik).'
                        : ''}
                    </span>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Erwartungswert μ">
                  <NumberInput
                    step={0.5}
                    value={config.normal.mu}
                    onChange={e => {
                      const val = parseFloat(e.target.value)
                      if (!Number.isNaN(val)) updateNormal('mu', val)
                    }}
                  />
                </Field>
                <Field label="Standardabweichung σ (> 0)">
                  <NumberInput
                    min={0.01}
                    max={1000000}
                    step={0.5}
                    value={config.normal.sigma}
                    onChange={e => {
                      const val = parseFloat(e.target.value)
                      if (!Number.isNaN(val) && val > 0) updateNormal('sigma', val)
                    }}
                  />
                </Field>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs bg-raised/30 border border-line/60 rounded-lg px-3 py-2">
                <span className="text-muted">
                  μ = <span className="font-semibold text-ink">{formatDe(mu, 2)}</span>
                </span>
                <span className="text-muted">
                  σ = <span className="font-semibold text-ink">{formatDe(sigma, 2)}</span>
                </span>
                <span className="text-muted">
                  σ² = <span className="font-semibold text-ink">{formatDe(variance, 2)}</span>
                </span>
              </div>
            </>
          )}
        </div>
      </Collapsible>

      {/* ===== Markierung & Bereiche ===== */}
      <Collapsible title="Markierung & Bereiche" defaultOpen={true}>
        <div className="space-y-4 p-1">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {HIGHLIGHT_MODES.map(m => (
              <button
                key={m.value}
                type="button"
                onClick={() => updateHighlight('mode', m.value)}
                className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  hl.mode === m.value
                    ? 'bg-primary text-canvas border-primary shadow-xs'
                    : 'bg-panel text-muted border-line hover:text-ink hover:bg-raised'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {hl.mode !== 'none' && (
            <>
              {(hl.mode === 'interval' || hl.mode === 'two_sided_outer') && (
                <div className="grid grid-cols-2 gap-4">
                  <Field label={hl.mode === 'two_sided_outer' ? 'Linke Grenze a (X ≤ a)' : 'Untere Grenze a'}>
                    <NumberInput
                      step={isBinom ? 1 : 0.1}
                      value={hl.a}
                      onChange={e => {
                        const val = parseFloat(e.target.value)
                        if (!Number.isNaN(val)) updateHighlight('a', val)
                      }}
                    />
                  </Field>
                  <Field label={hl.mode === 'two_sided_outer' ? 'Rechte Grenze b (X ≥ b)' : 'Obere Grenze b'}>
                    <NumberInput
                      step={isBinom ? 1 : 0.1}
                      value={hl.b}
                      onChange={e => {
                        const val = parseFloat(e.target.value)
                        if (!Number.isNaN(val)) updateHighlight('b', val)
                      }}
                    />
                  </Field>
                </div>
              )}

              {hl.mode === 'left_tail' && (
                <Field label="Obere Grenze a (X ≤ a)">
                  <NumberInput
                    step={isBinom ? 1 : 0.1}
                    value={hl.a}
                    onChange={e => {
                      const val = parseFloat(e.target.value)
                      if (!Number.isNaN(val)) updateHighlight('a', val)
                    }}
                  />
                </Field>
              )}

              {hl.mode === 'right_tail' && (
                <Field label="Untere Grenze b (X ≥ b)">
                  <NumberInput
                    step={isBinom ? 1 : 0.1}
                    value={hl.b}
                    onChange={e => {
                      const val = parseFloat(e.target.value)
                      if (!Number.isNaN(val)) updateHighlight('b', val)
                    }}
                  />
                </Field>
              )}

              {hl.mode === 'single_value' && (
                <Field label={isBinom ? 'Wert k (X = k)' : 'Wert x₀ (X = x₀)'}>
                  <NumberInput
                    step={isBinom ? 1 : 0.1}
                    value={hl.a}
                    onChange={e => {
                      const val = parseFloat(e.target.value)
                      if (!Number.isNaN(val)) updateHighlight('a', val)
                    }}
                  />
                </Field>
              )}

              {hl.mode === 'sigma_band' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">Schnellwahl:</span>
                    {[1, 2, 3].map(k => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => updateHighlight('sigma_k', k)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold border transition-all cursor-pointer ${
                          Math.abs(hl.sigma_k - k) < 1e-6
                            ? 'bg-primary text-canvas border-primary'
                            : 'bg-panel text-muted border-line hover:text-ink hover:bg-raised'
                        }`}
                      >
                        {k}σ
                      </button>
                    ))}
                  </div>
                  <Field label="Faktor k (μ ± k·σ)">
                    <NumberInput
                      min={0.1}
                      max={5}
                      step={0.1}
                      value={hl.sigma_k}
                      onChange={e => {
                        const val = parseFloat(e.target.value)
                        if (!Number.isNaN(val) && val > 0 && val <= 5) {
                          updateHighlight('sigma_k', val)
                        }
                      }}
                    />
                  </Field>
                </div>
              )}

              {isBinom && config.normal_overlay.enabled && (
                <div className="space-y-2.5 bg-raised/25 border border-line/60 rounded-lg p-3">
                  <Switch
                    label="Stetigkeitskorrektur (a−0,5 / b+0,5)"
                    description="Berücksichtigt die ±0,5-Korrektur bei der Normal-Näherung"
                    checked={hl.continuity_correction}
                    onChange={v => updateHighlight('continuity_correction', v)}
                  />
                  <Switch
                    label="Normal-Fläche mitschattieren"
                    description="Schattiert zusätzlich die Fläche unter der Glockenkurve"
                    checked={hl.show_normal_overlay_area}
                    onChange={v => updateHighlight('show_normal_overlay_area', v)}
                  />
                </div>
              )}

              {/* Farbe & Muster */}
              <div className="space-y-3 pt-2 border-t border-line/50">
                <Label>Farbe der Markierung</Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {COLOR_PRESETS.map(cp => {
                    const active = hl.color.toLowerCase() === cp.color.toLowerCase()
                    return (
                      <button
                        key={cp.id}
                        type="button"
                        onClick={() => updateHighlight('color', cp.color)}
                        className={`w-6 h-6 rounded-full border transition-all flex items-center justify-center cursor-pointer ${
                          active
                            ? 'ring-2 ring-primary ring-offset-1 ring-offset-panel scale-110 border-white/40 shadow-xs'
                            : 'border-black/20 hover:scale-105 opacity-85 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: cp.color }}
                        title={cp.label}
                      >
                        {active && (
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
                      isHlCustomColor
                        ? 'border-primary bg-primary/20 ring-2 ring-primary/40 text-primary'
                        : 'border-line hover:border-rim bg-panel text-ghost hover:text-ink'
                    }`}
                    title="Eigene Farbe wählen"
                  >
                    <Pipette size={12} />
                    <span
                      className="w-3 h-3 rounded-full border border-black/20"
                      style={{ backgroundColor: hl.color.startsWith('#') ? hl.color : '#2563eb' }}
                    />
                    <input
                      type="color"
                      value={hl.color.startsWith('#') ? hl.color : '#2563eb'}
                      onChange={e => updateHighlight('color', e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <Slider
                  label={`Deckkraft (${hl.fill_opacity} %)`}
                  min={0}
                  max={100}
                  step={5}
                  value={hl.fill_opacity}
                  onChange={v => updateHighlight('fill_opacity', v)}
                />

                <div className="space-y-1.5">
                  <Label>Muster / Schraffur (S/W-druckfreundlich)</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {FILL_PATTERNS.map(p => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => updateHighlight('fill_pattern', p.value)}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                          hl.fill_pattern === p.value
                            ? 'bg-primary text-canvas border-primary'
                            : 'bg-panel text-muted border-line hover:text-ink hover:bg-raised'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Labels & Grenzlinien */}
              <div className="space-y-2.5 pt-2 border-t border-line/50">
                <Switch
                  label="Grenzlinien einzeichnen"
                  checked={hl.show_boundary_lines}
                  onChange={v => updateHighlight('show_boundary_lines', v)}
                />
                <Switch
                  label="P(…)-Label in der Grafik anzeigen"
                  checked={hl.show_probability_label}
                  onChange={v => updateHighlight('show_probability_label', v)}
                />
                {hl.show_probability_label && (
                  <div className="grid grid-cols-2 gap-4 pl-2 pt-1">
                    <Field label="Nachkommastellen">
                      <NumberInput
                        min={1}
                        max={6}
                        step={1}
                        value={hl.probability_decimals}
                        onChange={e => {
                          const val = parseInt(e.target.value, 10)
                          if (!Number.isNaN(val)) {
                            updateHighlight('probability_decimals', Math.max(1, Math.min(6, val)))
                          }
                        }}
                      />
                    </Field>
                    <div className="flex items-end pb-2">
                      <Switch
                        label="In Prozent (%)"
                        checked={hl.probability_as_percent}
                        onChange={v => updateHighlight('probability_as_percent', v)}
                      />
                    </div>
                  </div>
                )}

                {hl.mode === 'two_sided_outer' && (
                  <div className="space-y-2 pt-1">
                    <Switch
                      label="α-Label an den Rändern anzeigen"
                      checked={hl.show_alpha_label}
                      onChange={v => updateHighlight('show_alpha_label', v)}
                    />
                    {hl.show_alpha_label && (
                      <div className="grid grid-cols-2 gap-4 pl-2">
                        <Field label="Text (LaTeX)">
                          <Input
                            value={hl.alpha_label_text}
                            onChange={e => updateHighlight('alpha_label_text', e.target.value)}
                            placeholder="z. B. \alpha oder 5\,\%"
                          />
                        </Field>
                        <Field label="Position">
                          <select
                            value={hl.alpha_label_pos}
                            onChange={e =>
                              updateHighlight('alpha_label_pos', e.target.value as 'above' | 'below')
                            }
                            className="w-full h-[38px] rounded-lg border border-rim bg-panel px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                          >
                            <option value="above">Oben</option>
                            <option value="below">Unten</option>
                          </select>
                        </Field>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </Collapsible>

      {/* ===== Aufgaben- vs. Lösungsversion ===== */}
      <Collapsible title="Aufgaben- vs. Lösungsversion" defaultOpen={false}>
        <div className="space-y-4 p-1">
          <div className="grid grid-cols-2 gap-2 p-1 bg-panel rounded-lg border border-line">
            <button
              type="button"
              onClick={() => set('output_mode', 'solution')}
              className={`py-2 px-3 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                config.output_mode === 'solution'
                  ? 'bg-primary text-canvas shadow-sm'
                  : 'text-muted hover:text-ink hover:bg-raised'
              }`}
            >
              Lösung
            </button>
            <button
              type="button"
              onClick={() => set('output_mode', 'task')}
              className={`py-2 px-3 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                config.output_mode === 'task'
                  ? 'bg-primary text-canvas shadow-sm'
                  : 'text-muted hover:text-ink hover:bg-raised'
              }`}
            >
              Aufgabe
            </button>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="text-xs text-muted">
              Im Modus <strong className="text-ink">Aufgabe</strong> werden folgende Elemente ausgeblendet:
            </p>
            <Switch
              label="Markierung & Schraffur ausblenden"
              checked={tv.hide_highlight}
              onChange={v => updateTaskVis('hide_highlight', v)}
            />
            <Switch
              label="Balkenwerte & P(…)-Label ausblenden"
              checked={tv.hide_values}
              onChange={v => updateTaskVis('hide_values', v)}
            />
            <Switch
              label="Grenzlinien & α-Labels ausblenden"
              checked={tv.hide_critical_labels}
              onChange={v => updateTaskVis('hide_critical_labels', v)}
            />
            <Switch
              label="μ- & σ-Linien ausblenden"
              checked={tv.hide_mu_sigma}
              onChange={v => updateTaskVis('hide_mu_sigma', v)}
            />
          </div>
        </div>
      </Collapsible>
    </div>
  )
}
