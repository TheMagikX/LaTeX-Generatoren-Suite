// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Cpu, Link2, MapPin, MousePointer2, RotateCcw } from 'lucide-react'
import { Field, Input } from '../../../../../components/ui'
import { COMP_TYPES } from '../../../constantsSchalt'
import type { SchaltCanvasMode } from '../../../utilsSchaltCanvas'

const MODE_OPTIONS: { value: SchaltCanvasMode; label: string; icon: React.ReactNode; title: string }[] = [
  { value: 'move', label: 'Bewegen', icon: <MousePointer2 size={14} />, title: 'Knoten verschieben' },
  { value: 'node', label: 'Knoten', icon: <MapPin size={14} />, title: 'Knoten auf dem Raster platzieren' },
  { value: 'component', label: 'Bauteil', icon: <Cpu size={14} />, title: 'Bauteil zwischen zwei Knoten setzen' },
]

interface SchaltCanvasToolbarProps {
  mode: SchaltCanvasMode
  onModeChange: (mode: SchaltCanvasMode) => void
  componentType: string
  onComponentTypeChange: (type: string) => void
  componentLabel: string
  onComponentLabelChange: (label: string) => void
  componentValue: string
  onComponentValueChange: (value: string) => void
  hasPendingNode: boolean
  onClearPendingNode: () => void
  chainMode: boolean
  onToggleChainMode: () => void
  pendingLabel: string
  hasPanOffset: boolean
  onResetPan: () => void
  nodeCount: number
  componentCount: number
}

export const SchaltCanvasToolbar: React.FC<SchaltCanvasToolbarProps> = ({
  mode,
  onModeChange,
  componentType,
  onComponentTypeChange,
  componentLabel,
  onComponentLabelChange,
  componentValue,
  onComponentValueChange,
  hasPendingNode,
  onClearPendingNode,
  chainMode,
  onToggleChainMode,
  pendingLabel,
  hasPanOffset,
  onResetPan,
  nodeCount,
  componentCount,
}) => (
  <>
    <div className="grid grid-cols-3 gap-2">
      {MODE_OPTIONS.map(option => (
        <button
          key={option.value}
          type="button"
          title={option.title}
          onClick={() => onModeChange(option.value)}
          className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${mode === option.value
            ? 'border-primary bg-primary/15 text-primary'
            : 'border-line bg-raised text-muted hover:bg-overlay hover:text-ink'
            }`}
        >
          {option.icon}
          <span>{option.label}</span>
        </button>
      ))}
    </div>

    <div className="grid grid-cols-[1fr_0.75fr_0.75fr_auto_auto] items-end gap-2">
      <Field label="Bauteil-Typ">
        <select
          value={componentType}
          onChange={event => onComponentTypeChange(event.target.value)}
          disabled={mode !== 'component'}
          className="h-10 w-full rounded-lg border border-line bg-raised px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
        >
          {COMP_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
        </select>
      </Field>
      <Field label="Bezeichnung">
        <Input
          value={componentLabel}
          onChange={event => onComponentLabelChange(event.target.value)}
          disabled={mode !== 'component'}
          className="h-10 text-xs"
          placeholder="R1"
          title="TikZ-Option: l="
        />
      </Field>
      <Field label="Wert">
        <Input
          value={componentValue}
          onChange={event => onComponentValueChange(event.target.value)}
          disabled={mode !== 'component'}
          className="h-10 text-xs"
          placeholder="100Ω"
          title="TikZ-Option: a="
        />
      </Field>
      <button
        type="button"
        onClick={onToggleChainMode}
        disabled={mode !== 'component'}
        aria-pressed={chainMode}
        title="Ketten-Modus: Endknoten automatisch als nächsten Startpunkt übernehmen (oder Shift+Klick)"
        className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors disabled:opacity-40 ${
          chainMode
            ? 'border-primary bg-primary/15 text-primary'
            : 'border-line bg-raised text-muted hover:bg-overlay hover:text-ink'
        }`}
      >
        <Link2 size={15} />
      </button>
      <button
        type="button"
        onClick={onClearPendingNode}
        disabled={!hasPendingNode}
        title="Bauteil-Auswahl zurücksetzen"
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-raised text-muted hover:bg-overlay hover:text-ink disabled:opacity-40"
      >
        <RotateCcw size={15} />
      </button>
    </div>

    <div className="flex h-9 items-center justify-between gap-3 rounded-lg border border-line bg-raised/50 px-3 text-xs text-muted">
      <span>
        {mode === 'component'
          ? `${pendingLabel} (freie Rasterpunkte erzeugen neue Knoten).`
          : mode === 'node'
            ? 'Freie Rasterpunkte erzeugen Knoten.'
            : 'Knoten ziehen, Hintergrund ziehen verschiebt Ansicht.'}
      </span>
      <div className="flex items-center gap-3">
        {hasPanOffset && (
          <button
            type="button"
            onClick={onResetPan}
            title="Ansicht auf (0,0) zurücksetzen"
            className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            <RotateCcw size={12} />
            <span>(0,0) zentrieren</span>
          </button>
        )}
        <span>{nodeCount} Knoten · {componentCount} Bauteile</span>
      </div>
    </div>
  </>
)
