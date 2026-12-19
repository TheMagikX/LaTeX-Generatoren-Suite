// SPDX-License-Identifier: AGPL-3.0-or-later

import { Field, NumberInput, Select, Switch } from '../../../components/ui'
import type { BruchConfig } from '../typesBruch'
import { clampInt, getBruchSummary } from '../utilsBruch'

interface BruchTabErweiternProps {
  config: BruchConfig
  updateConfig: (patch: Partial<BruchConfig>) => void
}

export function BruchTabErweitern({ config, updateConfig }: BruchTabErweiternProps) {
  const summary = getBruchSummary(config.zaehler, config.nenner)
  const hasAny = config.show_erweitern || config.show_kuerzen
  const erweiterZ = config.zaehler * config.erweiter_faktor
  const erweiterN = config.nenner * config.erweiter_faktor

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="bg-raised/40 border border-line rounded-xl p-4 space-y-3">
          <Switch
            label="Erweitern-Grafik erzeugen"
            description={`Vorher/Nachher-Vergleich: ${config.zaehler}/${config.nenner} → ${erweiterZ}/${erweiterN}`}
            checked={config.show_erweitern}
            onChange={(v: boolean) => updateConfig({ show_erweitern: v })}
          />

          {config.show_erweitern && (
            <div className="pt-3 border-t border-line/70">
              <Field label="Erweiterungsfaktor">
                <NumberInput
                  value={config.erweiter_faktor}
                  min={2}
                  max={20}
                  onChange={(e) =>
                    updateConfig({
                      erweiter_faktor: clampInt(e.target.value, config.erweiter_faktor, 2, 20),
                    })
                  }
                />
              </Field>
            </div>
          )}
        </div>

        <div className="bg-raised/40 border border-line rounded-xl p-4 space-y-2">
          <Switch
            label="Kürzen-Grafik erzeugen"
            description={
              summary.canReduce
                ? `Kürzbar durch ${summary.g}: ${config.zaehler}/${config.nenner} → ${summary.reducedZ}/${summary.reducedN}`
                : config.zaehler === 0
                  ? 'Bei Zähler 0 wird kein sinnvolles Kürzen dargestellt.'
                  : 'Dieser Bruch ist bereits vollständig gekürzt (ggT = 1).'
            }
            checked={config.show_kuerzen}
            onChange={(v: boolean) => updateConfig({ show_kuerzen: v })}
          />

          {config.show_kuerzen && !summary.canReduce && (
            <p className="text-xs text-amber-500 pt-1">
              Hinweis: Ändere Zähler und Nenner auf einen kürzbaren Bruch (z. B. 6/8), um eine echte Kürzung zu sehen.
            </p>
          )}
        </div>
      </div>

      {hasAny ? (
        <div className="space-y-4 pt-2 border-t border-line">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted">
            Optionen für Teilungsstriche
          </div>

          {config.form === 'Rechteck' && (
            <Field label="Schnittrichtung">
              <Select
                value={config.split_mode}
                onChange={(e) => updateConfig({ split_mode: e.target.value })}
              >
                <option value="Horizontal">Horizontal</option>
                <option value="Vertikal">Vertikal</option>
              </Select>
            </Field>
          )}

          <Field label="Stil der Teilungsstriche">
            <Select
              value={config.split_style}
              onChange={(e) => updateConfig({ split_style: e.target.value })}
            >
              <option value="Standard">Standard (wie Rahmen)</option>
              <option value="Hervorgehoben">Hervorgehoben (Rot)</option>
            </Select>
          </Field>
        </div>
      ) : (
        <p className="text-xs text-muted bg-raised/30 border border-dashed border-line rounded-xl p-4 text-center">
          Aktiviere oben <strong>Erweitern</strong> oder <strong>Kürzen</strong>, um zusätzliche Vergleichsbilder und deren Teilungsoptionen einzublenden.
        </p>
      )}
    </div>
  )
}
