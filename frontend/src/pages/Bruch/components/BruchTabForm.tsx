// SPDX-License-Identifier: AGPL-3.0-or-later

import { Field, NumberInput, Select, Slider } from '../../../components/ui'
import type { BruchConfig } from '../typesBruch'
import { clampInt, FILL_PATTERN_OPTIONS } from '../utilsBruch'

interface BruchTabFormProps {
  config: BruchConfig
  updateConfig: (patch: Partial<BruchConfig>) => void
}

export function BruchTabForm({ config, updateConfig }: BruchTabFormProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Füllfarbe">
          <input
            type="color"
            value={config.fill_color}
            onChange={(e) => updateConfig({ fill_color: e.target.value })}
            className="w-full h-10 bg-raised border border-line rounded-lg p-1 cursor-pointer"
          />
        </Field>
        <Field label="Rahmenfarbe">
          <input
            type="color"
            value={config.border_color}
            onChange={(e) => updateConfig({ border_color: e.target.value })}
            className="w-full h-10 bg-raised border border-line rounded-lg p-1 cursor-pointer"
          />
        </Field>
      </div>

      <Field label="Füllmuster">
        <Select
          value={config.fill_pattern}
          onChange={(e) => updateConfig({ fill_pattern: e.target.value })}
        >
          {FILL_PATTERN_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </Field>

      <Slider
        label="Rahmenbreite (pt)"
        value={config.border_width}
        min={0.1}
        max={5.0}
        step={0.1}
        onChange={(v) => updateConfig({ border_width: v })}
      />

      {config.form === 'Rechteck' && (
        <div className="space-y-4 pt-2 border-t border-line">
          <Field label="Rechteck-Aufteilung">
            <Select
              value={config.rect_mode}
              onChange={(e) => {
                const nextMode = e.target.value
                updateConfig({
                  rect_mode: nextMode,
                  rect_rows: nextMode === 'Manuell' ? Math.max(1, config.rect_rows || 1) : 0,
                })
              }}
            >
              <option value="Automatisch">Automatisch (möglichst quadratisch)</option>
              <option value="Manuell">Manuell (Zeilen vorgeben)</option>
            </Select>
          </Field>

          {config.rect_mode === 'Manuell' && (
            <Field label="Anzahl Zeilen">
              <NumberInput
                value={Math.max(1, config.rect_rows || 1)}
                min={1}
                max={200}
                onChange={(e) =>
                  updateConfig({
                    rect_rows: clampInt(e.target.value, Math.max(1, config.rect_rows || 1), 1, 200),
                  })
                }
              />
            </Field>
          )}
        </div>
      )}
    </div>
  )
}
