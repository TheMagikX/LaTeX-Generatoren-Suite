// SPDX-License-Identifier: AGPL-3.0-or-later

import { ArrowRightLeft, Eraser, EyeOff, Plus, Trash2 } from 'lucide-react'
import { EXAMPLE_FUNCTIONS } from '../constantsTabelle'
import type { ComputedTableData, ValueTableConfig } from '../typesTabelle'
import { buildAllValueGapKeys, gapKey, toggleGapKey } from '../utilsTabelle'

interface ValueTableEditorProps {
  value: ValueTableConfig
  computedTable: ComputedTableData | null
  isTransferring: boolean
  onChange: (next: ValueTableConfig) => void
  onTransferToFree: () => void
}

export const ValueTableEditor = ({
  value,
  computedTable,
  isTransferring,
  onChange,
  onTransferToFree,
}: ValueTableEditorProps) => {
  const gapSet = new Set(value.gap_cells)

  const updateFunction = (idx: number, field: 'label' | 'expression', text: string) => {
    const functions = value.functions.map((fn, i) =>
      i === idx ? { ...fn, [field]: text } : fn
    )
    onChange({ ...value, functions })
  }

  const addFunction = () => {
    const preset = EXAMPLE_FUNCTIONS[value.functions.length % EXAMPLE_FUNCTIONS.length]
    onChange({
      ...value,
      functions: [...value.functions, { ...preset }],
    })
  }

  const removeFunction = (idx: number) => {
    if (value.functions.length <= 1) return
    onChange({
      ...value,
      functions: value.functions.filter((_, i) => i !== idx),
    })
  }

  const handleFillAllGaps = () => {
    if (!computedTable) return
    const colCount = computedTable.rows[0]?.length ?? 0
    onChange({
      ...value,
      gap_cells: buildAllValueGapKeys(
        computedTable.rows.length,
        colCount,
        computedTable.header_row,
        computedTable.header_col
      ),
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Funktionen
          </h3>
          <button
            type="button"
            onClick={addFunction}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-raised border border-line hover:border-primary/50 text-ink cursor-pointer"
          >
            <Plus size={13} /> Funktion
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {value.functions.map((fn, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={fn.label}
                onChange={e => updateFunction(idx, 'label', e.target.value)}
                placeholder="f(x)"
                className="w-24 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs font-mono text-ink"
              />
              <span className="text-xs text-muted">=</span>
              <input
                type="text"
                value={fn.expression}
                onChange={e => updateFunction(idx, 'expression', e.target.value)}
                placeholder="x^2"
                className="flex-1 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs font-mono text-ink"
              />
              <button
                type="button"
                onClick={() => removeFunction(idx)}
                disabled={value.functions.length <= 1}
                className="p-1.5 rounded-lg text-muted hover:text-red-500 disabled:opacity-30 cursor-pointer"
                title="Funktion entfernen"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted">Ausrichtung</label>
          <div className="flex p-0.5 rounded-lg bg-raised border border-line">
            {(
              [
                { id: 'horizontal', label: 'Waagerecht' },
                { id: 'vertical', label: 'Senkrecht' },
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ ...value, orientation: opt.id })}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  value.orientation === opt.id
                    ? 'bg-primary text-canvas shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted">x-Werte Modus</label>
          <div className="flex p-0.5 rounded-lg bg-raised border border-line">
            {(
              [
                { id: 'range', label: 'Bereich' },
                { id: 'list', label: 'Liste' },
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ ...value, x_mode: opt.id })}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  value.x_mode === opt.id
                    ? 'bg-primary text-canvas shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {value.x_mode === 'range' ? (
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted">Start</label>
            <input
              type="number"
              step="any"
              value={value.x_start}
              onChange={e => onChange({ ...value, x_start: Number(e.target.value) })}
              className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted">Ende</label>
            <input
              type="number"
              step="any"
              value={value.x_end}
              onChange={e => onChange({ ...value, x_end: Number(e.target.value) })}
              className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted">Schrittweite</label>
            <input
              type="number"
              step="any"
              min="0.01"
              value={value.x_step}
              onChange={e => onChange({ ...value, x_step: Number(e.target.value) })}
              className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted">
            Explizite x-Werte (Semikolon oder Komma getrennt)
          </label>
          <input
            type="text"
            value={value.x_values_text}
            onChange={e => onChange({ ...value, x_values_text: e.target.value })}
            placeholder="-2; -1; 0; 1; 2"
            className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs font-mono text-ink"
          />
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted">x-Beschriftung</label>
          <input
            type="text"
            value={value.x_label}
            onChange={e => onChange({ ...value, x_label: e.target.value })}
            className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs font-mono text-ink"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted">Nachkommastellen</label>
          <input
            type="number"
            min={0}
            max={6}
            value={value.decimals}
            onChange={e =>
              onChange({ ...value, decimals: Math.max(0, Math.min(6, Number(e.target.value))) })
            }
            className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs text-ink"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-ink pb-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={value.trim_trailing_zeros}
            onChange={e => onChange({ ...value, trim_trailing_zeros: e.target.checked })}
            className="accent-primary"
          />
          Endnullen kürzen
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onTransferToFree}
          disabled={isTransferring}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-canvas disabled:opacity-50 transition-opacity cursor-pointer"
        >
          <ArrowRightLeft size={14} />
          {isTransferring ? 'Berechne…' : 'In freie Tabelle übernehmen'}
        </button>

        {computedTable && (
          <>
            <button
              type="button"
              onClick={handleFillAllGaps}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-raised border border-line hover:border-primary/50 text-ink cursor-pointer"
            >
              <EyeOff size={14} /> Alle Werte als Lücke
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...value, gap_cells: [] })}
              disabled={value.gap_cells.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-raised border border-line text-muted hover:text-ink disabled:opacity-40 cursor-pointer"
            >
              <Eraser size={14} /> Zurücksetzen
            </button>
          </>
        )}
      </div>

      {computedTable && computedTable.rows.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] text-muted">
            Berechnete Vorschau (Klick auf Zelle markiert Lücke):
          </span>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-xs border-collapse">
              <tbody>
                {computedTable.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="border-b border-line last:border-b-0">
                    {row.map((cell, cIdx) => {
                      const key = gapKey(rIdx, cIdx)
                      const isGap = gapSet.has(key)
                      const isHdr =
                        (computedTable.header_row && rIdx === 0) ||
                        (computedTable.header_col && cIdx === 0)
                      return (
                        <td
                          key={cIdx}
                          onClick={() =>
                            onChange({
                              ...value,
                              gap_cells: toggleGapKey(value.gap_cells, rIdx, cIdx),
                            })
                          }
                          className={`px-2.5 py-1.5 border-r border-line last:border-r-0 text-center cursor-pointer transition-colors ${
                            isGap
                              ? 'bg-amber-500/20 line-through opacity-75'
                              : isHdr
                              ? 'bg-raised font-semibold'
                              : 'hover:bg-raised/60'
                          }`}
                        >
                          {cell.replace('{,}', ',')}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
