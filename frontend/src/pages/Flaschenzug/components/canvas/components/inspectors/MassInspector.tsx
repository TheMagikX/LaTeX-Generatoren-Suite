// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Trash2 } from 'lucide-react'
import type { FlaschenzugConfig, MassConfig } from '../../../../typesFlasche'

interface MassInspectorProps {
  mass: MassConfig
  cfg: FlaschenzugConfig
  onUpdate: (id: string, updates: Partial<MassConfig>) => void
  onRemove: (id: string) => void
}

const inputCls =
  'h-8 w-full rounded-md border border-line bg-raised px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary'
const labelCls = 'text-[10px] font-bold uppercase tracking-wider text-muted'

export const MassInspector: React.FC<MassInspectorProps> = ({
  mass: m,
  cfg,
  onUpdate,
  onRemove,
}) => {
  const isCustom = Boolean(
    m.ref &&
      !cfg.pulleys.some(p => p.name === m.ref) &&
      !cfg.anchors.some(a => a.name === m.ref),
  )
  const isAnchor = cfg.anchors.some(a => a.name === m.ref)

  return (
    <div className="space-y-2.5 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-mass-ref-${m.id}`}>Aufhängepunkt</label>
          <select
            id={`insp-mass-ref-${m.id}`}
            value={m.ref}
            onChange={e => onUpdate(m.id, { ref: e.target.value })}
            className={inputCls}
          >
            <option value="">-- wählen --</option>
            {isCustom && <option value={m.ref}>{m.ref} (benutzerdefiniert)</option>}
            {cfg.pulleys.length > 0 && (
              <optgroup label="Rollen">
                {cfg.pulleys.map(p => (
                  <option key={p.id} value={p.name}>
                    {p.name}{p.label ? ` (${p.label})` : ''}
                  </option>
                ))}
              </optgroup>
            )}
            {cfg.anchors.length > 0 && (
              <optgroup label="Anker / Fixpunkte">
                {cfg.anchors.map(a => (
                  <option key={a.id} value={a.name}>
                    {a.name}{a.label ? ` (${a.label})` : ''}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-mass-rel-${m.id}`}>Position</label>
          <select
            id={`insp-mass-rel-${m.id}`}
            value={isAnchor ? 'Mitte' : m.relation}
            disabled={isAnchor}
            onChange={e => onUpdate(m.id, { relation: e.target.value })}
            className={`${inputCls} disabled:opacity-50`}
          >
            <option value="Mitte">Mitte (Achse)</option>
            <option value="Links">Links (Außen)</option>
            <option value="Rechts">Rechts (Außen)</option>
          </select>
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label className={labelCls} htmlFor={`insp-mass-label-${m.id}`}>Label</label>
          <input
            id={`insp-mass-label-${m.id}`}
            type="text"
            value={m.label}
            onChange={e => onUpdate(m.id, { label: e.target.value })}
            placeholder="z. B. $m$"
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-mass-len-${m.id}`}>Länge</label>
          <input
            id={`insp-mass-len-${m.id}`}
            type="number"
            step="0.1"
            value={m.length}
            onChange={e => onUpdate(m.id, { length: parseFloat(e.target.value) || 0 })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-mass-w-${m.id}`}>Breite (cm)</label>
          <input
            id={`insp-mass-w-${m.id}`}
            type="number"
            step="0.1"
            min="0.1"
            value={m.width ?? 0.8}
            onChange={e => onUpdate(m.id, { width: parseFloat(e.target.value) || 0.8 })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor={`insp-mass-h-${m.id}`}>Höhe (cm)</label>
          <input
            id={`insp-mass-h-${m.id}`}
            type="number"
            step="0.1"
            min="0.1"
            value={m.height ?? 0.6}
            onChange={e => onUpdate(m.id, { height: parseFloat(e.target.value) || 0.6 })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <button
          type="button"
          onClick={() => onRemove(m.id)}
          className="flex h-8 items-center gap-1.5 rounded-md border border-error/30 px-2.5 text-xs font-semibold text-error hover:bg-error/10 transition-colors"
        >
          <Trash2 size={13} />
          <span>Löschen</span>
        </button>
      </div>
    </div>
  )
}
