// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Trash2 } from 'lucide-react'
import type { ManualMountConfig } from '../../../../typesFlasche'

interface ManualMountInspectorProps {
  mount: ManualMountConfig
  onUpdate: (id: string, updates: Partial<ManualMountConfig>) => void
  onRemove: (id: string) => void
}

const inputCls =
  'h-8 w-full rounded-md border border-line bg-raised px-2 text-xs text-ink font-mono focus:outline-none focus:ring-1 focus:ring-primary'
const labelCls = 'text-[10px] font-bold uppercase tracking-wider text-muted'

export const ManualMountInspector: React.FC<ManualMountInspectorProps> = ({
  mount: hm,
  onUpdate,
  onRemove,
}) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-[1.2fr_1fr_1fr_1fr_1fr_auto] items-end gap-2 text-xs">
      <div className="space-y-1">
        <label className={labelCls} htmlFor={`insp-hm-type-${hm.id}`}>Typ</label>
        <select
          id={`insp-hm-type-${hm.id}`}
          value={hm.type}
          onChange={e => onUpdate(hm.id, { type: e.target.value })}
          className="h-8 w-full rounded-md border border-line bg-raised px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="Einseitig">Einseitig</option>
          <option value="Zweiseitig">Zweiseitig</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className={labelCls} htmlFor={`insp-hm-x1-${hm.id}`}>X1</label>
        <input
          id={`insp-hm-x1-${hm.id}`}
          type="number"
          step="0.25"
          value={hm.x1}
          onChange={e => onUpdate(hm.id, { x1: parseFloat(e.target.value) || 0 })}
          className={inputCls}
        />
      </div>
      <div className="space-y-1">
        <label className={labelCls} htmlFor={`insp-hm-y1-${hm.id}`}>Y1</label>
        <input
          id={`insp-hm-y1-${hm.id}`}
          type="number"
          step="0.25"
          value={hm.y1}
          onChange={e => onUpdate(hm.id, { y1: parseFloat(e.target.value) || 0 })}
          className={inputCls}
        />
      </div>
      <div className="space-y-1">
        <label className={labelCls} htmlFor={`insp-hm-x2-${hm.id}`}>X2</label>
        <input
          id={`insp-hm-x2-${hm.id}`}
          type="number"
          step="0.25"
          value={hm.x2}
          onChange={e => onUpdate(hm.id, { x2: parseFloat(e.target.value) || 0 })}
          className={inputCls}
        />
      </div>
      <div className="space-y-1">
        <label className={labelCls} htmlFor={`insp-hm-y2-${hm.id}`}>Y2</label>
        <input
          id={`insp-hm-y2-${hm.id}`}
          type="number"
          step="0.25"
          value={hm.y2}
          onChange={e => onUpdate(hm.id, { y2: parseFloat(e.target.value) || 0 })}
          className={inputCls}
        />
      </div>
      <button
        type="button"
        onClick={() => onRemove(hm.id)}
        className="flex h-8 items-center gap-1.5 rounded-md border border-error/30 px-2.5 text-xs font-semibold text-error hover:bg-error/10 transition-colors"
      >
        <Trash2 size={13} />
        <span>Löschen</span>
      </button>
    </div>
  )
}
