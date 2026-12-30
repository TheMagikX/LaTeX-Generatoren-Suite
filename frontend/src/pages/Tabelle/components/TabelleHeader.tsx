// SPDX-License-Identifier: AGPL-3.0-or-later

import { Table2 } from 'lucide-react'
import { GeneratorHeader } from '../../../components/HeaderSection'
import type { HistoryActions } from '../../../hooks/useGeneratorHistory'
import { COMPONENT_VERSIONS } from '../../versions'
import type { OutputMode, TabelleMode } from '../typesTabelle'

interface TabelleHeaderProps {
  mode: TabelleMode
  outputMode: OutputMode
  onChangeMode: (mode: TabelleMode) => void
  onChangeOutputMode: (mode: OutputMode) => void
  onCompile: () => void
  onReset: () => void
  isCompiling: boolean
  latexCode: string | null
  history?: HistoryActions
}

export const TabelleHeader = ({
  mode,
  outputMode,
  onChangeMode,
  onChangeOutputMode,
  onCompile,
  onReset,
  isCompiling,
  latexCode,
  history,
}: TabelleHeaderProps) => {
  return (
    <div className="flex flex-col gap-3">
      <GeneratorHeader
        title="Tabellen"
        icon={<Table2 size={24} />}
        version={COMPONENT_VERSIONS.tabelle}
        history={history}
        onReset={onReset}
        onCompile={onCompile}
        isCompiling={isCompiling}
        latexCode={latexCode}
        texFilename="tabelle.tex"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex p-1 rounded-lg bg-raised border border-line">
          {(
            [
              { id: 'free', label: 'Freie Tabelle' },
              { id: 'value_table', label: 'Wertetabelle' },
            ] as const
          ).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeMode(opt.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                mode === opt.id
                  ? 'bg-primary text-canvas shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted">Ansicht:</span>
          <div className="flex p-1 rounded-lg bg-raised border border-line">
            {(
              [
                { id: 'solution', label: 'Lösung' },
                { id: 'student', label: 'Schülerblatt (Lücken)' },
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeOutputMode(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  outputMode === opt.id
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
    </div>
  )
}
