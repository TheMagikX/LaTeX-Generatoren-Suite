// SPDX-License-Identifier: AGPL-3.0-or-later

import { Dice5, PieChart, Square } from 'lucide-react'
import { Button, Field, Input, NumberInput, Switch } from '../../../components/ui'
import type { BruchConfig } from '../typesBruch'
import { clampInt, getBruchSummary } from '../utilsBruch'

interface BruchTabBasisProps {
  config: BruchConfig
  updateConfig: (patch: Partial<BruchConfig>) => void
}

export function BruchTabBasis({ config, updateConfig }: BruchTabBasisProps) {
  const summary = getBruchSummary(config.zaehler, config.nenner)

  const typeLabel =
    config.zaehler === 0
      ? 'Null'
      : summary.isProper
        ? 'Echter Bruch'
        : summary.isWhole
          ? 'Ganze Zahl'
          : 'Unechter Bruch'

  const handleReroll = () => {
    const nextSeed = Math.floor(Math.random() * 9999) + 1
    updateConfig({ seed: nextSeed })
  }

  return (
    <div className="space-y-6">
      {/* Bruch-Eingabe + Live-Zusammenfassung */}
      <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-4 items-stretch">
        <div className="bg-raised/60 border border-line rounded-xl p-4 flex flex-col items-center justify-center gap-2">
          <div className="w-full">
            <label className="block text-[11px] uppercase tracking-wider text-muted text-center mb-1">
              Zähler (eingefärbt)
            </label>
            <NumberInput
              value={config.zaehler}
              min={0}
              max={200}
              onChange={(e) => {
                updateConfig({ zaehler: clampInt(e.target.value, 0, 0, 200) })
              }}
            />
          </div>

          <div className="w-full h-[2px] bg-ink rounded-full my-0.5" />

          <div className="w-full">
            <NumberInput
              value={config.nenner}
              min={1}
              max={200}
              onChange={(e) => {
                updateConfig({ nenner: clampInt(e.target.value, 1, 1, 200) })
              }}
            />
            <label className="block text-[11px] uppercase tracking-wider text-muted text-center mt-1">
              Nenner (gesamt)
            </label>
          </div>
        </div>

        <div className="bg-raised/40 border border-line rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Einordnung
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/25">
              {typeLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-[11px] text-muted">Dezimal</div>
              <div className="font-mono font-semibold text-ink">{summary.decimalStr}</div>
            </div>
            <div>
              <div className="text-[11px] text-muted">Prozent</div>
              <div className="font-mono font-semibold text-ink">{summary.percentStr} %</div>
            </div>
            <div>
              <div className="text-[11px] text-muted">Gekürzt</div>
              <div className="font-mono font-semibold text-ink">
                {config.zaehler === 0
                  ? '0'
                  : summary.canReduce
                    ? `${summary.reducedZ}/${summary.reducedN} (÷ ${summary.g})`
                    : `${config.zaehler}/${config.nenner}`}
              </div>
            </div>
            {summary.isImproper && (
              <div>
                <div className="text-[11px] text-muted">Gemischt</div>
                <div className="font-mono font-semibold text-ink">
                  {summary.remainder === 0
                    ? `${summary.whole}`
                    : `${summary.whole} ${summary.remainder}/${config.nenner}`}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Darstellungsform */}
      <Field label="Darstellungsform">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => updateConfig({ form: 'Rechteck' })}
            className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
              config.form === 'Rechteck'
                ? 'border-primary bg-primary/12 text-primary shadow-sm'
                : 'border-line bg-raised text-muted hover:text-ink hover:bg-overlay'
            }`}
          >
            <Square size={18} />
            <span>Rechteck</span>
          </button>
          <button
            type="button"
            onClick={() => updateConfig({ form: 'Kreis' })}
            className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
              config.form === 'Kreis'
                ? 'border-primary bg-primary/12 text-primary shadow-sm'
                : 'border-line bg-raised text-muted hover:text-ink hover:bg-overlay'
            }`}
          >
            <PieChart size={18} />
            <span>Kreis</span>
          </button>
        </div>
      </Field>

      {/* Zufällige Einfärbung */}
      <div className="bg-raised/40 border border-line rounded-xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-ink">Verteilung der gefärbten Teile</div>
            <p className="text-xs text-muted mt-0.5">
              Die {Math.min(config.zaehler, config.nenner)} eingefärbten Felder werden zufällig angeordnet.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleReroll}
            className="flex items-center gap-1.5 shrink-0"
            title="Andere zufällige Anordnung wählen"
          >
            <Dice5 size={14} />
            Neu würfeln
          </Button>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <span className="text-xs text-muted whitespace-nowrap">Seed-Wert:</span>
          <NumberInput
            className="w-28 h-[32px]"
            value={config.seed}
            min={0}
            max={99999}
            onChange={(e) => updateConfig({ seed: clampInt(e.target.value, 0, 0, 99999) })}
          />
        </div>
      </div>

      {/* Weitere Optionen */}
      <div className="space-y-4 pt-1">
        <div className={summary.isImproper ? '' : 'opacity-55'}>
          <Switch
            label="Gemischte Zahl anzeigen"
            description={
              summary.isImproper
                ? 'Ganze Teile werden als separate Formen neben dem Restbruch dargestellt.'
                : 'Nur wirksam bei unechten Brüchen (Zähler > Nenner).'
            }
            checked={config.mixed_number}
            disabled={!summary.isImproper}
            onChange={(v: boolean) => updateConfig({ mixed_number: v })}
          />
        </div>

        <Switch
          label="Bruch-Label anzeigen"
          description="Zeigt den Bruch als mathematische Formel unter dem Bild an."
          checked={config.show_label}
          onChange={(v: boolean) => updateConfig({ show_label: v })}
        />

        {config.show_label && (
          <Field label="Label-Überschreibung (LaTeX, optional)">
            <Input
              type="text"
              value={config.label_override}
              onChange={(e) => updateConfig({ label_override: e.target.value })}
              placeholder={`z.B. \\dfrac{a}{b}`}
              className="font-mono"
            />
          </Field>
        )}
      </div>
    </div>
  )
}
