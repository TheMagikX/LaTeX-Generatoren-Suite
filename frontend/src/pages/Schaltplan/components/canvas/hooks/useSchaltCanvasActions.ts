// SPDX-License-Identifier: AGPL-3.0-or-later

import type React from 'react'
import { EXAMPLE_CIRCUITS } from '../../../constantsSchalt'
import type { SchaltplanConfig } from '../../../typesSchalt'
import type { ComponentDraft } from '../types'
import { removeNodeInConfig, renameNodeInConfig, reverseComponentInConfig } from '../utils/mutations'

interface UseSchaltCanvasActionsOptions {
  setConfig: React.Dispatch<React.SetStateAction<SchaltplanConfig>>
  onNodeRemoved?: (nodeName: string) => void
  onNodeRenamed?: (oldName: string, newName: string) => void
  onComponentRemoved?: (componentId: string) => void
}

export function useSchaltCanvasActions({
  setConfig,
  onNodeRemoved,
  onNodeRenamed,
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
    setConfig(prev => removeNodeInConfig(prev, nodeName))
    onNodeRemoved?.(nodeName)
  }

  const renameNode = (oldName: string, newName: string) => {
    const trimmed = newName.trim()
    setConfig(prev => renameNodeInConfig(prev, oldName, trimmed).config)
    if (trimmed && trimmed !== oldName) {
      onNodeRenamed?.(oldName, trimmed)
    }
  }

  const toggleNodeDot = (nodeName: string, value: boolean | null) => {
    setConfig(prev => ({
      ...prev,
      nodes: prev.nodes.map(n => (n.name === nodeName ? { ...n, show_dot: value } : n)),
    }))
  }

  const updateNodePosition = (nodeId: string, axis: 'x' | 'y', value: number) => {
    if (Number.isNaN(value)) return
    setConfig(prev => ({
      ...prev,
      nodes: prev.nodes.map(n => (n.id === nodeId ? { ...n, [axis]: value } : n)),
    }))
  }

  const loadExampleCircuit = (exampleName: string) => {
    const template = EXAMPLE_CIRCUITS[exampleName]
    if (!template) return
    setConfig(prev => ({
      ...prev,
      nodes: template.nodes.map(node => ({ ...node, id: crypto.randomUUID() })),
      components: template.components.map(comp => ({ ...comp, id: crypto.randomUUID() })),
    }))
  }

  const removeComponent = (componentId: string) => {
    setConfig(prev => ({
      ...prev,
      components: prev.components.filter(component => component.id !== componentId),
    }))
    onComponentRemoved?.(componentId)
  }

  const reverseComponent = (componentId: string) => {
    setConfig(prev => reverseComponentInConfig(prev, componentId))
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
    renameNode,
    updateNodePosition,
    loadExampleCircuit,
    toggleNodeDot,
    removeComponent,
    reverseComponent,
    changeComponentType,
    updateComponentField,
  }
}
