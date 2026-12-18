// SPDX-License-Identifier: AGPL-3.0-or-later

import { Calculator, Zap } from 'lucide-react'
import { Button, Collapsible, Label, NumberInput, Slider } from '../../../components/ui'
import type { BaumConfigUpdater, Config } from '../typesBaum'
import { SecHead, Chk } from './BaumControls'

interface BaumTabStrukturProps {
  config: Config;
  updateConfig: BaumConfigUpdater;
  bernoulliN: number;
  setBernoulliN: (v: number) => void;
  binomialN: number;
  setBinomialN: (v: number) => void;
  binomialP: number;
  setBinomialP: (v: number) => void;
  binomialAnnotate: boolean;
  setBinomialAnnotate: (v: boolean) => void;
  binomialCompact: boolean;
  setBinomialCompact: (v: boolean) => void;
  wizardNotice?: string | null;
  onApplyBernoulli: (n: number) => void;
  onApplyBinomial: (n: number, p: number, annotate: boolean, compact?: boolean) => void;
}

const MODE_DESCRIPTIONS: Record<Config['mode'], string> = {
  'Symmetrisch (Standard)': 'Jeder Knoten hat dieselbe Anzahl an Ästen.',
  'Flexibel (Individuell)': 'Die Anzahl der Äste kann pro Knoten im Reiter „Inhalt“ individuell festgelegt werden.',
  'Anzahl Treffer': 'Kompaktes Binomialgitter: Knoten zeigen die Trefferanzahl (0 bis n) und werden pro Stufe zusammengeführt.',
}

export const BaumTabStruktur = ({
  config,
  updateConfig,
  bernoulliN,
  setBernoulliN,
  binomialN,
  setBinomialN,
  binomialP,
  setBinomialP,
  binomialAnnotate,
  setBinomialAnnotate,
  binomialCompact,
  setBinomialCompact,
  wizardNotice,
  onApplyBernoulli,
  onApplyBinomial
}: BaumTabStrukturProps) => {
  return (
    <div className="space-y-6">
      {/* ---- Baum-Modus & Kernparameter ---- */}
      <div className="space-y-3">
        <SecHead>Baum-Modus</SecHead>
        <div className="flex flex-wrap gap-2">
          {(['Symmetrisch (Standard)', 'Flexibel (Individuell)', 'Anzahl Treffer'] as const).map(m => (
            <button
              key={m}
              onClick={() => updateConfig('mode', m)}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${config.mode === m ? 'bg-primary text-white shadow-sm' : 'bg-raised text-muted hover:bg-overlay hover:text-ink'}`}
            >
              {m}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">
          {config.mode === 'Symmetrisch (Standard)'
            ? `Jeder Knoten hat genau ${config.branches_global} Äste.`
            : MODE_DESCRIPTIONS[config.mode]}
        </p>
      </div>

      <div className="rounded-xl border border-line bg-raised/20 p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Slider
            label="Maximale Tiefe (Stufen)"
            min={1}
            max={8}
            value={config.max_depth}
            onChange={v => updateConfig('max_depth', v)}
          />
          {config.mode === 'Symmetrisch (Standard)' && (
            <Slider
              label="Zweige pro Knoten"
              min={1}
              max={5}
              value={config.branches_global}
              onChange={v => updateConfig('branches_global', v)}
            />
          )}
          {config.mode === 'Anzahl Treffer' && (
            <div className="space-y-3">
              <div>
                <Label>Trefferwahrscheinlichkeit (p)</Label>
                <NumberInput
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.hit_prob}
                  onChange={e => {
                    const v = parseFloat(e.target.value)
                    updateConfig('hit_prob', Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5)
                  }}
                />
              </div>
              <div className="space-y-2">
                <Chk
                  checked={config.show_path_prob_in_result}
                  onChange={v => updateConfig('show_path_prob_in_result', v)}
                  label="P(X=k) am Ergebnis anzeigen"
                />
                <Chk
                  checked={config.hit_on_right ?? false}
                  onChange={v => updateConfig('hit_on_right', v)}
                  label="Spiegeln (Treffer rechts, 0 → n)"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ---- Schnellstart / Assistenten ---- */}
      <div className="space-y-2">
        {wizardNotice && (
          <div role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-ink">
            {wizardNotice}
          </div>
        )}
        <Collapsible title="Schnellstart & Assistenten" defaultOpen={false}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {/* Bernoulli Shortcut */}
            <div className="bg-raised/30 border border-line rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10"><Zap size={14} className="text-primary" /></div>
                <h4 className="text-sm font-semibold text-ink">Bernoulli-Shortcut</h4>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                2-Äste-Baum mit <code className="bg-panel px-1 rounded">p</code> / <code className="bg-panel px-1 rounded">1-p</code> und Labels „T“ / „N“.
              </p>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Label>Stufen (n)</Label>
                  <NumberInput min="1" max="8" value={bernoulliN} onChange={e => setBernoulliN(parseInt(e.target.value) || 2)} className="h-9" />
                </div>
                <Button onClick={() => onApplyBernoulli(bernoulliN)} className="flex items-center gap-1.5 shrink-0 h-9 text-xs">
                  <Zap size={13} /> Erstellen
                </Button>
              </div>
            </div>

            {/* Binomial Wizard */}
            <div className="bg-raised/30 border border-line rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10"><Calculator size={14} className="text-primary" /></div>
                <h4 className="text-sm font-semibold text-ink">Binomialbaum-Assistent</h4>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Stufen (n)</Label>
                  <NumberInput min="1" max="8" value={binomialN} onChange={e => setBinomialN(parseInt(e.target.value) || 2)} className="h-9" />
                </div>
                <div>
                  <Label>Wahrsch. (p)</Label>
                  <NumberInput min="0" max="1" step="0.05" value={binomialP} onChange={e => setBinomialP(parseFloat(e.target.value) || 0.5)} className="h-9" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Chk checked={binomialAnnotate} onChange={setBinomialAnnotate} label="P(X=k) am Ergebnis anzeigen" />
                <Chk checked={binomialCompact} onChange={setBinomialCompact} label="Als „Anzahl Treffer“-Diagramm" />
              </div>
              <Button onClick={() => onApplyBinomial(binomialN, binomialP, binomialAnnotate, binomialCompact)} className="w-full flex items-center justify-center gap-1.5 h-9 text-xs">
                <Calculator size={13} /> Baum generieren
              </Button>
            </div>
          </div>
        </Collapsible>
      </div>
    </div>
  )
}
