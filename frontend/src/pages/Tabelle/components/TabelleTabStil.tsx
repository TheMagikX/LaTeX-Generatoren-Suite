// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  HEADER_COLOR_PRESETS,
  TABLE_STYLE_OPTIONS,
  ZEBRA_COLOR_PRESETS,
} from '../constantsTabelle'
import type { GapStyle, TabelleConfig, TableStyleConfig } from '../typesTabelle'

interface TabelleTabStilProps {
  config: TabelleConfig
  onChangeStyle: (patch: Partial<TableStyleConfig>) => void
  onChangeFreeHeaders: (patch: { header_row?: boolean; header_col?: boolean }) => void
}

export const TabelleTabStil = ({
  config,
  onChangeStyle,
  onChangeFreeHeaders,
}: TabelleTabStilProps) => {
  const { style } = config

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted">
          Tabellen-Stil
        </label>
        <div className="grid grid-cols-1 gap-2">
          {TABLE_STYLE_OPTIONS.map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeStyle({ style: opt.id })}
              className={`text-left rounded-lg border px-3 py-2.5 transition-all cursor-pointer ${
                style.style === opt.id
                  ? 'border-primary bg-primary/10 text-ink'
                  : 'border-line bg-raised/40 text-muted hover:text-ink hover:border-line'
              }`}
            >
              <div className="text-xs font-semibold text-ink">{opt.label}</div>
              <div className="text-[11px] text-muted mt-0.5">{opt.description}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted">
          Kopfzeile & Farben
        </label>
        {config.mode === 'free' && (
          <div className="flex flex-wrap gap-4 text-xs text-ink">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.free_table.header_row}
                onChange={e => onChangeFreeHeaders({ header_row: e.target.checked })}
                className="accent-primary"
              />
              Erste Zeile als Header
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.free_table.header_col}
                onChange={e => onChangeFreeHeaders({ header_col: e.target.checked })}
                className="accent-primary"
              />
              Erste Spalte als Header
            </label>
          </div>
        )}
        <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={style.bold_header}
            onChange={e => onChangeStyle({ bold_header: e.target.checked })}
            className="accent-primary"
          />
          Header fett drucken
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Header-Hintergrund</span>
          <div className="flex flex-wrap gap-1.5">
            {HEADER_COLOR_PRESETS.map(p => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChangeStyle({ header_bg_color: p.value })}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                  style.header_bg_color === p.value
                    ? 'border-primary bg-primary/10 text-ink font-semibold'
                    : 'border-line bg-raised text-muted hover:text-ink'
                }`}
              >
                {p.value ? (
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: p.value }}
                  />
                ) : null}
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {style.style === 'zebra' && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">Zebra-Streifenfarbe</span>
            <div className="flex flex-wrap gap-1.5">
              {ZEBRA_COLOR_PRESETS.map(p => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onChangeStyle({ zebra_bg_color: p.value })}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                    style.zebra_bg_color.toUpperCase() === p.value.toUpperCase()
                      ? 'border-primary bg-primary/10 text-ink font-semibold'
                      : 'border-line bg-raised text-muted hover:text-ink'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: p.value }}
                  />
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted">
          Zeilenhöhe (Standard / Fallback)
        </label>
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted">Standard in cm (optional):</span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0.4}
              max={10}
              step={0.1}
              placeholder="auto"
              value={style.row_height_cm ?? ''}
              onChange={e => {
                const raw = e.target.value
                onChangeStyle({
                  row_height_cm: raw === '' ? null : Number(raw),
                })
              }}
              className="w-20 rounded-md border border-line bg-raised px-2 py-1 text-xs text-ink placeholder:text-muted/70"
            />
            <span className="text-muted">cm</span>
            {style.row_height_cm !== null && (
              <button
                type="button"
                onClick={() => onChangeStyle({ row_height_cm: null })}
                className="text-[11px] text-primary hover:underline cursor-pointer ml-1"
              >
                Zurücksetzen
              </button>
            )}
          </div>
        </div>

        <div className={style.row_height_cm !== null ? 'opacity-50' : ''}>
          <div className="flex items-center justify-between text-xs mb-1">
            <label className="font-medium text-muted">
              Fallback: \arraystretch
            </label>
            <span className="font-mono text-ink">{style.array_stretch.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.9}
            max={2.5}
            step={0.05}
            disabled={style.row_height_cm !== null}
            value={style.array_stretch}
            onChange={e => onChangeStyle({ array_stretch: Number(e.target.value) })}
            className="w-full accent-primary disabled:cursor-not-allowed"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted">
          Lücken-Darstellung (Schülerblatt)
        </label>
        <div className="flex p-0.5 rounded-lg bg-raised border border-line">
          {(
            [
              { id: 'empty', label: 'Leer' },
              { id: 'line', label: 'Schreiblinie' },
              { id: 'phantom', label: 'Phantom' },
            ] as { id: GapStyle; label: string }[]
          ).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeStyle({ gap_style: opt.id })}
              className={`flex-1 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                style.gap_style === opt.id
                  ? 'bg-primary text-canvas'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {style.gap_style === 'line' && (
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-muted">Linienbreite (em):</span>
            <input
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={style.gap_line_width_em}
              onChange={e => onChangeStyle({ gap_line_width_em: Number(e.target.value) })}
              className="w-20 rounded-md border border-line bg-raised px-2 py-1 text-xs text-ink"
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={style.wrap_table_env}
            onChange={e => onChangeStyle({ wrap_table_env: e.target.checked })}
            className="accent-primary"
          />
          In <code className="text-primary">\begin&#123;table&#125;[H]</code> einbetten
        </label>
        {style.wrap_table_env && (
          <div className="flex flex-col gap-2 pl-5">
            <input
              type="text"
              value={style.caption}
              onChange={e => onChangeStyle({ caption: e.target.value })}
              placeholder="Tabellenunterschrift (\caption)"
              className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs text-ink"
            />
            <input
              type="text"
              value={style.label}
              onChange={e => onChangeStyle({ label: e.target.value })}
              placeholder="Label (z. B. tab:messwerte)"
              className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs font-mono text-ink"
            />
          </div>
        )}
      </div>
    </div>
  )
}
