// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useMemo } from 'react'
import {
  AlertTriangle,
  Circle,
  MapPin,
  MousePointer2,
  Plus,
  RotateCcw,
  Route,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Field } from '../../../../../components/ui'
import type { FlaschenzugConfig, RopeConfig, RopeSegmentConfig } from '../../../typesFlasche'
import { validateRopePaths } from '../../../utilsFlasche'
import type { CanvasEditorMode, CanvasPoint, RopeSideMode } from '../../../utilsFlascheCanvas'
import { SIDE_META } from '../types'

const MODE_OPTIONS: { value: CanvasEditorMode; label: string; icon: React.ReactNode; title: string }[] = [
  { value: 'move', label: 'Bewegen', icon: <MousePointer2 size={14} />, title: 'Elemente verschieben oder Arbeitsfläche ziehen' },
  { value: 'pulley', label: 'Rolle', icon: <Circle size={14} />, title: 'Rolle platzieren' },
  { value: 'anchor', label: 'Punkt', icon: <MapPin size={14} />, title: 'Befestigungspunkt platzieren' },
  { value: 'rope', label: 'Seil', icon: <Route size={14} />, title: 'Seilpfad durch Anklicken aufbauen' },
]

const TOOLBAR_SIDE_OPTIONS: { value: RopeSideMode; label: string; title: string }[] = [
  { value: 'auto', label: 'Auto', title: 'Wählt cw/ccw automatisch nach Klick-Position an der Rolle' },
  { value: 'cw', label: SIDE_META.cw.shortLabel, title: SIDE_META.cw.label },
  { value: 'ccw', label: SIDE_META.ccw.shortLabel, title: SIDE_META.ccw.label },
]

export interface CanvasToolbarProps {
  mode: CanvasEditorMode
  setMode: (mode: CanvasEditorMode) => void
  zoomLevel: number
  setZoomLevel: React.Dispatch<React.SetStateAction<number>>
  panOffset: CanvasPoint
  resetView: () => void
  cfg: FlaschenzugConfig
  activeRope?: RopeConfig
  selectedRopeId: string
  setSelectedRopeId: (id: string) => void
  addRope: () => void
  clearActiveRopePath: () => void
  toggleActiveRopeSegmentSide: (segmentIdx: number) => void
  removeActiveRopeSegment: (segmentIdx: number) => void
  removeLastActiveRopePoint: () => void
  ropeSide: RopeSegmentConfig['side']
  setRopeSide: (side: RopeSegmentConfig['side']) => void
  ropeSideMode: RopeSideMode
  setRopeSideMode: (mode: RopeSideMode) => void
}

export const CanvasToolbar: React.FC<CanvasToolbarProps> = ({
  mode,
  setMode,
  zoomLevel,
  setZoomLevel,
  panOffset,
  resetView,
  cfg,
  activeRope,
  setSelectedRopeId,
  addRope,
  clearActiveRopePath,
  toggleActiveRopeSegmentSide,
  removeActiveRopeSegment,
  removeLastActiveRopePoint,
  ropeSideMode,
  setRopeSideMode,
  setRopeSide,
}) => {
  const pulleyNames = useMemo(() => new Set(cfg.pulleys.map(p => p.name)), [cfg.pulleys])
  const anchorNames = useMemo(() => new Set(cfg.anchors.map(a => a.name)), [cfg.anchors])

  const activeRopeDiagnostics = useMemo(() => {
    if (!activeRope) return []
    return validateRopePaths(cfg).filter(d => d.ropeId === activeRope.id)
  }, [activeRope, cfg])

  const segmentErrors = useMemo(() => {
    const map = new Map<number, string[]>()
    for (const d of activeRopeDiagnostics) {
      if (d.segmentIndex === undefined) continue
      const existing = map.get(d.segmentIndex) ?? []
      existing.push(d.message)
      map.set(d.segmentIndex, existing)
    }
    return map
  }, [activeRopeDiagnostics])

  const canUndoLastPoint = Boolean(activeRope && activeRope.path.length > 0)

  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-center">
        <div className="grid flex-1 grid-cols-4 gap-2">
          {MODE_OPTIONS.map(option => (
            <button
              key={option.value}
              type="button"
              title={option.title}
              onClick={() => setMode(option.value)}
              className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${
                mode === option.value
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-line bg-raised text-muted hover:bg-overlay hover:text-ink'
              }`}
            >
              {option.icon}
              <span>{option.label}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-line bg-raised p-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoomLevel(z => Math.max(0.4, z / 1.2))}
            title="Herauszoomen"
            className="flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-overlay hover:text-ink transition-colors"
          >
            <ZoomOut size={14} />
          </button>
          <span className="text-xs font-mono font-medium px-1.5 min-w-[44px] text-center text-muted select-none">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoomLevel(z => Math.min(4.0, z * 1.2))}
            title="Hineinzoomen"
            className="flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-overlay hover:text-ink transition-colors"
          >
            <ZoomIn size={14} />
          </button>
          {(panOffset.x !== 0 || panOffset.y !== 0 || zoomLevel !== 1.0) && (
            <button
              type="button"
              onClick={resetView}
              title="Ansicht und Zoom zurücksetzen"
              className="flex h-8 items-center justify-center gap-1 rounded px-2 text-xs font-semibold text-muted hover:bg-overlay hover:text-ink transition-colors"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {mode === 'rope' && (
        <div className="space-y-2.5 rounded-lg border border-primary/25 bg-primary/5 p-3">
          <div className="grid grid-cols-[1fr_auto_auto_auto] items-end gap-2">
            <Field label="Aktives Seil">
              <select
                aria-label="Aktives Seil"
                value={activeRope?.id ?? ''}
                onChange={event => setSelectedRopeId(event.target.value)}
                className="h-9 w-full rounded-lg border border-line bg-raised px-3 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {cfg.ropes.length === 0 && <option value="">Kein Seil</option>}
                {cfg.ropes.map(rope => (
                  <option key={rope.id} value={rope.id}>
                    {rope.name}
                  </option>
                ))}
              </select>
            </Field>
            <button
              type="button"
              onClick={addRope}
              title="Seil hinzufügen"
              aria-label="Seil hinzufügen"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-raised text-muted hover:bg-overlay hover:text-ink transition-colors"
            >
              <Plus size={15} />
            </button>
            <button
              type="button"
              onClick={removeLastActiveRopePoint}
              disabled={!canUndoLastPoint}
              title="Letzten Punkt zurück"
              aria-label="Letzten Punkt zurück"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-raised text-muted hover:bg-overlay hover:text-ink disabled:opacity-40 transition-colors"
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              onClick={clearActiveRopePath}
              disabled={!activeRope}
              title="Aktiven Seilpfad leeren"
              aria-label="Aktiven Seilpfad leeren"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-raised text-muted hover:bg-error/10 hover:text-error disabled:opacity-40 transition-colors"
            >
              <Trash2 size={15} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col gap-1 shrink-0">
              <span className="text-caption">Nächste Rollen-Seite</span>
              <div className="inline-flex rounded-lg border border-line bg-raised p-0.5" role="group" aria-label="Rollen-Seite">
                {TOOLBAR_SIDE_OPTIONS.map(option => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={ropeSideMode === option.value}
                    onClick={() => {
                      setRopeSideMode(option.value)
                      if (option.value !== 'auto') setRopeSide(option.value)
                    }}
                    title={option.title}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      ropeSideMode === option.value
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-muted hover:bg-overlay hover:text-ink'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-caption">Aktueller Pfad</span>
              <div
                aria-label="Aktueller Seilpfad"
                className="flex min-h-[34px] flex-wrap items-center gap-1 rounded-lg border border-line bg-canvas px-2 py-1 text-xs"
              >
                {!activeRope || activeRope.path.length === 0 ? (
                  <span className="px-1 text-muted">Noch keine Punkte — Rollen oder Punkte im Canvas anklicken</span>
                ) : (
                  activeRope.path.map((segment, idx) => {
                    const isPulley = pulleyNames.has(segment.name)
                    const isAnchor = anchorNames.has(segment.name)
                    const errMessages = segmentErrors.get(idx)
                    const hasError = Boolean(errMessages && errMessages.length > 0)
                    const isUnknown = !isPulley && !isAnchor

                    const chipTone = hasError
                      ? 'border-error/60 bg-error/10 text-error'
                      : isPulley
                        ? 'border-amber-500/40 bg-amber-500/10 text-ink'
                        : isUnknown
                          ? 'border-error/50 bg-error/10 text-error'
                          : 'border-teal-500/40 bg-teal-500/10 text-ink'

                    const titleText = hasError
                      ? errMessages!.join(' ')
                      : isPulley
                        ? `${segment.name} (${SIDE_META[segment.side].label}) — Klick kehrt Richtung um`
                        : segment.name

                    return (
                      <React.Fragment key={segment.id ?? `${idx}-${segment.name}`}>
                        {idx > 0 && (
                          <span className="text-[11px] text-muted select-none" aria-hidden="true">
                            →
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${chipTone}`}
                          title={titleText}
                        >
                          {hasError && <AlertTriangle size={11} className="shrink-0" aria-hidden="true" />}
                          {isPulley ? (
                            <button
                              type="button"
                              onClick={() => toggleActiveRopeSegmentSide(idx)}
                              aria-label={`${segment.name} Richtung umkehren`}
                              className="inline-flex items-center gap-1 hover:underline focus:outline-none"
                            >
                              <span>{segment.name}</span>
                              <span className="font-mono text-amber-400">
                                {SIDE_META[segment.side].symbol}
                              </span>
                            </button>
                          ) : (
                            <span>{segment.name || 'Leer'}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeActiveRopeSegment(idx)}
                            title={`${segment.name || `Punkt ${idx + 1}`} entfernen`}
                            aria-label={`Pfadpunkt ${idx + 1} (${segment.name || 'leer'}) entfernen`}
                            className="ml-0.5 rounded p-0.5 text-muted hover:bg-overlay hover:text-error transition-colors"
                          >
                            <X size={10} />
                          </button>
                        </span>
                      </React.Fragment>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
