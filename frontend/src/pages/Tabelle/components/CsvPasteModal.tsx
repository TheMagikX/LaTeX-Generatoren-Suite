// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo, useState } from 'react'
import { ClipboardPaste, X } from 'lucide-react'
import { parseTablePaste, type DelimiterOption } from '../utilsTabelle'

interface CsvPasteModalProps {
  isOpen: boolean
  onClose: () => void
  onApply: (rows: string[][]) => void
}

const DELIMITER_LABEL: Record<'\t' | ';' | ',', string> = {
  '\t': 'Tab (Excel / Calc)',
  ';': 'Semikolon (;)',
  ',': 'Komma (,)',
}

export const CsvPasteModal = ({ isOpen, onClose, onApply }: CsvPasteModalProps) => {
  const [rawText, setRawText] = useState('')
  const [delimiter, setDelimiter] = useState<DelimiterOption>('auto')

  const parsed = useMemo(
    () => parseTablePaste(rawText, delimiter),
    [rawText, delimiter]
  )

  if (!isOpen) return null

  const handleApply = () => {
    if (parsed.rows.length === 0) return
    onApply(parsed.rows)
    setRawText('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-xl bg-panel border border-line shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h3 className="text-base font-semibold flex items-center gap-2 text-ink">
            <ClipboardPaste size={18} className="text-primary" />
            CSV / TSV / Excel einfügen
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-raised transition-colors cursor-pointer"
            aria-label="Schließen"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-muted">Trennzeichen:</label>
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: '\t', label: 'Tab' },
                  { id: ';', label: ';' },
                  { id: ',', label: ',' },
                ] as const
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDelimiter(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    delimiter === opt.id
                      ? 'bg-primary text-canvas border-primary'
                      : 'bg-raised text-muted border-line hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={rawText}
            onChange={e => setRawText(e.target.value)}
            placeholder={'Name\tWert\tEinheit\nMasse\t5\tkg\nKraft\t49,05\tN'}
            rows={7}
            className="w-full rounded-lg border border-line bg-raised px-3 py-2 text-xs font-mono text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
          />

          {parsed.rows.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  Vorschau: <strong className="text-ink">{parsed.rows.length}</strong> Zeilen ×{' '}
                  <strong className="text-ink">{parsed.rows[0]?.length ?? 0}</strong> Spalten
                </span>
                <span>Erkannt: {DELIMITER_LABEL[parsed.delimiter]}</span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-xs border-collapse">
                  <tbody>
                    {parsed.rows.slice(0, 6).map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? 'bg-raised font-semibold' : ''}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-2.5 py-1.5 border border-line text-ink whitespace-nowrap"
                          >
                            {cell || <span className="text-muted italic">leer</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsed.rows.length > 6 && (
                <p className="text-[11px] text-muted">
                  … und {parsed.rows.length - 6} weitere Zeilen.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-line bg-raised/40">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-muted hover:text-ink border border-line hover:bg-raised transition-colors cursor-pointer"
          >
            Abbrechen
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={parsed.rows.length === 0}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary text-canvas disabled:opacity-40 transition-opacity cursor-pointer"
          >
            Übernehmen
          </button>
        </div>
      </div>
    </div>
  )
}
