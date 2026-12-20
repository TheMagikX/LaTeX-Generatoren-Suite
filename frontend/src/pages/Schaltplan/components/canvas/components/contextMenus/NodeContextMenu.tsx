// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import type { CircuitComponent, CircuitNode } from '../../../../typesSchalt'
import { getNodeConnectionCount } from '../../../../utilsSchaltCanvas'

interface NodeContextMenuProps {
  node: CircuitNode
  components: CircuitComponent[]
  onToggleDot: (nodeName: string, value: boolean | null) => void
}

export const NodeContextMenu: React.FC<NodeContextMenuProps> = ({
  node,
  components,
  onToggleDot,
}) => {
  const connCount = getNodeConnectionCount(node.name, components)
  const isAutoDot = node.show_dot === undefined || node.show_dot === null

  return (
    <div className="space-y-1 py-1 border-b border-line/60">
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1 flex justify-between">
        <span>Verbindungspunkt</span>
        <span className="font-mono text-ghost">({connCount} Anschl.)</span>
      </div>
      <div className="grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => onToggleDot(node.name, null)}
          className={`px-1 py-1 text-[11px] font-semibold rounded border transition-colors ${
            isAutoDot ? 'border-primary bg-primary/20 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
          }`}
          title="Automatisch bei >= 3 Anschlüssen"
        >
          Auto
        </button>
        <button
          type="button"
          onClick={() => onToggleDot(node.name, true)}
          className={`px-1 py-1 text-[11px] font-semibold rounded border transition-colors ${
            node.show_dot === true ? 'border-primary bg-primary/20 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
          }`}
          title="Manuell erzwingen (Dot an)"
        >
          An
        </button>
        <button
          type="button"
          onClick={() => onToggleDot(node.name, false)}
          className={`px-1 py-1 text-[11px] font-semibold rounded border transition-colors ${
            node.show_dot === false ? 'border-primary bg-primary/20 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
          }`}
          title="Manuell ausblenden (Dot aus)"
        >
          Aus
        </button>
      </div>
    </div>
  )
}
