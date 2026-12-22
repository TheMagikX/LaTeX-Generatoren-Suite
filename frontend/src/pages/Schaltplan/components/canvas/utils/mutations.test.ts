// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../../../constantsSchalt'
import type { CircuitComponent, CircuitNode, SchaltplanConfig } from '../../../typesSchalt'
import { removeNodeInConfig, renameNodeInConfig, reverseComponentInConfig } from './mutations'

const makeNode = (id: string, name: string, x = 0, y = 0): CircuitNode => ({ id, name, x, y })

const makeComp = (
  id: string,
  type_name: string,
  from_node: string,
  to_node: string,
  label = '',
  value = '',
): CircuitComponent => ({
  id,
  type_name,
  from_node,
  to_node,
  label,
  value,
  style: '',
})

const makeConfig = (nodes: CircuitNode[], components: CircuitComponent[]): SchaltplanConfig => ({
  ...DEFAULT_CONFIG,
  nodes,
  components,
})

describe('reverseComponentInConfig', () => {
  it('swaps from_node and to_node for two-pole components', () => {
    const cfg = makeConfig(
      [makeNode('n1', 'A', 0, 0), makeNode('n2', 'B', 3, 0)],
      [makeComp('c1', 'Widerstand (R)', 'A', 'B', 'R1', '100Ω')],
    )

    const next = reverseComponentInConfig(cfg, 'c1')
    expect(next.components[0]).toMatchObject({ from_node: 'B', to_node: 'A', label: 'R1', value: '100Ω' })
  })

  it('leaves Masse (Ground) unchanged', () => {
    const cfg = makeConfig(
      [makeNode('n1', 'A', 0, 0)],
      [makeComp('g1', 'Masse (Ground)', 'A', '')],
    )

    const next = reverseComponentInConfig(cfg, 'g1')
    expect(next).toBe(cfg)
    expect(next.components[0]).toMatchObject({ from_node: 'A', to_node: '' })
  })

  it('returns the same config if component id is not found', () => {
    const cfg = makeConfig([makeNode('n1', 'A')], [])
    expect(reverseComponentInConfig(cfg, 'missing')).toBe(cfg)
  })
})

describe('renameNodeInConfig', () => {
  it('renames a node and cascades to from_node and to_node of components', () => {
    const cfg = makeConfig(
      [makeNode('n1', 'A', 0, 0), makeNode('n2', 'B', 3, 0), makeNode('n3', 'C', 6, 0)],
      [
        makeComp('c1', 'Widerstand (R)', 'A', 'B', 'R1'),
        makeComp('c2', 'Draht (Verbindung)', 'B', 'C'),
        makeComp('c3', 'Masse (Ground)', 'B', ''),
      ],
    )

    const result = renameNodeInConfig(cfg, 'B', '  K1  ')
    expect(result.renamed).toBe(true)
    expect(result.newName).toBe('K1')
    expect(result.config.nodes.map(n => n.name)).toEqual(['A', 'K1', 'C'])
    expect(result.config.components[0]).toMatchObject({ from_node: 'A', to_node: 'K1' })
    expect(result.config.components[1]).toMatchObject({ from_node: 'K1', to_node: 'C' })
    expect(result.config.components[2]).toMatchObject({ from_node: 'K1', to_node: '' })
  })

  it('rejects empty names', () => {
    const cfg = makeConfig([makeNode('n1', 'A')], [])
    const result = renameNodeInConfig(cfg, 'A', '   ')
    expect(result.renamed).toBe(false)
    expect(result.error).toBeTruthy()
    expect(result.config).toBe(cfg)
  })

  it('rejects duplicate names', () => {
    const cfg = makeConfig([makeNode('n1', 'A'), makeNode('n2', 'B')], [])
    const result = renameNodeInConfig(cfg, 'A', 'B')
    expect(result.renamed).toBe(false)
    expect(result.error).toBeTruthy()
    expect(result.config).toBe(cfg)
  })

  it('is a no-op when trimmed name equals old name', () => {
    const cfg = makeConfig([makeNode('n1', 'A')], [])
    const result = renameNodeInConfig(cfg, 'A', ' A ')
    expect(result.renamed).toBe(false)
    expect(result.error).toBeUndefined()
    expect(result.config).toBe(cfg)
  })
})

describe('removeNodeInConfig', () => {
  it('removes the node and all attached components', () => {
    const cfg = makeConfig(
      [makeNode('n1', 'A'), makeNode('n2', 'B'), makeNode('n3', 'C')],
      [
        makeComp('c1', 'Widerstand (R)', 'A', 'B'),
        makeComp('c2', 'Lampe', 'B', 'C'),
        makeComp('c3', 'Draht (Verbindung)', 'A', 'C'),
      ],
    )

    const next = removeNodeInConfig(cfg, 'B')
    expect(next.nodes.map(n => n.name)).toEqual(['A', 'C'])
    expect(next.components.map(c => c.id)).toEqual(['c3'])
  })
})
