// SPDX-License-Identifier: AGPL-3.0-or-later

import { Check, Pipette } from 'lucide-react'
import { COLOR_PRESETS, LINE_STYLE_PRESETS, LINE_WIDTH_OPTIONS } from '../constants/stylePresets'
import { tikzColorToHex } from '../utils/tikzColor'

const LEGACY_TIKZ_COLOR_MAP: Record<string, string> = {
  black: '#1e293b',
  darkgray: '#334155',
  gray: '#64748b',
  'gray!70': '#64748b',
  'gray!50': '#64748b',
  lightgray: '#94a3b8',
  blue: '#2563eb',
  red: '#ef4444',
  green: '#10b981',
  purple: '#8b5cf6',
  violet: '#8b5cf6',
  orange: '#f97316',
  teal: '#06b6d4',
  cyan: '#06b6d4',
}

export const resolveDisplayHex = (color?: string | null, fallback = '#2563eb'): string => {
  if (!color) return fallback
  const trimmed = color.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed
  const lower = trimmed.toLowerCase()
  if (LEGACY_TIKZ_COLOR_MAP[lower]) {
    return LEGACY_TIKZ_COLOR_MAP[lower]
  }
  const baseName = lower.split('!')[0]
  if (trimmed.indexOf('!') === -1 && LEGACY_TIKZ_COLOR_MAP[baseName]) {
    return LEGACY_TIKZ_COLOR_MAP[baseName]
  }
  return tikzColorToHex(trimmed, LEGACY_TIKZ_COLOR_MAP[baseName] || fallback)
}

export const ColorPalettePicker = ({
  value,
  onChange,
  compact = false,
  label,
  fallbackColor = '#2563eb',
  showHex = false,
}: {
  value: string
  onChange: (hex: string) => void
  compact?: boolean
  label?: string
  fallbackColor?: string
  showHex?: boolean
}) => {
  const displayHex = resolveDisplayHex(value, fallbackColor)
  const normalizedValue = (value || '').trim().toLowerCase()
  const compareHex =
    /^[0-9a-f]{3}$|^[0-9a-f]{6}$/.test(normalizedValue) || normalizedValue.startsWith('#')
      ? displayHex.toLowerCase()
      : (LEGACY_TIKZ_COLOR_MAP[normalizedValue] || normalizedValue)
  const isCustomColor = !COLOR_PRESETS.some(cp => cp.color.toLowerCase() === compareHex)
  const sizeCls = compact ? 'w-5 h-5' : 'w-6 h-6'

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {label && <span className="text-caption text-muted whitespace-nowrap">{label}:</span>}
      {COLOR_PRESETS.map(cp => {
        const isActive = compareHex === cp.color.toLowerCase()
        return (
          <button
            key={cp.id}
            type="button"
            onClick={() => onChange(cp.color)}
            className={`${sizeCls} rounded-full border transition-all flex items-center justify-center cursor-pointer ${
              isActive
                ? 'ring-2 ring-primary ring-offset-1 ring-offset-panel scale-110 border-white/40 shadow-xs'
                : 'border-black/20 hover:scale-105 opacity-85 hover:opacity-100'
            }`}
            style={{ backgroundColor: cp.color }}
            title={cp.label}
          >
            {isActive && (
              <Check
                size={compact ? 10 : 11}
                className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]"
                strokeWidth={3}
              />
            )}
          </button>
        )
      })}
      <label
        className={`${compact ? 'h-5' : 'h-6'} px-1.5 rounded-lg border flex items-center ${showHex ? 'gap-1.5' : 'gap-1'} cursor-pointer transition-all ml-0.5 ${
          isCustomColor
            ? showHex
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-primary bg-primary/20 ring-2 ring-primary/40 text-primary shadow-xs'
            : showHex
              ? 'border-line hover:border-rim bg-panel text-ghost'
              : 'border-line hover:border-rim bg-panel/90 text-ghost hover:text-ink'
        }`}
        title={`Eigene Farbe wählen (aktuell: ${value || displayHex})`}
      >
        {!showHex && (
          <Pipette size={compact ? 10 : 12} className={isCustomColor ? 'text-primary' : 'text-muted'} />
        )}
        <span
          className={`${showHex ? 'w-3.5 h-3.5' : compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} rounded-full border border-black/20 shrink-0 shadow-2xs`}
          style={{ backgroundColor: displayHex }}
        />
        {showHex && (
          <span className="text-[10px] font-mono font-medium uppercase">
            {value || displayHex}
          </span>
        )}
        <input
          type="color"
          value={displayHex}
          onChange={e => onChange(e.target.value)}
          className="sr-only"
        />
      </label>
    </div>
  )
}

export const LineWidthSelect = ({
  value,
  onChange,
  defaultValue = 'very thick',
  className = 'px-2.5 py-1 bg-panel border border-line rounded-lg text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer h-7',
  title = 'Linienstärke',
}: {
  value: string | undefined
  onChange: (v: string) => void
  defaultValue?: string
  className?: string
  title?: string
}) => (
  <select
    value={value || defaultValue}
    onChange={e => onChange(e.target.value)}
    className={className}
    title={title}
  >
    {LINE_WIDTH_OPTIONS.map(opt => (
      <option key={opt.value} value={opt.value}>
        {opt.label}
      </option>
    ))}
  </select>
)

export const LineWidthButtons = ({
  value,
  onChange,
  defaultValue = 'very thick',
}: {
  value: string | undefined
  onChange: (v: string) => void
  defaultValue?: string
}) => {
  const current = value || defaultValue
  return (
    <div className="flex items-center flex-wrap gap-1 bg-panel p-1 rounded-lg border border-line">
      {LINE_WIDTH_OPTIONS.map(opt => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-2 py-0.5 text-xs rounded transition-all cursor-pointer ${
            current === opt.value
              ? 'bg-raised text-ink font-semibold shadow-2xs'
              : 'text-ghost hover:text-ink'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export const LineStylePicker = ({
  value,
  onChange,
  label,
  variant = 'svg',
  svgWidth = 24,
  buttonClassName,
}: {
  value: string | undefined
  onChange: (v: string) => void
  label?: string
  variant?: 'svg' | 'text'
  svgWidth?: number
  buttonClassName?: string
}) => {
  const currentStyle = value || 'solid'

  if (variant === 'text') {
    return (
      <div className="flex items-center flex-wrap gap-1 bg-panel p-1 rounded-lg border border-line">
        {LINE_STYLE_PRESETS.map(opt => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-2 py-0.5 text-xs rounded transition-all cursor-pointer ${
              currentStyle === opt.value
                ? 'bg-raised text-ink font-semibold shadow-2xs'
                : 'text-ghost hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {label && <span className="text-caption text-muted whitespace-nowrap">{label}:</span>}
      {LINE_STYLE_PRESETS.map(lsp => {
        const isActive = currentStyle === lsp.value
        return (
          <button
            key={lsp.id}
            type="button"
            onClick={() => onChange(lsp.value)}
            className={`${buttonClassName ?? 'h-7 px-2 rounded-lg'} border flex items-center justify-center transition-all cursor-pointer ${
              isActive
                ? 'border-primary ring-2 ring-primary/40 bg-primary/20 text-primary shadow-xs'
                : 'border-line/70 hover:border-rim bg-panel/70 text-muted hover:text-ink'
            }`}
            title={lsp.label}
          >
            <svg width={svgWidth} height="6" viewBox={`0 0 ${svgWidth} 6`} className="overflow-visible">
              <line
                x1="1"
                y1="3"
                x2={svgWidth - 1}
                y2="3"
                stroke="currentColor"
                strokeWidth={isActive ? '2.5' : '1.8'}
                strokeDasharray={lsp.dashArray}
                strokeLinecap="round"
              />
            </svg>
          </button>
        )
      })}
    </div>
  )
}

export const StrokeStyleBar = ({
  color,
  lineWidth,
  lineStyle,
  onChangeColor,
  onChangeLineWidth,
  onChangeLineStyle,
  compact = true,
  fallbackColor = '#2563eb',
  showHex = false,
  widthVariant = 'select',
  styleVariant = 'svg',
}: {
  color: string
  lineWidth: string
  lineStyle: string
  onChangeColor: (v: string) => void
  onChangeLineWidth: (v: string) => void
  onChangeLineStyle: (v: string) => void
  compact?: boolean
  fallbackColor?: string
  showHex?: boolean
  widthVariant?: 'select' | 'buttons'
  styleVariant?: 'svg' | 'text'
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2.5 bg-panel/40 p-2 rounded-lg border border-line/40">
    <ColorPalettePicker
      value={color}
      onChange={onChangeColor}
      compact={compact}
      fallbackColor={fallbackColor}
      showHex={showHex}
    />

    <div className="h-5 w-px bg-line/60 hidden sm:block" />

    {widthVariant === 'buttons' ? (
      <LineWidthButtons value={lineWidth} onChange={onChangeLineWidth} />
    ) : (
      <LineWidthSelect value={lineWidth} onChange={onChangeLineWidth} />
    )}

    <div className="h-5 w-px bg-line/60 hidden sm:block" />

    <LineStylePicker value={lineStyle} onChange={onChangeLineStyle} variant={styleVariant} svgWidth={22} />
  </div>
)
