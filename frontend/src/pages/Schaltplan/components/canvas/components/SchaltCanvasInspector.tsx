// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useState } from 'react'
import { ArrowLeftRight, Check, Trash2 } from 'lucide-react'
import { COMP_TYPES } from '../../../constantsSchalt'
import type { CircuitComponent, CircuitNode, SchaltplanConfig } from '../../../typesSchalt'
import type { SelectedElement } from '../types'
import { renameNodeInConfig } from '../utils/mutations'

interface SchaltCanvasInspectorProps {
  selected: SelectedElement | null
  config: SchaltplanConfig
  onRenameNode: (oldName: string, newName: string) => void
  onUpdateNodePosition: (nodeId: string, axis: 'x' | 'y', value: number) => void
  onToggleNodeDot: (nodeName: string, value: boolean | null) => void
  onRemoveNode: (nodeName: string) => void
  onChangeComponentType: (id: string, newType: string) => void
  onUpdateComponentField: (id: string, field: 'label' | 'value', val: string) => void
  onReverseComponent: (id: string) => void
  onRemoveComponent: (id: string) => void
}

const NodeInspector: React.FC<{
  node: CircuitNode
  config: SchaltplanConfig
  onRenameNode: (oldName: string, newName: string) => void
  onUpdateNodePosition: (nodeId: string, axis: 'x' | 'y', value: number) => void
  onToggleNodeDot: (nodeName: string, value: boolean | null) => void
  onRemoveNode: (nodeName: string) => void
}> = ({ node, config, onRenameNode, onUpdateNodePosition, onToggleNodeDot, onRemoveNode }) => {
  const [nameDraft, setNameDraft] = useState(node.name)
  const [prevNodeKey, setPrevNodeKey] = useState(`${node.id}:${node.name}`)
  const [error, setError] = useState<string | null>(null)

  const currentKey = `${node.id}:${node.name}`
  if (currentKey !== prevNodeKey) {
    setPrevNodeKey(currentKey)
    setNameDraft(node.name)
    setError(null)
  }

  const commitRename = () => {
    const res = renameNodeInConfig(config, node.name, nameDraft)
    if (res.error) {
      setError(res.error)
      return
    }
    setError(null)
    if (res.renamed && res.newName) {
      onRenameNode(node.name, res.newName)
    }
  }

  const isAutoDot = node.show_dot === undefined || node.show_dot === null

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
          Knoten
        </span>

        <div className="flex items-center gap-1">
          <label className="text-[11px] font-medium text-muted" htmlFor="inspector-node-name">
            Name
          </label>
          <input
            id="inspector-node-name"
            type="text"
            value={nameDraft}
            onChange={e => {
              setNameDraft(e.target.value)
              if (error) setError(null)
            }}
            onBlur={commitRename}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commitRename()
              }
            }}
            className="h-7 w-20 rounded-md border border-line bg-raised px-2 text-xs font-semibold text-ink focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            type="button"
            onClick={commitRename}
            title="Namen übernehmen"
            aria-label="Namen übernehmen"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-raised text-muted hover:bg-overlay hover:text-ink"
          >
            <Check size={12} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <label className="text-[11px] font-medium text-muted" htmlFor="inspector-node-x">X</label>
          <input
            id="inspector-node-x"
            type="number"
            step={0.5}
            value={node.x}
            onChange={e => onUpdateNodePosition(node.id, 'x', parseFloat(e.target.value))}
            className="h-7 w-16 rounded-md border border-line bg-raised px-1.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <label className="text-[11px] font-medium text-muted" htmlFor="inspector-node-y">Y</label>
          <input
            id="inspector-node-y"
            type="number"
            step={0.5}
            value={node.y}
            onChange={e => onUpdateNodePosition(node.id, 'y', parseFloat(e.target.value))}
            className="h-7 w-16 rounded-md border border-line bg-raised px-1.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Verbindungspunkt">
          <span className="text-[11px] font-medium text-muted">Punkt</span>
          <button
            type="button"
            onClick={() => onToggleNodeDot(node.name, null)}
            className={`h-7 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
              isAutoDot ? 'border-primary bg-primary/15 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
            }`}
          >
            Auto
          </button>
          <button
            type="button"
            onClick={() => onToggleNodeDot(node.name, true)}
            className={`h-7 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
              node.show_dot === true ? 'border-primary bg-primary/15 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
            }`}
          >
            An
          </button>
          <button
            type="button"
            onClick={() => onToggleNodeDot(node.name, false)}
            className={`h-7 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
              node.show_dot === false ? 'border-primary bg-primary/15 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
            }`}
          >
            Aus
          </button>
        </div>

        <button
          type="button"
          onClick={() => onRemoveNode(node.name)}
          title="Knoten löschen (Entf)"
          aria-label="Knoten löschen"
          className="ml-auto flex h-7 items-center gap-1 rounded-md border border-error/30 bg-error/10 px-2 text-xs font-semibold text-error hover:bg-error/20"
        >
          <Trash2 size={12} />
          <span>Löschen</span>
        </button>
      </div>
      {error && <p className="text-[11px] text-error">{error}</p>}
    </div>
  )
}

const ComponentInspector: React.FC<{
  component: CircuitComponent
  onChangeComponentType: (id: string, newType: string) => void
  onUpdateComponentField: (id: string, field: 'label' | 'value', val: string) => void
  onReverseComponent: (id: string) => void
  onRemoveComponent: (id: string) => void
}> = ({ component, onChangeComponentType, onUpdateComponentField, onReverseComponent, onRemoveComponent }) => {
  const isGround = component.type_name === 'Masse (Ground)'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
        Bauteil
      </span>

      <select
        aria-label="Bauteil-Typ"
        value={component.type_name}
        onChange={e => onChangeComponentType(component.id, e.target.value)}
        className="h-7 rounded-md border border-line bg-raised px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
      >
        {COMP_TYPES.map(t => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>

      <div className="flex items-center gap-1">
        <label className="text-[11px] font-medium text-muted" htmlFor="inspector-comp-label" title="TikZ-Option: l=">
          Bezeichnung
        </label>
        <input
          id="inspector-comp-label"
          type="text"
          value={component.label || ''}
          onChange={e => onUpdateComponentField(component.id, 'label', e.target.value)}
          placeholder="R1"
          title="TikZ-Option: l="
          className="h-7 w-20 rounded-md border border-line bg-raised px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      <div className="flex items-center gap-1">
        <label className="text-[11px] font-medium text-muted" htmlFor="inspector-comp-value" title="TikZ-Option: a=">
          Wert
        </label>
        <input
          id="inspector-comp-value"
          type="text"
          value={component.value || ''}
          onChange={e => onUpdateComponentField(component.id, 'value', e.target.value)}
          placeholder="100Ω"
          title="TikZ-Option: a="
          className="h-7 w-20 rounded-md border border-line bg-raised px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      <button
        type="button"
        onClick={() => onReverseComponent(component.id)}
        disabled={isGround}
        title={isGround ? 'Für Masse nicht verfügbar' : 'Richtung umkehren (R)'}
        aria-label="Richtung umkehren"
        className="flex h-7 items-center gap-1 rounded-md border border-line bg-raised px-2 text-xs font-semibold text-ink hover:bg-overlay disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ArrowLeftRight size={12} />
        <span>Umkehren</span>
      </button>

      <button
        type="button"
        onClick={() => onRemoveComponent(component.id)}
        title="Bauteil löschen (Entf)"
        aria-label="Bauteil löschen"
        className="ml-auto flex h-7 items-center gap-1 rounded-md border border-error/30 bg-error/10 px-2 text-xs font-semibold text-error hover:bg-error/20"
      >
        <Trash2 size={12} />
        <span>Löschen</span>
      </button>
    </div>
  )
}

export const SchaltCanvasInspector: React.FC<SchaltCanvasInspectorProps> = ({
  selected,
  config,
  onRenameNode,
  onUpdateNodePosition,
  onToggleNodeDot,
  onRemoveNode,
  onChangeComponentType,
  onUpdateComponentField,
  onReverseComponent,
  onRemoveComponent,
}) => {
  const selectedNode = selected?.type === 'node' ? config.nodes.find(n => n.id === selected.id) : undefined
  const selectedComponent = selected?.type === 'component' ? config.components.find(c => c.id === selected.id) : undefined

  return (
    <div
      className="min-h-[44px] rounded-lg border border-line bg-raised/60 px-3 py-2 flex items-center"
      onPointerDown={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
      data-testid="schalt-canvas-inspector"
    >
      {selectedNode ? (
        <div className="w-full">
          <NodeInspector
            node={selectedNode}
            config={config}
            onRenameNode={onRenameNode}
            onUpdateNodePosition={onUpdateNodePosition}
            onToggleNodeDot={onToggleNodeDot}
            onRemoveNode={onRemoveNode}
          />
        </div>
      ) : selectedComponent ? (
        <div className="w-full">
          <ComponentInspector
            component={selectedComponent}
            onChangeComponentType={onChangeComponentType}
            onUpdateComponentField={onUpdateComponentField}
            onReverseComponent={onReverseComponent}
            onRemoveComponent={onRemoveComponent}
          />
        </div>
      ) : (
        <p className="text-xs text-muted">
          Element im <strong className="font-semibold text-ink/80">Bewegen</strong>-Modus anklicken zum Bearbeiten
          <span className="ml-2 text-ghost">· 1/2/3 Modus · Leertaste+Ziehen · R Richtung · Entf Löschen</span>
        </p>
      )}
    </div>
  )
}
