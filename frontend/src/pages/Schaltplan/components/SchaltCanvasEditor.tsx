// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Cpu, MapPin, MousePointer2, RotateCcw, Settings, Trash2 } from 'lucide-react'
import { Accordion, Field, Input } from '../../../components/ui'
import { COMP_TYPES } from '../constantsSchalt'
import type { SchaltplanConfig } from '../typesSchalt'
import {
  type SchaltCanvasMode,
  getNodeConnectionCount,
} from '../utilsSchaltCanvas'
import { SchaltCanvasSvgViewport } from './canvas/components/SchaltCanvasSvgViewport'
import { useSchaltCanvasInteraction } from './canvas/hooks/useSchaltCanvasInteraction'

interface Props {
  config: SchaltplanConfig
  setConfig: React.Dispatch<React.SetStateAction<SchaltplanConfig>>
}

const MODE_OPTIONS: { value: SchaltCanvasMode; label: string; icon: React.ReactNode; title: string }[] = [
  { value: 'move', label: 'Bewegen', icon: <MousePointer2 size={14} />, title: 'Knoten verschieben' },
  { value: 'node', label: 'Knoten', icon: <MapPin size={14} />, title: 'Knoten auf dem Raster platzieren' },
  { value: 'component', label: 'Bauteil', icon: <Cpu size={14} />, title: 'Bauteil zwischen zwei Knoten setzen' },
]

export const SchaltCanvasEditor: React.FC<Props> = ({ config, setConfig }) => {
  const {
    mode,
    componentType,
    componentLabel,
    componentValue,
    pendingNode,
    dragging,
    contextMenu,
    isPanning,
    hasPanOffset,
    resetPan,
    bounds,
    grid,
    nodeMap,
    pendingLabel,
    handleModeChange,
    handleComponentTypeChange,
    setComponentLabel,
    setComponentValue,
    clearPendingNode,
    handleNodePointerDown,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleComponentContextMenu,
    handleNodeContextMenu,
    handleCanvasContextMenu,
    removeNode,
    toggleNodeDot,
    removeComponent,
    changeComponentType,
    updateComponentField,
  } = useSchaltCanvasInteraction({ config, setConfig })

  return (
    <Accordion title="Visueller Editor" icon={<Settings size={18} />} defaultOpen>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {MODE_OPTIONS.map(option => (
            <button
              key={option.value}
              type="button"
              title={option.title}
              onClick={() => handleModeChange(option.value)}
              className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${mode === option.value
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-line bg-raised text-muted hover:bg-overlay hover:text-ink'
                }`}
            >
              {option.icon}
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[1fr_0.75fr_0.75fr_auto] items-end gap-2">
          <Field label="Bauteil-Typ">
            <select
              value={componentType}
              onChange={event => handleComponentTypeChange(event.target.value)}
              disabled={mode !== 'component'}
              className="h-10 w-full rounded-lg border border-line bg-raised px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
            >
              {COMP_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </Field>
          <Field label="Label">
            <Input
              value={componentLabel}
              onChange={event => setComponentLabel(event.target.value)}
              disabled={mode !== 'component'}
              className="h-10 text-xs"
              placeholder="R1"
            />
          </Field>
          <Field label="Wert">
            <Input
              value={componentValue}
              onChange={event => setComponentValue(event.target.value)}
              disabled={mode !== 'component'}
              className="h-10 text-xs"
              placeholder="100Ω"
            />
          </Field>
          <button
            type="button"
            onClick={clearPendingNode}
            disabled={!pendingNode}
            title="Bauteil-Auswahl zurücksetzen"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-raised text-muted hover:bg-overlay hover:text-ink disabled:opacity-40"
          >
            <RotateCcw size={15} />
          </button>
        </div>

        <div className="flex h-9 items-center justify-between gap-3 rounded-lg border border-line bg-raised/50 px-3 text-xs text-muted">
          <span>
            {mode === 'component'
              ? `${pendingLabel}; nur vorhandene Knoten werden verbunden.`
              : mode === 'node'
                ? 'Freie Rasterpunkte erzeugen Knoten.'
                : 'Knoten ziehen, Hintergrund ziehen verschiebt Ansicht.'}
          </span>
          <div className="flex items-center gap-3">
            {hasPanOffset && (
              <button
                type="button"
                onClick={resetPan}
                title="Ansicht auf (0,0) zurücksetzen"
                className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <RotateCcw size={12} />
                <span>(0,0) zentrieren</span>
              </button>
            )}
            <span>{config.nodes.length} Knoten · {config.components.length} Bauteile</span>
          </div>
        </div>

        <div className="relative">
          <SchaltCanvasSvgViewport
            mode={mode}
            isPanning={isPanning}
            isDragging={Boolean(dragging)}
            bounds={bounds}
            grid={grid}
            nodes={config.nodes}
            components={config.components}
            nodeMap={nodeMap}
            pendingNode={pendingNode}
            onCanvasPointerDown={handleCanvasPointerDown}
            onCanvasPointerMove={handleCanvasPointerMove}
            onCanvasPointerUp={handleCanvasPointerUp}
            onCanvasContextMenu={handleCanvasContextMenu}
            onNodePointerDown={handleNodePointerDown}
            onNodeContextMenu={handleNodeContextMenu}
            onComponentContextMenu={handleComponentContextMenu}
          />

          {contextMenu && (
            <div
              className="absolute z-20 w-52 rounded-xl border border-line bg-panel p-2 shadow-2xl space-y-2 animate-in fade-in zoom-in-95 duration-100"
              style={{ left: contextMenu.x, top: contextMenu.y }}
              onPointerDown={e => e.stopPropagation()}
            >
              <div className="px-1 py-0.5 text-[11px] font-bold text-muted border-b border-line/60 pb-1.5 truncate">
                {contextMenu.title}
              </div>

              {contextMenu.type === 'node' && (() => {
                const node = config.nodes.find(n => n.name === contextMenu.targetId)
                if (!node) return null
                const connCount = getNodeConnectionCount(node.name, config.components)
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
                        onClick={() => toggleNodeDot(node.name, null)}
                        className={`px-1 py-1 text-[11px] font-semibold rounded border transition-colors ${
                          isAutoDot ? 'border-primary bg-primary/20 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
                        }`}
                        title="Automatisch bei >= 3 Anschlüssen"
                      >
                        Auto
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleNodeDot(node.name, true)}
                        className={`px-1 py-1 text-[11px] font-semibold rounded border transition-colors ${
                          node.show_dot === true ? 'border-primary bg-primary/20 text-primary' : 'border-line bg-raised text-muted hover:bg-overlay'
                        }`}
                        title="Manuell erzwingen (Dot an)"
                      >
                        An
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleNodeDot(node.name, false)}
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
              })()}

              {contextMenu.type === 'component' && (() => {
                const comp = config.components.find(c => c.id === contextMenu.targetId)
                if (!comp) return null
                return (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted">Typ tauschen</label>
                      <select
                        value={comp.type_name}
                        onChange={e => changeComponentType(comp.id, e.target.value)}
                        className="w-full bg-raised border border-line rounded-md px-2 py-1 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        {COMP_TYPES.map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted">Label (l=)</label>
                        <input
                          type="text"
                          value={comp.label || ''}
                          onChange={e => updateComponentField(comp.id, 'label', e.target.value)}
                          placeholder="R1"
                          className="w-full bg-raised border border-line rounded-md px-2 py-1 text-xs text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted">Wert (a=)</label>
                        <input
                          type="text"
                          value={comp.value || ''}
                          onChange={e => updateComponentField(comp.id, 'value', e.target.value)}
                          placeholder="100Ω"
                          className="w-full bg-raised border border-line rounded-md px-2 py-1 text-xs text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                    </div>
                  </div>
                )
              })()}

              <div className="pt-1 border-t border-line/60">
                <button
                  type="button"
                  onClick={() => {
                    if (contextMenu.type === 'node') {
                      removeNode(contextMenu.targetId)
                    } else {
                      removeComponent(contextMenu.targetId)
                    }
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-semibold text-error hover:bg-error/10 transition-colors"
                >
                  <Trash2 size={13} />
                  <span>{contextMenu.type === 'node' ? 'Knoten löschen' : 'Bauteil löschen'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Accordion>
  )
}
