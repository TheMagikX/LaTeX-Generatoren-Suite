// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo } from 'react'
import * as math from 'mathjs'
import { Info } from 'lucide-react'
import { Label, Switch, NumberInput } from '../../../components/ui'
import { FILL_PATTERNS } from '../constantsKoord'
import {
  resolveDisplayHex,
  ColorPalettePicker,
  StrokeStyleBar,
} from '../../../components/StyleControls'

export { resolveDisplayHex, ColorPalettePicker, StrokeStyleBar }

export const ShadeStyleEditor = ({
  fill,
  alpha,
  pattern,
  patternDistance,
  draw,
  drawShow,
  drawColor,
  onChangeFill,
  onChangeAlpha,
  onChangePattern,
  onChangePatternDistance,
  onChangeDrawShow,
  onChangeDrawColor,
}: {
  fill: string
  alpha: number
  pattern: string
  patternDistance?: number
  draw?: string
  drawShow?: boolean
  drawColor?: string | null
  onChangeFill: (v: string) => void
  onChangeAlpha: (v: number) => void
  onChangePattern: (v: string) => void
  onChangePatternDistance: (v: number) => void
  onChangeDrawShow: (v: boolean) => void
  onChangeDrawColor: (v: string | null) => void
}) => {
  const safeAlpha = Number.isNaN(Number(alpha)) ? 0.5 : Math.max(0, Math.min(1, Number(alpha)))
  const safeDist = patternDistance ?? 3.0
  const effectiveDrawShow = drawShow ?? (!!draw && draw.trim().toLowerCase() !== 'none')
  const useCustomDrawColor = Boolean(drawColor && drawColor.trim() && drawColor.trim().toLowerCase() !== 'none')

  return (
    <div className="space-y-2.5">
      {/* Stil-Zeile: Füllfarbe, Alpha-Slider, Muster & Musterlinienabstand */}
      <div className="flex flex-wrap items-center gap-2.5 bg-panel/40 p-2 rounded-lg border border-line/40">
        <div className="flex flex-col gap-1 shrink-0">
          <span className="text-[10px] uppercase tracking-wider text-ghost font-semibold">Füllung</span>
          <ColorPalettePicker value={fill} onChange={onChangeFill} compact />
        </div>

        <div className="h-7 w-px bg-line/60 hidden md:block" />

        <div className="flex flex-col gap-1 min-w-[88px] flex-1 max-w-[130px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] uppercase tracking-wider text-ghost font-semibold">Alpha</span>
            <span className="text-[10px] font-mono text-primary">{Math.round(safeAlpha * 100)} %</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={safeAlpha}
            onChange={e => onChangeAlpha(parseFloat(e.target.value))}
            className="w-full cursor-pointer h-5 accent-primary"
            title={`Deckkraft: ${Math.round(safeAlpha * 100)} %`}
          />
        </div>

        <div className="h-7 w-px bg-line/60 hidden md:block" />

        <div className="flex items-end gap-2 shrink-0">
          <div className="flex flex-col gap-1 w-[112px]">
            <span className="text-[10px] uppercase tracking-wider text-ghost font-semibold">Muster</span>
            <select
              value={pattern}
              onChange={e => onChangePattern(e.target.value)}
              className="w-full px-1.5 py-1 bg-panel border border-line rounded-md text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer h-7"
            >
              {FILL_PATTERNS.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {pattern !== 'none' && (
            <div className="flex flex-col gap-1 w-[74px]">
              <span className="text-[10px] uppercase tracking-wider text-ghost font-semibold" title="Musterlinienabstand in pt">Abstand</span>
              <NumberInput
                step="0.5"
                min="0.5"
                value={safeDist}
                onChange={e => {
                  const v = parseFloat(e.target.value)
                  onChangePatternDistance(Number.isNaN(v) ? 3.0 : Math.max(0.5, v))
                }}
                className="h-7 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Rand-Zeile: Toggle + optional eigene Randfarbe */}
      <div className="flex flex-wrap items-center gap-3 bg-panel/40 px-2.5 py-2 rounded-lg border border-line/40">
        <Switch
          checked={effectiveDrawShow}
          onChange={onChangeDrawShow}
          label="Rand"
        />

        {effectiveDrawShow && (
          <>
            <div className="h-5 w-px bg-line/60" />
            <label className="flex items-center gap-1.5 text-xs text-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useCustomDrawColor}
                onChange={e => onChangeDrawColor(e.target.checked ? resolveDisplayHex(fill) : null)}
                className="w-3.5 h-3.5 accent-primary rounded"
              />
              <span>Extra Farbe</span>
            </label>
            {useCustomDrawColor ? (
              <ColorPalettePicker
                value={drawColor || resolveDisplayHex(fill)}
                onChange={onChangeDrawColor}
                compact
              />
            ) : (
              <span className="text-[11px] text-ghost flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: resolveDisplayHex(fill) }}
                />
                Wie Füllung (100 %)
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export const Chk = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <label className="flex items-center gap-2 cursor-pointer select-none" >
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="w-4 h-4 accent-primary rounded" />
    <span className="text-sm text-ink" > {label} </span>
  </label>
)

export const PatternSel = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <div>
    <Label className="text-caption" > Muster </Label>
    <select value={value} onChange={e => onChange(e.target.value)}
      className="w-full px-3 py-2 bg-panel border border-line rounded-md text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer h-8 text-xs" >
      {FILL_PATTERNS.map(p => <option key={p} value={p} > {p} </option>)}
    </select>
  </div>
)

export const IntegralHelper = ({ func, a, b }: { func: string; a: number; b: number }) => {
  const area = useMemo(() => {
    if (!func || a === b) return null
    try {
      const safeFunc = func
        .replace(/(\d)x/g, '$1*x')
        .replace(/x(\d)/g, 'x*$1')
        .replace(/abs\(/g, 'abs(')

      const code = math.compile(safeFunc)
      const n = 1000
      const dx = (b - a) / n
      let sum = 0
      for (let i = 0; i <= n; i++) {
        const x = a + i * dx
        const y = code.evaluate({ x })
        if (i === 0 || i === n) sum += y / 2
        else sum += y
      }
      return Math.abs(sum * dx)
    } catch {
      return null
    }
  }, [func, a, b])

  if (area === null) return null

  return (
    <div className="mt-2 px-2 py-1 bg-primary/10 border border-primary/20 rounded text-metadata text-primary flex items-center gap-1.5" >
      <Info size={12} /> Flächeninhalt ≈ {area.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} FE
    </div>
  )
}
