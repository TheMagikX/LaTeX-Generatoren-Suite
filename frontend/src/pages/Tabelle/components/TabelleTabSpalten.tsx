// SPDX-License-Identifier: AGPL-3.0-or-later

import type { ColumnAlign, ColumnConfig, ColumnType, TabelleConfig } from '../typesTabelle'
import { ensureColumnsMatchCount } from '../utilsTabelle'

interface TabelleTabSpaltenProps {
  config: TabelleConfig
  onChangeColumns: (columns: ColumnConfig[]) => void
}

const ALIGN_OPTIONS: { id: ColumnAlign; label: string }[] = [
  { id: 'l', label: 'Links (L / X)' },
  { id: 'c', label: 'Zentriert (M / Y)' },
  { id: 'r', label: 'Rechts (R / X)' },
  { id: 'p', label: 'Feste Breite (L)' },
]

export const TabelleTabSpalten = ({
  config,
  onChangeColumns,
}: TabelleTabSpaltenProps) => {
  if (config.mode === 'value_table') {
    return (
      <div className="rounded-lg border border-line bg-raised/50 p-4 text-xs text-muted leading-relaxed">
        Im Modus <strong className="text-ink">Wertetabelle</strong> werden alle Spalten automatisch zentriert im Mathe-Modus erzeugt. Über den Button{' '}
        <strong className="text-ink">„In freie Tabelle übernehmen“</strong> kannst du die Tabelle anschließend spaltenweise frei konfigurieren.
      </div>
    )
  }

  const colCount = Math.max(1, config.free_table.columns.length, config.free_table.rows[0]?.length ?? 1)
  const columns = ensureColumnsMatchCount(config.free_table.columns, colCount)

  const updateColumn = (idx: number, patch: Partial<ColumnConfig>) => {
    const next = columns.map((col, i) => (i === idx ? { ...col, ...patch } : col))
    onChangeColumns(next)
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">
        Konfiguriere Ausrichtung und Formatierung für jede Spalte individuell. Im Text-Modus werden LaTeX-Sonderzeichen automatisch escaped; im Mathe-Modus wird der Inhalt in <code className="text-ink">$...$</code> gesetzt.
      </p>

      <div className="flex flex-col gap-2.5">
        {columns.map((col, idx) => {
          const previewTitle = config.free_table.rows[0]?.[idx] || `Spalte ${idx + 1}`
          return (
            <div
              key={idx}
              className="rounded-lg border border-line bg-raised/40 p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  S{idx + 1}: <span className="text-muted font-normal">{previewTitle}</span>
                </span>
                <div className="flex p-0.5 rounded-md bg-panel border border-line">
                  {(
                    [
                      { id: 'text', label: 'Text' },
                      { id: 'math', label: 'Mathe' },
                    ] as { id: ColumnType; label: string }[]
                  ).map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateColumn(idx, { col_type: opt.id })}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                        col.col_type === opt.id
                          ? 'bg-primary text-canvas'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={col.align}
                  onChange={e => {
                    const align = e.target.value as ColumnAlign
                    updateColumn(idx, {
                      align,
                      width_cm: align === 'p' ? col.width_cm ?? 2.5 : col.width_cm ?? null,
                    })
                  }}
                  className="rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs text-ink"
                >
                  {ALIGN_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1.5 text-xs text-muted">
                  <span>Breite (optional):</span>
                  <input
                    type="number"
                    min={0.5}
                    max={20}
                    step={0.5}
                    placeholder="auto"
                    value={col.width_cm ?? ''}
                    onChange={e => {
                      const raw = e.target.value
                      updateColumn(idx, {
                        width_cm: raw === '' ? null : Number(raw),
                      })
                    }}
                    className="w-16 rounded-md border border-line bg-panel px-2 py-1 text-xs text-ink placeholder:text-muted/70"
                  />
                  <span>cm</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
