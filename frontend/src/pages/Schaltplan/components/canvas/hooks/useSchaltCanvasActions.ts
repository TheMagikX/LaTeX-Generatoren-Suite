// SPDX-License-Identifier: AGPL-3.0-or-later

import type React from 'react'
import type { SchaltplanConfig } from '../../../typesSchalt'
import type { ComponentDraft } from '../types'

interface UseSchaltCanvasActionsOptions {
  setConfig: React.Dispatch<React.SetStateAction<SchaltplanConfig>>
  onNodeRemoved?: (nodeName: string) => void
  onComponentRemoved?: (componentId: string) => void
}

export function useSchaltCanvasActions({
  setConfig,
  onNodeRemoved,
  onComponentRemoved,
}: UseSchaltCanvasActionsOptions) {
  const createComponent = (fromNode: string, toNode: string, draft: ComponentDraft) => {
    if (draft.type !== 'Masse (Ground)' && fromNode === toNode) return

    setConfig(prev => ({
      ...prev,
      components: [
        ...prev.components,
        {
          id: crypto.randomUUID(),
          type_name: draft.type,
          from_node: fromNode,
          to_node: draft.type === 'Masse (Ground)' ? '' : toNode,
          label: draft.label,
          value: draft.value,
          style: '',
        },
      ],
    }))
  }

  const removeNode = (nodeName: string) => {
    setConfig(prev => ({
      ...prev,
      nodes: prev.nodes.filter(node => node.name !== nodeName),
      components: prev.components.filter(component => component.from_node !== nodeName && component.to_node !== nodeName),
    }))
    onNodeRemoved?.(nodeName)
  }

  const toggleNodeDot = (nodeName: string, value: boolean | null) => {
    setConfig(prev => ({
      ...prev,
      nodes: prev.nodes.map(n => (n.name === nodeName ? { ...n, show_dot: value } : n)),
    }))
  }

  const removeComponent = (componentId: string) => {
    setConfig(prev => ({
      ...prev,
      components: prev.components.filter(component => component.id !== componentId),
    }))
    onComponentRemoved?.(componentId)
  }

  const changeComponentType = (id: string, newType: string) => {
    setConfig(prev => ({
      ...prev,
      components: prev.components.map(comp =>
        comp.id === id
          ? {
              ...comp,
              type_name: newType,
              to_node: newType === 'Masse (Ground)' ? '' : comp.to_node,
            }
          : comp,
      ),
    }))
  }

  const updateComponentField = (id: string, field: 'label' | 'value', val: string) => {
    setConfig(prev => ({
      ...prev,
      components: prev.components.map(comp => (comp.id === id ? { ...comp, [field]: val } : comp)),
    }))
  }

  return {
    createComponent,
    removeNode,
    toggleNodeDot,
    removeComponent,
    changeComponentType,
    updateComponentField,
  }
}
