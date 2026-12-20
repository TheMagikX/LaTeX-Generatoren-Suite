// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Repeat, Trash2, X } from 'lucide-react'
import { PULLEY_LABEL_POSITIONS } from '../../../constantsFlasche'
import type { AnchorConfig, FlaschenzugConfig, PulleyConfig } from '../../../typesFlasche'
import type { CanvasEditorMode } from '../../../utilsFlascheCanvas'
import { SIDE_META, type SelectedCanvasElement } from '../types'
import {
  removeAnchor,
  removeManualMount,
  removeMass,
  removePulley,
  removeRope,
  removeRopeSegment,
  toggleRopeSegmentSide,
  updateAnchor,
  updateManualMount,
  updateMass,
  updatePulley,
  updateRope,
  updateRopeSegmentSide,
} from '../utils/mutations'
import { MassInspector } from './inspectors/MassInspector'
import { ManualMountInspector } from './inspectors/ManualMountInspector'

export interface CanvasInspectorProps {
  mode: CanvasEditorMode
  selectedElement: SelectedCanvasElement | null
  onClearSelection: () => void
  cfg: FlaschenzugConfig
  setCfg: React.Dispatch<React.SetStateAction<FlaschenzugConfig>>
}

const inputCls =
  'h-8 w-full rounded-md border border-line bg-raised px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary'
const labelCls = 'text-[10px] font-bold uppercase tracking-wider text-muted'

export const CanvasInspector: React.FC<CanvasInspectorProps> = ({
  mode,
  selectedElement,
  onClearSelection,
  cfg,
  setCfg,
}) => {
  if (!selectedElement) {
    return (
      <div className="rounded-lg border border-line bg-raised/50 px-3 py-2 text-xs text-muted">
        {mode === 'rope'
          ? 'Seilmodus: Elemente anklicken (Auto wählt cw/ccw nach Klick-Seite). Klick auf einen Seilbogen kehrt die Richtung um. Esc beendet den Seilmodus.'
          : 'Klick auf ein Element öffnet den Schnell-Inspektor (Entf löscht, Esc hebt Auswahl auf). Rasterpunkte werden auf 0,25 Einheiten gerundet.'}
      </div>
    )
  }

  let title = ''
  let body: React.ReactNode = null

  if (selectedElement.kind === 'pulley') {
    const p = cfg.pulleys.find(x => x.id === selectedElement.id)
    if (!p) return null
    title = `Rolle: ${p.name}`
    const upd = (updates: Partial<PulleyConfig>) => setCfg(c => updatePulley(c, p.id, updates))
    const del = () => {
      setCfg(c => removePulley(c, p.id))
      onClearSelection()
    }
    body = (
      <div className="space-y-2.5 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-pulley-name-${p.id}`}>Name</label>
            <input
              id={`insp-pulley-name-${p.id}`}
              type="text"
              value={p.name}
              onChange={e => upd({ name: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-pulley-label-${p.id}`}>Label</label>
            <input
              id={`insp-pulley-label-${p.id}`}
              type="text"
              value={p.label}
              onChange={e => upd({ label: e.target.value })}
              placeholder="z. B. R1"
              className={inputCls}
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-pulley-x-${p.id}`}>X</label>
            <input
              id={`insp-pulley-x-${p.id}`}
              type="number"
              step="0.25"
              value={p.x}
              onChange={e => upd({ x: parseFloat(e.target.value) || 0 })}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-pulley-y-${p.id}`}>Y</label>
            <input
              id={`insp-pulley-y-${p.id}`}
              type="number"
              step="0.25"
              value={p.y}
              onChange={e => upd({ y: parseFloat(e.target.value) || 0 })}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-pulley-r-${p.id}`}>Radius</label>
            <input
              id={`insp-pulley-r-${p.id}`}
              type="number"
              step="0.05"
              min="0.05"
              max="3"
              value={p.radius}
              onChange={e => upd({ radius: parseFloat(e.target.value) || 0.1 })}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-pulley-lpos-${p.id}`}>Label-Pos.</label>
            <select
              id={`insp-pulley-lpos-${p.id}`}
              value={p.label_pos}
              onChange={e => upd({ label_pos: e.target.value as PulleyConfig['label_pos'] })}
              className={inputCls}
            >
              {PULLEY_LABEL_POSITIONS.map(pos => (
                <option key={pos.value} value={pos.value}>
                  {pos.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-[1.2fr_1fr_1fr_auto] items-end gap-2">
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-pulley-mount-${p.id}`}>Halterung</label>
            <select
              id={`insp-pulley-mount-${p.id}`}
              value={p.mount}
              onChange={e => upd({ mount: e.target.value as PulleyConfig['mount'] })}
              className={inputCls}
            >
              <option value="Keine">Keine</option>
              <option value="Einseitig">Einseitig</option>
              <option value="Zweiseitig">Zweiseitig</option>
            </select>
          </div>
          {p.mount !== 'Keine' ? (
            <>
              <div className="space-y-1">
                <label className={labelCls} htmlFor={`insp-pulley-ma-${p.id}`}>H-Winkel (°)</label>
                <input
                  id={`insp-pulley-ma-${p.id}`}
                  type="number"
                  step="5"
                  value={p.mount_angle}
                  onChange={e => upd({ mount_angle: parseFloat(e.target.value) || 0 })}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className={labelCls} htmlFor={`insp-pulley-ml-${p.id}`}>H-Länge</label>
                <input
                  id={`insp-pulley-ml-${p.id}`}
                  type="number"
                  step="0.1"
                  value={p.mount_length}
                  onChange={e => upd({ mount_length: parseFloat(e.target.value) || 0.1 })}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </>
          ) : (
            <div className="hidden sm:block sm:col-span-2" />
          )}
          <button
            type="button"
            onClick={del}
            className="flex h-8 items-center gap-1.5 rounded-md border border-error/30 px-2.5 text-xs font-semibold text-error hover:bg-error/10 transition-colors"
          >
            <Trash2 size={13} />
            <span>Rolle löschen</span>
          </button>
        </div>
      </div>
    )
  } else if (selectedElement.kind === 'anchor') {
    const a = cfg.anchors.find(x => x.id === selectedElement.id)
    if (!a) return null
    title = `Befestigungspunkt: ${a.name}`
    const upd = (updates: Partial<AnchorConfig>) => setCfg(c => updateAnchor(c, a.id, updates))
    const del = () => {
      setCfg(c => removeAnchor(c, a.id))
      onClearSelection()
    }
    body = (
      <div className="grid grid-cols-2 sm:grid-cols-[1fr_1.2fr_0.8fr_0.8fr_1fr_0.8fr_auto] items-end gap-2 text-xs">
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-anchor-name-${a.id}`}>Name</label>
          <input
            id={`insp-anchor-name-${a.id}`}
            type="text"
            value={a.name}
            onChange={e => upd({ name: e.target.value })}
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-anchor-label-${a.id}`}>Label</label>
          <input
            id={`insp-anchor-label-${a.id}`}
            type="text"
            value={a.label}
            onChange={e => upd({ label: e.target.value })}
            placeholder="z. B. Decke"
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-anchor-x-${a.id}`}>X</label>
          <input
            id={`insp-anchor-x-${a.id}`}
            type="number"
            step="0.25"
            value={a.x}
            onChange={e => upd({ x: parseFloat(e.target.value) || 0 })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-anchor-y-${a.id}`}>Y</label>
          <input
            id={`insp-anchor-y-${a.id}`}
            type="number"
            step="0.25"
            value={a.y}
            onChange={e => upd({ y: parseFloat(e.target.value) || 0 })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-anchor-shape-${a.id}`}>Form</label>
          <select
            id={`insp-anchor-shape-${a.id}`}
            value={a.shape}
            onChange={e => upd({ shape: e.target.value as AnchorConfig['shape'] })}
            className={inputCls}
          >
            <option value="Kreis">Kreis</option>
            <option value="Rechteck">Rechteck</option>
            <option value="Keine">Keine</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-anchor-size-${a.id}`}>Größe</label>
          <input
            id={`insp-anchor-size-${a.id}`}
            type="number"
            step="0.5"
            value={a.size}
            onChange={e => upd({ size: parseFloat(e.target.value) || 1 })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <button
          type="button"
          onClick={del}
          className="flex h-8 items-center gap-1.5 rounded-md border border-error/30 px-2.5 text-xs font-semibold text-error hover:bg-error/10 transition-colors"
        >
          <Trash2 size={13} />
          <span>Löschen</span>
        </button>
      </div>
    )
  } else if (selectedElement.kind === 'mass') {
    const m = cfg.masses.find(x => x.id === selectedElement.id)
    if (!m) return null
    title = `Massestück: ${m.label || m.name || 'm'}`
    body = (
      <MassInspector
        mass={m}
        cfg={cfg}
        onUpdate={(id, updates) => setCfg(c => updateMass(c, id, updates))}
        onRemove={id => {
          setCfg(c => removeMass(c, id))
          onClearSelection()
        }}
      />
    )
  } else if (selectedElement.kind === 'manual_mount') {
    const hm = cfg.manual_mounts.find(x => x.id === selectedElement.id)
    if (!hm) return null
    title = 'Manuelle Halterung'
    body = (
      <ManualMountInspector
        mount={hm}
        onUpdate={(id, updates) => setCfg(c => updateManualMount(c, id, updates))}
        onRemove={id => {
          setCfg(c => removeManualMount(c, id))
          onClearSelection()
        }}
      />
    )
  } else if (selectedElement.kind === 'rope_segment') {
    const rope = cfg.ropes.find(r => r.id === selectedElement.ropeId)
    const seg = rope?.path[selectedElement.segmentIndex]
    if (!rope || !seg) return null
    const isPulley = cfg.pulleys.some(p => p.name === seg.name)
    title = `Seil: ${rope.name} · Punkt ${selectedElement.segmentIndex + 1} (${seg.name})`
    body = (
      <div className="space-y-2.5 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-[1.2fr_1fr_1fr_0.7fr_auto] items-end gap-2">
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-rope-name-${rope.id}`}>Seil-Name</label>
            <input
              id={`insp-rope-name-${rope.id}`}
              type="text"
              value={rope.name}
              onChange={e => setCfg(c => updateRope(c, rope.id, { name: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-rope-style-${rope.id}`}>Stil</label>
            <select
              id={`insp-rope-style-${rope.id}`}
              value={rope.style}
              onChange={e =>
                setCfg(c => updateRope(c, rope.id, { style: e.target.value as 'plain' | 'rope' }))
              }
              className={inputCls}
            >
              <option value="plain">Glatt</option>
              <option value="rope">Geflochten</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-rope-color-${rope.id}`}>Farbe</label>
            <input
              id={`insp-rope-color-${rope.id}`}
              type="text"
              value={rope.color}
              onChange={e => setCfg(c => updateRope(c, rope.id, { color: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls} htmlFor={`insp-rope-w-${rope.id}`}>Dicke</label>
            <input
              id={`insp-rope-w-${rope.id}`}
              type="number"
              step="0.5"
              min="0.5"
              value={rope.width}
              onChange={e =>
                setCfg(c => updateRope(c, rope.id, { width: parseFloat(e.target.value) || 1 }))
              }
              className={`${inputCls} font-mono`}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setCfg(c => removeRope(c, rope.id))
              onClearSelection()
            }}
            className="flex h-8 items-center gap-1.5 rounded-md border border-error/30 px-2.5 text-xs font-semibold text-error hover:bg-error/10 transition-colors"
          >
            <Trash2 size={13} />
            <span>Seil löschen</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/60">
          {isPulley && (
            <>
              <span className={labelCls}>Umlaufrichtung:</span>
              <div className="inline-flex rounded-md border border-line bg-raised p-0.5">
                {(['cw', 'ccw'] as const).map(side => (
                  <button
                    key={side}
                    type="button"
                    aria-pressed={seg.side === side}
                    onClick={() =>
                      setCfg(c => updateRopeSegmentSide(c, rope.id, selectedElement.segmentIndex, side))
                    }
                    className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                      seg.side === side
                        ? 'bg-primary text-white'
                        : 'text-muted hover:bg-overlay hover:text-ink'
                    }`}
                  >
                    {SIDE_META[side].shortLabel}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setCfg(c => toggleRopeSegmentSide(c, rope.id, selectedElement.segmentIndex))
                }
                className="flex h-7 items-center gap-1 rounded-md border border-line bg-raised px-2 text-[11px] font-semibold text-ink hover:bg-overlay transition-colors"
              >
                <Repeat size={12} />
                <span>Umkehren</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setCfg(c => removeRopeSegment(c, rope.id, selectedElement.segmentIndex))
              onClearSelection()
            }}
            className="ml-auto flex h-7 items-center gap-1 rounded-md border border-line bg-raised px-2 text-[11px] font-semibold text-muted hover:bg-error/10 hover:text-error transition-colors"
          >
            <Trash2 size={12} />
            <span>Segment entfernen</span>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      data-testid="canvas-inspector"
      className="rounded-lg border border-primary/30 bg-panel p-3 space-y-2.5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5">
        <span className="text-xs font-bold text-ink truncate">{title}</span>
        <button
          type="button"
          onClick={onClearSelection}
          title="Auswahl aufheben (Esc)"
          aria-label="Inspektor schließen"
          className="rounded p-1 text-muted hover:bg-overlay hover:text-ink transition-colors"
        >
          <X size={14} />
        </button>
      </div>
      {body}
    </div>
  )
}
