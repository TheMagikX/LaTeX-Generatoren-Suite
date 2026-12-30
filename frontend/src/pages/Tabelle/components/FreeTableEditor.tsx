// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardPaste,
  Columns3,
  Eraser,
  EyeOff,
  Plus,
  Rows3,
  Trash2,
} from 'lucide-react'
import type { FreeTableConfig, OutputMode } from '../typesTabelle'
import {
  addColumn,
  addRow,
  buildAllValueGapKeys,
  ensureColumnsMatchCount,
  gapKey,
  moveColumn,
  moveRow,
  removeColumn,
  removeRow,
  setRowHeight,
  toggleGapKey,
} from '../utilsTabelle'
import { CsvPasteModal } from './CsvPasteModal'

interface FreeTableEditorProps {
  value: FreeTableConfig
  outputMode: OutputMode
  onChange: (next: FreeTableConfig) => void
}

export const FreeTableEditor = ({
  value,
  outputMode,
  onChange,
}: FreeTableEditorProps) => {
  const [pasteOpen, setPasteOpen] = useState(false)

  const colCount = Math.max(1, value.columns.length, value.rows[0]?.length ?? 1)
  const gapSet = new Set(value.gap_cells)

  const updateCell = (rIdx: number, cIdx: number, text: string) => {
    const rows = value.rows.map((row, ri) => {
      if (ri !== rIdx) return row
      const nextRow = [...row]
      while (nextRow.length < colCount) nextRow.push('')
      nextRow[cIdx] = text
      return nextRow
    })
    onChange({ ...value, rows })
  }

  const handlePasteApply = (rows: string[][]) => {
    const nextColCount = Math.max(1, rows[0]?.length ?? 1)
    onChange({
      ...value,
      rows,
      columns: ensureColumnsMatchCount(value.columns, nextColCount),
      gap_cells: [],
    })
  }

  const handleFillAllGaps = () => {
    onChange({
      ...value,
      gap_cells: buildAllValueGapKeys(
        value.rows.length,
        colCount,
        value.header_row,
        value.header_col
      ),
    })
  }

  const handleClearGaps = () => {
    onChange({ ...value, gap_cells: [] })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(addRow(value))}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-raised border border-line hover:border-primary/50 text-ink transition-colors cursor-pointer"
        >
          <Plus size={14} /> <Rows3 size={14} /> Zeile
        </button>
        <button
          type="button"
          onClick={() => onChange(addColumn(value))}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-raised border border-line hover:border-primary/50 text-ink transition-colors cursor-pointer"
        >
          <Plus size={14} /> <Columns3 size={14} /> Spalte
        </button>
        <button
          type="button"
          onClick={() => setPasteOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors cursor-pointer"
        >
          <ClipboardPaste size={14} /> CSV/Excel einfügen
        </button>

        <div className="h-5 w-px bg-line mx-1 hidden sm:block" />

        <button
          type="button"
          onClick={handleFillAllGaps}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-raised border border-line hover:border-primary/50 text-ink transition-colors cursor-pointer"
          title="Alle Daten-Zellen als Lücke markieren"
        >
          <EyeOff size={14} /> Alle Werte als Lücke
        </button>
        <button
          type="button"
          onClick={handleClearGaps}
          disabled={value.gap_cells.length === 0}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-raised border border-line hover:border-primary/50 text-muted hover:text-ink disabled:opacity-40 transition-colors cursor-pointer"
        >
          <Eraser size={14} /> Lücken zurücksetzen
        </button>
      </div>

      {outputMode === 'student' && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400">
          Schülerblatt aktiv: Klicke auf das Augen-Symbol in einer Zelle, um sie als Lücke zu markieren ({value.gap_cells.length} markiert).
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-raised/70 border-b border-line">
              <th className="w-20 px-1.5 py-1.5 text-[10px] font-medium text-muted border-r border-line">
                #
              </th>
              <th className="w-16 px-1.5 py-1.5 text-[10px] font-medium text-muted border-r border-line">
                Höhe (cm)
              </th>
              {Array.from({ length: colCount }).map((_, cIdx) => (
                <th key={cIdx} className="px-1.5 py-1 border-r border-line last:border-r-0 min-w-[110px]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold text-muted">S{cIdx + 1}</span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onChange(moveColumn(value, cIdx, -1))}
                        disabled={cIdx === 0}
                        className="p-0.5 rounded text-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                        title="Spalte nach links"
                      >
                        <ArrowLeft size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange(moveColumn(value, cIdx, 1))}
                        disabled={cIdx === colCount - 1}
                        className="p-0.5 rounded text-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                        title="Spalte nach rechts"
                      >
                        <ArrowRight size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange(removeColumn(value, cIdx))}
                        disabled={colCount <= 1}
                        className="p-0.5 rounded text-muted hover:text-red-500 disabled:opacity-30 cursor-pointer"
                        title="Spalte löschen"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {value.rows.map((row, rIdx) => {
              const isHdrRow = value.header_row && rIdx === 0
              return (
                <tr key={rIdx} className="border-b border-line last:border-b-0">
                  <td className="px-1.5 py-1 bg-raised/40 border-r border-line">
                    <div className="flex items-center justify-between gap-0.5">
                      <span className="text-[10px] font-semibold text-muted w-4">{rIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => onChange(moveRow(value, rIdx, -1))}
                        disabled={rIdx === 0}
                        className="p-0.5 rounded text-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                        title="Zeile nach oben"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange(moveRow(value, rIdx, 1))}
                        disabled={rIdx === value.rows.length - 1}
                        className="p-0.5 rounded text-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                        title="Zeile nach unten"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange(removeRow(value, rIdx))}
                        disabled={value.rows.length <= 1}
                        className="p-0.5 rounded text-muted hover:text-red-500 disabled:opacity-30 cursor-pointer"
                        title="Zeile löschen"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                  <td className="px-1 py-0.5 bg-raised/20 border-r border-line">
                    <input
                      type="number"
                      min={0.4}
                      max={10}
                      step={0.1}
                      placeholder="auto"
                      value={value.row_heights_cm?.[rIdx] ?? ''}
                      onChange={e => {
                        const raw = e.target.value
                        onChange(setRowHeight(value, rIdx, raw === '' ? null : Number(raw)))
                      }}
                      title="Optionale Zeilenhöhe in cm (leer = Standard)"
                      className="w-14 px-1 py-0.5 bg-panel border border-line rounded text-[11px] text-center text-ink placeholder:text-muted/60 focus:outline-none focus:border-primary"
                    />
                  </td>
                  {Array.from({ length: colCount }).map((_, cIdx) => {
                    const key = gapKey(rIdx, cIdx)
                    const isGap = gapSet.has(key)
                    const isHdrCell = isHdrRow || (value.header_col && cIdx === 0)
                    return (
                      <td
                        key={cIdx}
                        className={`p-0.5 border-r border-line last:border-r-0 ${
                          isGap
                            ? 'bg-amber-500/15'
                            : isHdrCell
                            ? 'bg-primary/5'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-0.5">
                          <input
                            type="text"
                            value={row[cIdx] ?? ''}
                            onChange={e => updateCell(rIdx, cIdx, e.target.value)}
                            className={`w-full px-1.5 py-1 bg-transparent text-xs text-ink focus:outline-none focus:bg-raised rounded ${
                              isHdrCell ? 'font-semibold' : ''
                            } ${isGap ? 'line-through opacity-70' : ''}`}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onChange({
                                ...value,
                                gap_cells: toggleGapKey(value.gap_cells, rIdx, cIdx),
                              })
                            }
                            className={`p-1 rounded shrink-0 transition-colors cursor-pointer ${
                              isGap
                                ? 'text-amber-600 dark:text-amber-400 bg-amber-500/20'
                                : 'text-muted/50 hover:text-ink hover:bg-raised'
                            }`}
                            title={isGap ? 'Lücke entfernen' : 'Als Lücke markieren'}
                          >
                            <EyeOff size={11} />
                          </button>
                        </div>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <CsvPasteModal
        isOpen={pasteOpen}
        onClose={() => setPasteOpen(false)}
        onApply={handlePasteApply}
      />
    </div>
  )
}
