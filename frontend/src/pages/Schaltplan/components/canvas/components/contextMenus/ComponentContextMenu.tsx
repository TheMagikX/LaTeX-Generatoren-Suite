// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { COMP_TYPES } from '../../../../constantsSchalt'
import type { CircuitComponent } from '../../../../typesSchalt'

interface ComponentContextMenuProps {
  component: CircuitComponent
  onChangeType: (id: string, newType: string) => void
  onUpdateField: (id: string, field: 'label' | 'value', val: string) => void
}

export const ComponentContextMenu: React.FC<ComponentContextMenuProps> = ({
  component,
  onChangeType,
  onUpdateField,
}) => (
  <div className="space-y-2">
    <div className="space-y-1">
      <label className="text-[10px] font-bold uppercase tracking-wider text-muted">Typ tauschen</label>
      <select
        value={component.type_name}
        onChange={e => onChangeType(component.id, e.target.value)}
        className="w-full bg-raised border border-line rounded-md px-2 py-1 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
      >
        {COMP_TYPES.map(t => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>
    </div>

    <div className="grid grid-cols-2 gap-1.5">
      <div className="space-y-1">
        <label className="text-[10px] font-bold uppercase tracking-wider text-muted" title="TikZ-Option: l=">Bezeichnung</label>
        <input
          type="text"
          value={component.label || ''}
          onChange={e => onUpdateField(component.id, 'label', e.target.value)}
          placeholder="R1"
          title="TikZ-Option: l="
          className="w-full bg-raised border border-line rounded-md px-2 py-1 text-xs text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>
      <div className="space-y-1">
        <label className="text-[10px] font-bold uppercase tracking-wider text-muted" title="TikZ-Option: a=">Wert</label>
        <input
          type="text"
          value={component.value || ''}
          onChange={e => onUpdateField(component.id, 'value', e.target.value)}
          placeholder="100Ω"
          title="TikZ-Option: a="
          className="w-full bg-raised border border-line rounded-md px-2 py-1 text-xs text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>
    </div>
  </div>
)
