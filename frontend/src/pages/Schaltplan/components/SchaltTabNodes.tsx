// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useState, useMemo } from 'react'
import { Plus, MapPin, Grid3X3, Trash2 } from 'lucide-react'
import { SecHead, Field, Input, NumberInput, Button, Accordion } from '../../../components/ui'
import type { SchaltplanConfig, CircuitNode } from '../typesSchalt'
import { getNextNodeName } from '../utilsSchaltCanvas'
import { removeNodeInConfig, renameNodeInConfig } from './canvas/utils/mutations'

interface SchaltTabNodesProps {
  config: SchaltplanConfig
  setConfig: React.Dispatch<React.SetStateAction<SchaltplanConfig>>
}

const NodeRow: React.FC<{
  node: CircuitNode
  config: SchaltplanConfig
  onRename: (oldName: string, newName: string) => { error?: string }
  onUpdateCoord: (id: string, axis: 'x' | 'y', value: number) => void
  onRemove: (id: string) => void
}> = ({ node, config, onRename, onUpdateCoord, onRemove }) => {
  const [nameDraft, setNameDraft] = useState(node.name)
  const [prevName, setPrevName] = useState(node.name)
  const [error, setError] = useState<string | null>(null)

  if (node.name !== prevName) {
    setPrevName(node.name)
    setNameDraft(node.name)
    setError(null)
  }

  const commit = () => {
    const check = renameNodeInConfig(config, node.name, nameDraft)
    if (check.error) {
      setError(check.error)
      return
    }
    setError(null)
    if (check.renamed) {
      onRename(node.name, nameDraft)
    }
  }

  return (
    <div className="space-y-1 p-2 bg-raised/50 border border-rim/50 rounded-lg">
      <div className="flex items-center gap-2">
        <input
          type="text"
          aria-label={`Name von Knoten ${node.name}`}
          value={nameDraft}
          onChange={e => {
            setNameDraft(e.target.value)
            if (error) setError(null)
          }}
          onBlur={commit}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            }
          }}
          className="w-16 rounded border border-line bg-panel px-2 py-1 font-display text-sm font-bold text-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <div className="flex items-center gap-1 flex-1">
          <span className="text-[11px] text-muted">X</span>
          <NumberInput
            aria-label={`X von Knoten ${node.name}`}
            value={node.x}
            onChange={e => onUpdateCoord(node.id, 'x', parseFloat(e.target.value))}
            step={0.5}
            className="h-7 w-16 px-1.5 text-xs"
          />
          <span className="text-[11px] text-muted ml-1">Y</span>
          <NumberInput
            aria-label={`Y von Knoten ${node.name}`}
            value={node.y}
            onChange={e => onUpdateCoord(node.id, 'y', parseFloat(e.target.value))}
            step={0.5}
            className="h-7 w-16 px-1.5 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => onRemove(node.id)}
          aria-label={`Knoten ${node.name} löschen`}
          className="p-1 text-ghost hover:text-red-400"
        >
          <Trash2 size={14} />
        </button>
      </div>
      {error && <p className="text-[11px] text-error px-1">{error}</p>}
    </div>
  )
}

export const SchaltTabNodes: React.FC<SchaltTabNodesProps> = ({ config, setConfig }) => {
  const [newNode, setNewNode] = useState({ name: '', x: 0, y: 0 })
  const [grid, setGrid] = useState({ cols: 3, rows: 2, spacing: 3 })
  const [confirmClearAll, setConfirmClearAll] = useState(false)

  const nextAutoName = useMemo(() => getNextNodeName(config.nodes), [config.nodes])

  const addNode = () => {
    const name = newNode.name.trim() || nextAutoName
    setConfig(prev => ({
      ...prev,
      nodes: [...prev.nodes, { ...newNode, name, id: crypto.randomUUID() }],
    }))
    setNewNode({ name: '', x: 0, y: 0 })
  }

  const createGrid = () => {
    const existing = new Set(config.nodes.map(n => n.name))
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    const newNodes: CircuitNode[] = []

    let charIdx = 0
    let suffixIdx = 0

    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        let name: string
        while (true) {
          const suffix = suffixIdx === 0 ? '' : (suffixIdx + 1).toString()
          name = alphabet[charIdx] + suffix
          charIdx++
          if (charIdx >= 26) {
            charIdx = 0
            suffixIdx++
          }
          if (!existing.has(name)) break
        }

        newNodes.push({
          id: crypto.randomUUID(),
          name,
          x: c * grid.spacing,
          y: -r * grid.spacing,
        })
        existing.add(name)
      }
    }

    setConfig(prev => ({ ...prev, nodes: [...prev.nodes, ...newNodes] }))
  }

  const handleRenameNode = (oldName: string, newName: string) => {
    const check = renameNodeInConfig(config, oldName, newName)
    if (check.error) return { error: check.error }
    if (check.renamed) {
      setConfig(prev => renameNodeInConfig(prev, oldName, newName).config)
    }
    return {}
  }

  const handleUpdateCoord = (id: string, axis: 'x' | 'y', value: number) => {
    if (Number.isNaN(value)) return
    setConfig(prev => ({
      ...prev,
      nodes: prev.nodes.map(n => (n.id === id ? { ...n, [axis]: value } : n)),
    }))
  }

  const removeNode = (id: string) => {
    const node = config.nodes.find(n => n.id === id)
    if (!node) return
    setConfig(prev => removeNodeInConfig(prev, node.name))
  }

  return (
    <div className="space-y-6">
      <div>
        <SecHead icon={<Plus size={14} />}>Knoten anlegen</SecHead>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <Field label="Name">
            <Input
              value={newNode.name || nextAutoName}
              onChange={e => setNewNode(prev => ({ ...prev, name: e.target.value }))}
              placeholder="z.B. A"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="X">
              <NumberInput
                value={newNode.x}
                onChange={e => setNewNode(prev => ({ ...prev, x: parseFloat(e.target.value) }))}
                step={0.5}
              />
            </Field>
            <Field label="Y">
              <NumberInput
                value={newNode.y}
                onChange={e => setNewNode(prev => ({ ...prev, y: parseFloat(e.target.value) }))}
                step={0.5}
              />
            </Field>
          </div>
        </div>
        <Button onClick={addNode} className="w-full flex items-center justify-center gap-2">
          <MapPin size={16} /> Knoten hinzufügen
        </Button>
      </div>

      <Accordion title="Schnell-Gitter" icon={<Grid3X3 size={16} />}>
        <div className="grid grid-cols-3 gap-3 mb-4">
          <Field label="Spalten">
            <NumberInput value={grid.cols} onChange={e => setGrid(p => ({ ...p, cols: parseInt(e.target.value) }))} min={1} />
          </Field>
          <Field label="Zeilen">
            <NumberInput value={grid.rows} onChange={e => setGrid(p => ({ ...p, rows: parseInt(e.target.value) }))} min={1} />
          </Field>
          <Field label="Abstand">
            <NumberInput value={grid.spacing} onChange={e => setGrid(p => ({ ...p, spacing: parseFloat(e.target.value) }))} step={0.5} />
          </Field>
        </div>
        <Button onClick={createGrid} className="w-full variant-outline">Gitter erzeugen</Button>
      </Accordion>

      <div>
        <div className="flex justify-between items-center mb-4">
          <SecHead>Liste der Knoten</SecHead>
          {config.nodes.length > 0 && (
            confirmClearAll ? (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setConfig(p => ({ ...p, nodes: [], components: [] }))
                    setConfirmClearAll(false)
                  }}
                  className="rounded border border-error/40 bg-error/15 px-2 py-0.5 font-semibold text-error hover:bg-error/25"
                >
                  Ja, löschen
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="text-muted hover:text-ink"
                >
                  Abbrechen
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="text-red-400 hover:text-red-300 text-caption"
              >
                Alle löschen
              </button>
            )
          )}
        </div>
        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
          {config.nodes.map(node => (
            <NodeRow
              key={node.id}
              node={node}
              config={config}
              onRename={handleRenameNode}
              onUpdateCoord={handleUpdateCoord}
              onRemove={removeNode}
            />
          ))}
          {config.nodes.length === 0 && (
            <div className="text-center py-4 text-ghost text-sm italic">Noch keine Knoten angelegt</div>
          )}
        </div>
      </div>
    </div>
  )
}
