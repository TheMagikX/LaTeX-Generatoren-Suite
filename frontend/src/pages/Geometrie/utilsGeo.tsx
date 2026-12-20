// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState, type ChangeEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Switch, Field, Input, Collapsible } from '../../components/ui'
import { StrokeStyleBar } from '../Koordinatensystem/components/KoordControls'
import { buildHelperStyle, parseHelperStyle } from './geoPreviewMath'
import type { HelperLine } from './typesGeo'

export const HelperLineEditor = ({
  label,
  value,
  onChange,
}: {
  label: ReactNode
  value: HelperLine
  onChange: (v: HelperLine) => void
}) => {
  const [expanded, setExpanded] = useState(false)
  const upd = (patch: Partial<HelperLine>) => onChange({ ...value, ...patch })
  const parsed = parseHelperStyle(value.style)
  const updStyle = (patch: Partial<typeof parsed>) =>
    upd({ style: buildHelperStyle({ ...parsed, ...patch }) })

  return (
    <div className={`flex flex-col rounded-xl border transition-all duration-200 shrink-0 overflow-hidden ${value.show ? 'bg-raised/40 border-rim/60 shadow-sm' : 'bg-raised/10 border-line/40 hover:bg-raised/30'}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded(prev => !prev)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setExpanded(prev => !prev)
          }
        }}
        className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer hover:bg-overlay/20 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          {expanded
            ? <ChevronDown size={15} className="text-primary shrink-0" />
            : <ChevronRight size={15} className="text-ghost shrink-0" />}
          <span className="text-sm font-semibold text-ink truncate">{label}</span>
        </div>
        <div onClick={e => e.stopPropagation()} className="shrink-0">
          <Switch checked={value.show} onChange={(v: boolean) => upd({ show: v })} />
        </div>
      </div>
      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-rim/50 space-y-4">
          <div className="flex flex-wrap gap-4">
            <Switch label="Beschriftung" checked={value.show_label} onChange={(v: boolean) => upd({ show_label: v })} />
            <Switch label="Rechter Winkel" checked={value.show_right_angle} onChange={(v: boolean) => upd({ show_right_angle: v })} />
          </div>

          <Field label="Farbe, Linienstärke & Linienstil">
            <StrokeStyleBar
              color={parsed.color}
              lineWidth={parsed.lineWidth}
              lineStyle={parsed.lineStyle}
              onChangeColor={color => updStyle({ color })}
              onChangeLineWidth={lineWidth => updStyle({ lineWidth })}
              onChangeLineStyle={lineStyle => updStyle({ lineStyle })}
            />
          </Field>

          <Field label="Beschriftung (LaTeX)">
            <Input value={value.label} onChange={(e: ChangeEvent<HTMLInputElement>) => upd({ label: e.target.value })} className="bg-panel/50 border-rim/50" />
          </Field>

          <Collapsible title="Erweiterte TikZ-Optionen" defaultOpen={false}>
            <div className="space-y-3 pt-2">
              <Field label="Linienstil (Roh-TikZ)">
                <Input
                  value={value.style}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => upd({ style: e.target.value })}
                  className="bg-panel/50 border-rim/50 font-mono text-xs"
                  placeholder="z. B. dashed, color=#2563eb, thick"
                />
              </Field>
              <Field label="Zusätzliche Node-Optionen (TikZ)">
                <Input
                  value={value.options}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => upd({ options: e.target.value })}
                  className="bg-panel/50 border-rim/50 font-mono text-xs"
                />
              </Field>
            </div>
          </Collapsible>
        </div>
      )}
    </div>
  )
}
