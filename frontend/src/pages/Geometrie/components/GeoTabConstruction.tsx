// SPDX-License-Identifier: AGPL-3.0-or-later

import { Ruler } from 'lucide-react'
import { Accordion, SecHead, Field, SliderNumberInput } from '../../../components/ui'
import type { Config } from '../typesGeo'

interface GeoTabConstructionProps {
  cfg: Config
  updC: (patch: Partial<Config['construction']>) => void
  updQ: (patch: Partial<Config['quad_construction']>) => void
}

export const GeoTabConstruction = ({ cfg, updC, updQ }: GeoTabConstructionProps) => {
  return (
    <Accordion title="Konstruktion" icon={<Ruler size={18} />} defaultOpen>
      {cfg.shape === 'Triangle' ? (
        <>
          <SecHead>Modus wählen</SecHead>
          <div className="flex p-1.5 bg-panel/80 rounded-xl border border-line shrink-0">
            {(['SSS', 'SWS', 'WSW', 'Right'] as const).map(m => (
              <button
                key={m}
                onClick={() => updC({ mode: m })}
                className={`flex-1 py-1.5 rounded-lg text-sm font-semibold transition-all duration-300 ${cfg.construction.mode === m
                    ? 'bg-primary text-white shadow-md scale-[1.02]'
                    : 'text-muted hover:text-ink hover:bg-raised'
                  }`}
              >
                {m === 'Right' ? 'Rechtwinklig' : m}
              </button>
            ))}
          </div>

          <div className="mt-6 mb-6">
            <SecHead>Eingabewerte</SecHead>
            {cfg.construction.mode === 'Right' ? (
              <>
                <div className="mb-2 text-xs font-medium text-muted">Vorgabe (γ = 90° bei C)</div>
                <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-panel/80 rounded-xl border border-line mb-4">
                  {([
                    { id: 'catheti', label: 'Katheten (a, b)' },
                    { id: 'cathetus_hypotenuse', label: 'Kathete & Hyp. (a, c)' },
                    { id: 'thales', label: 'Thaleskreis (c, α)' },
                  ] as const).map(rm => {
                    const activeRightMode = cfg.construction.right_mode ?? 'catheti'
                    return (
                      <button
                        key={rm.id}
                        onClick={() => updC({ right_mode: rm.id })}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all duration-300 ${activeRightMode === rm.id
                            ? 'bg-primary text-white shadow-md'
                            : 'text-muted hover:text-ink hover:bg-raised'
                          }`}
                      >
                        {rm.label}
                      </button>
                    )
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(cfg.construction.right_mode ?? 'catheti') === 'catheti' && (
                    <>
                      <Field label="Kathete a">
                        <SliderNumberInput value={cfg.construction.a} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ a: v })} className="min-w-0" />
                      </Field>
                      <Field label="Kathete b">
                        <SliderNumberInput value={cfg.construction.b} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ b: v })} className="min-w-0" />
                      </Field>
                    </>
                  )}
                  {(cfg.construction.right_mode ?? 'catheti') === 'cathetus_hypotenuse' && (
                    <>
                      <Field label="Kathete a">
                        <SliderNumberInput value={cfg.construction.a} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ a: v })} className="min-w-0" />
                      </Field>
                      <Field label="Hypotenuse c">
                        <SliderNumberInput value={cfg.construction.c} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ c: v })} className="min-w-0" />
                      </Field>
                    </>
                  )}
                  {(cfg.construction.right_mode ?? 'catheti') === 'thales' && (
                    <>
                      <Field label="Hypotenuse c">
                        <SliderNumberInput value={cfg.construction.c} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ c: v })} className="min-w-0" />
                      </Field>
                      <Field label="Winkel α (0°–90°)">
                        <SliderNumberInput value={cfg.construction.alpha} step={1} min={1} max={89} unit="°" onChange={v => updC({ alpha: v })} className="min-w-0" />
                      </Field>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {cfg.construction.mode === 'SSS' && (
                  <>
                    <Field label="Seite a">
                      <SliderNumberInput value={cfg.construction.a} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ a: v })} className="min-w-0" />
                    </Field>
                    <Field label="Seite b">
                      <SliderNumberInput value={cfg.construction.b} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ b: v })} className="min-w-0" />
                    </Field>
                    <Field label="Seite c">
                      <SliderNumberInput value={cfg.construction.c} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ c: v })} className="min-w-0" />
                    </Field>
                  </>
                )}
                {cfg.construction.mode === 'SWS' && (
                  <>
                    <Field label="Seite c">
                      <SliderNumberInput value={cfg.construction.c} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ c: v })} className="min-w-0" />
                    </Field>
                    <Field label="Winkel α">
                      <SliderNumberInput value={cfg.construction.alpha} step={1} min={1} max={179} unit="°" onChange={v => updC({ alpha: v })} className="min-w-0" />
                    </Field>
                    <Field label="Seite b">
                      <SliderNumberInput value={cfg.construction.b} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ b: v })} className="min-w-0" />
                    </Field>
                  </>
                )}
                {cfg.construction.mode === 'WSW' && (
                  <>
                    <Field label="Winkel α">
                      <SliderNumberInput value={cfg.construction.alpha} step={1} min={1} max={179} unit="°" onChange={v => updC({ alpha: v })} className="min-w-0" />
                    </Field>
                    <Field label="Seite c">
                      <SliderNumberInput value={cfg.construction.c} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updC({ c: v })} className="min-w-0" />
                    </Field>
                    <Field label="Winkel β">
                      <SliderNumberInput value={cfg.construction.beta} step={1} min={1} max={179} unit="°" onChange={v => updC({ beta: v })} className="min-w-0" />
                    </Field>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <SecHead>Viereck-Typ</SecHead>
          <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-panel/80 rounded-xl border border-line mb-6">
            {(['Rectangle', 'Parallelogram', 'Trapezoid', 'Rhombus', 'Kite', 'FreeQuad'] as const).map(m => (
              <button
                key={m}
                onClick={() => updQ({ mode: m })}
                className={`py-1.5 rounded-lg text-sm font-semibold transition-all duration-300 ${cfg.quad_construction.mode === m
                    ? 'bg-primary text-white shadow-md'
                    : 'text-muted hover:text-ink'
                  }`}
              >
                {m === 'Rectangle' ? 'Rechteck'
                  : m === 'Parallelogram' ? 'Parallelogramm'
                  : m === 'Trapezoid' ? 'Trapez'
                  : m === 'Rhombus' ? 'Raute'
                  : m === 'Kite' ? 'Drachen'
                  : 'Frei (4 Punkte)'}
              </button>
            ))}
          </div>

          <div className="space-y-3 mb-6">
            {cfg.quad_construction.mode === 'FreeQuad' ? (
              <div className="space-y-3">
                <p className="text-xs text-muted italic">Koordinaten der vier Eckpunkte A, B, C, D (im Uhrzeigersinn)</p>
                {(['A', 'B', 'C', 'D'] as const).map(pt => {
                  const xKey = `p_${pt.toLowerCase()}x` as 'p_ax' | 'p_bx' | 'p_cx' | 'p_dx'
                  const yKey = `p_${pt.toLowerCase()}y` as 'p_ay' | 'p_by' | 'p_cy' | 'p_dy'
                  return (
                    <div key={pt} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-raised/20 border border-line/40">
                      <Field label={`${pt} x`}>
                        <SliderNumberInput value={cfg.quad_construction[xKey]} step={0.5} min={-10} max={10} unit="" onChange={v => updQ({ [xKey]: v })} className="min-w-0" />
                      </Field>
                      <Field label={`${pt} y`}>
                        <SliderNumberInput value={cfg.quad_construction[yKey]} step={0.5} min={-10} max={10} unit="" onChange={v => updQ({ [yKey]: v })} className="min-w-0" />
                      </Field>
                    </div>
                  )
                })}
              </div>
            ) : cfg.quad_construction.mode === 'Trapezoid' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="Basis a">
                  <SliderNumberInput value={cfg.quad_construction.a} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updQ({ a: v })} className="min-w-0" />
                </Field>
                <Field label="Basis c">
                  <SliderNumberInput value={cfg.quad_construction.c} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updQ({ c: v })} className="min-w-0" />
                </Field>
                <Field label="Höhe h">
                  <SliderNumberInput value={cfg.quad_construction.height} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updQ({ height: v })} className="min-w-0" />
                </Field>
                <Field label="Versatz c (Offset)" className="md:col-span-3">
                  <SliderNumberInput value={cfg.quad_construction.offset_c} step={0.5} min={-10} max={10} unit="cm" onChange={v => updQ({ offset_c: v })} className="min-w-0" />
                </Field>
              </div>
            ) : (
              <div className={`grid grid-cols-1 gap-3 ${
                cfg.quad_construction.mode === 'Parallelogram' || cfg.quad_construction.mode === 'Kite'
                  ? 'md:grid-cols-3'
                  : 'sm:grid-cols-2'
              }`}>
                <Field label={cfg.quad_construction.mode === 'Kite' ? 'Seite a (AB = AD)' : 'Basis a'}>
                  <SliderNumberInput value={cfg.quad_construction.a} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updQ({ a: v })} className="min-w-0" />
                </Field>
                {(cfg.quad_construction.mode === 'Rectangle' || cfg.quad_construction.mode === 'Parallelogram' || cfg.quad_construction.mode === 'Kite') && (
                  <Field label={cfg.quad_construction.mode === 'Kite' ? 'Seite b (BC = DC)' : 'Seite b'}>
                    <SliderNumberInput value={cfg.quad_construction.b} step={0.5} min={0.1} max={15} unit="cm" onChange={v => updQ({ b: v })} className="min-w-0" />
                  </Field>
                )}
                {(cfg.quad_construction.mode === 'Parallelogram' || cfg.quad_construction.mode === 'Rhombus' || cfg.quad_construction.mode === 'Kite') && (
                  <Field label="Winkel α (bei A)">
                    <SliderNumberInput value={cfg.quad_construction.alpha} step={1} min={1} max={179} unit="°" onChange={v => updQ({ alpha: v })} className="min-w-0" />
                  </Field>
                )}
              </div>
            )}
          </div>
        </>
      )}

      <div className="pt-4 border-t border-line/60">
        <div className={`grid grid-cols-1 gap-4 ${cfg.shape === 'Triangle' ? 'md:grid-cols-2' : ''}`}>
          <Field label="Ausrichtung (Rotation)">
            <SliderNumberInput
              min={0} max={360} step={5} unit="°"
              value={cfg.construction.rotation}
              onChange={v => updC({ rotation: v })}
              className="min-w-0"
            />
          </Field>

          {cfg.shape === 'Triangle' && (
            <Field label={`Konstruktionsschritt (${(cfg.construction.step || 0) === 0 ? 'Vollständig' : `Schritt ${cfg.construction.step}`})`}>
              <SliderNumberInput
                min={0} max={4} step={1} unit=""
                value={cfg.construction.step || 0}
                onChange={v => updC({ step: Math.round(v) })}
                className="min-w-0"
              />
            </Field>
          )}
        </div>
        {cfg.shape === 'Triangle' && (
          <p className="text-metadata mt-2 italic">
            Schritt 0 zeigt das Endergebnis mit allen Hilfslinien. Schritte 1–4 visualisieren den Zeichenprozess.
          </p>
        )}
      </div>
    </Accordion>
  )
}
