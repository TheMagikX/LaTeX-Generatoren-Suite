// SPDX-License-Identifier: AGPL-3.0-or-later

import type { SchaltplanConfig } from '../../../typesSchalt'

export const GROUND_TYPE = 'Masse (Ground)'

export interface RenameNodeResult {
  config: SchaltplanConfig
  renamed: boolean
  newName?: string
  error?: string
}

export function reverseComponentInConfig(prev: SchaltplanConfig, componentId: string): SchaltplanConfig {
  const target = prev.components.find(comp => comp.id === componentId)
  if (!target || target.type_name === GROUND_TYPE) return prev

  return {
    ...prev,
    components: prev.components.map(comp =>
      comp.id === componentId
        ? {
            ...comp,
            from_node: comp.to_node,
            to_node: comp.from_node,
          }
        : comp,
    ),
  }
}

export function renameNodeInConfig(
  prev: SchaltplanConfig,
  oldName: string,
  rawNewName: string,
): RenameNodeResult {
  const newName = rawNewName.trim()
  if (!newName) {
    return { config: prev, renamed: false, error: 'Name darf nicht leer sein.' }
  }

  if (newName === oldName) {
    return { config: prev, renamed: false, newName }
  }

  if (!prev.nodes.some(node => node.name === oldName)) {
    return { config: prev, renamed: false }
  }

  if (prev.nodes.some(node => node.name === newName)) {
    return { config: prev, renamed: false, error: `Knoten „${newName}“ existiert bereits.` }
  }

  return {
    renamed: true,
    newName,
    config: {
      ...prev,
      nodes: prev.nodes.map(node => (node.name === oldName ? { ...node, name: newName } : node)),
      components: prev.components.map(comp => {
        const nextFrom = comp.from_node === oldName ? newName : comp.from_node
        const nextTo = comp.to_node === oldName ? newName : comp.to_node
        if (nextFrom === comp.from_node && nextTo === comp.to_node) return comp
        return { ...comp, from_node: nextFrom, to_node: nextTo }
      }),
    },
  }
}

export function removeNodeInConfig(prev: SchaltplanConfig, nodeName: string): SchaltplanConfig {
  return {
    ...prev,
    nodes: prev.nodes.filter(node => node.name !== nodeName),
    components: prev.components.filter(comp => comp.from_node !== nodeName && comp.to_node !== nodeName),
  }
}
