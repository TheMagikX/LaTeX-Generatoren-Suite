// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Trash2 } from 'lucide-react'
import type { CircuitComponent, CircuitNode } from '../../../typesSchalt'
import type { ContextMenuState } from '../types'
import { ComponentContextMenu } from './contextMenus/ComponentContextMenu'
import { NodeContextMenu } from './contextMenus/NodeContextMenu'

interface SchaltCanvasContextMenuProps {
  state: ContextMenuState
  nodes: CircuitNode[]
  components: CircuitComponent[]
  onToggleNodeDot: (nodeName: string, value: boolean | null) => void
  onChangeComponentType: (id: string, newType: string) => void
  onUpdateComponentField: (id: string, field: 'label' | 'value', val: string) => void
  onReverseComponent?: (id: string) => void
  onRemoveNode: (nodeName: string) => void
  onRemoveComponent: (componentId: string) => void
}

export const SchaltCanvasContextMenu: React.FC<SchaltCanvasContextMenuProps> = ({
  state,
  nodes,
  components,
  onToggleNodeDot,
  onChangeComponentType,
  onUpdateComponentField,
  onReverseComponent,
  onRemoveNode,
  onRemoveComponent,
}) => {
  const targetNode = state.type === 'node' ? nodes.find(n => n.name === state.targetId) : undefined
  const targetComponent = state.type === 'component' ? components.find(c => c.id === state.targetId) : undefined

  return (
    <div
      className="absolute z-20 w-52 rounded-xl border border-line bg-panel p-2 shadow-2xl space-y-2 animate-in fade-in zoom-in-95 duration-100"
      style={{ left: state.x, top: state.y }}
      onPointerDown={e => e.stopPropagation()}
    >
      <div className="px-1 py-0.5 text-[11px] font-bold text-muted border-b border-line/60 pb-1.5 truncate">
        {state.title}
      </div>

      {targetNode && (
        <NodeContextMenu
          node={targetNode}
          components={components}
          onToggleDot={onToggleNodeDot}
        />
      )}

      {targetComponent && (
        <ComponentContextMenu
          component={targetComponent}
          onChangeType={onChangeComponentType}
          onUpdateField={onUpdateComponentField}
          onReverseComponent={onReverseComponent}
        />
      )}

      <div className="pt-1 border-t border-line/60">
        <button
          type="button"
          onClick={() => {
            if (state.type === 'node') {
              onRemoveNode(state.targetId)
            } else {
              onRemoveComponent(state.targetId)
            }
          }}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-semibold text-error hover:bg-error/10 transition-colors"
        >
          <Trash2 size={13} />
          <span>{state.type === 'node' ? 'Knoten löschen' : 'Bauteil löschen'}</span>
        </button>
      </div>
    </div>
  )
}
