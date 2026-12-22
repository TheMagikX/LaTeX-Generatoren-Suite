// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import type { SchaltplanConfig } from '../typesSchalt'
import { SchaltCanvasContextMenu } from './canvas/components/SchaltCanvasContextMenu'
import { SchaltCanvasEmptyState } from './canvas/components/SchaltCanvasEmptyState'
import { SchaltCanvasInspector } from './canvas/components/SchaltCanvasInspector'
import { SchaltCanvasSvgViewport } from './canvas/components/SchaltCanvasSvgViewport'
import { SchaltCanvasToolbar } from './canvas/components/SchaltCanvasToolbar'
import { useSchaltCanvasInteraction } from './canvas/hooks/useSchaltCanvasInteraction'

interface Props {
  config: SchaltplanConfig
  setConfig: React.Dispatch<React.SetStateAction<SchaltplanConfig>>
}

export const SchaltCanvasEditor: React.FC<Props> = ({ config, setConfig }) => {
  const {
    mode,
    componentType,
    componentLabel,
    componentValue,
    pendingNode,
    dragging,
    hoverWorldPoint,
    chainMode,
    selected,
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
    toggleChainMode,
    setComponentLabel,
    setComponentValue,
    clearPendingNode,
    handleNodePointerDown,
    handleComponentPointerDown,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasPointerLeave,
    handleComponentContextMenu,
    handleNodeContextMenu,
    handleCanvasContextMenu,
    removeNode,
    renameNode,
    updateNodePosition,
    loadExampleCircuit,
    toggleNodeDot,
    removeComponent,
    reverseComponent,
    changeComponentType,
    updateComponentField,
  } = useSchaltCanvasInteraction({ config, setConfig })

  const isEmpty = config.nodes.length === 0 && config.components.length === 0

  return (
    <div className="rounded-xl border border-line bg-panel p-4 space-y-4">
      <SchaltCanvasToolbar
          mode={mode}
          onModeChange={handleModeChange}
          componentType={componentType}
          onComponentTypeChange={handleComponentTypeChange}
          componentLabel={componentLabel}
          onComponentLabelChange={setComponentLabel}
          componentValue={componentValue}
          onComponentValueChange={setComponentValue}
          hasPendingNode={Boolean(pendingNode)}
          onClearPendingNode={clearPendingNode}
          chainMode={chainMode}
          onToggleChainMode={toggleChainMode}
          pendingLabel={pendingLabel}
          hasPanOffset={hasPanOffset}
          onResetPan={resetPan}
          nodeCount={config.nodes.length}
          componentCount={config.components.length}
        />

        <div className="relative">
          <SchaltCanvasSvgViewport
            mode={mode}
            componentType={componentType}
            isPanning={isPanning}
            isDragging={Boolean(dragging)}
            draggingNodeId={dragging?.id ?? null}
            bounds={bounds}
            grid={grid}
            nodes={config.nodes}
            components={config.components}
            nodeMap={nodeMap}
            pendingNode={pendingNode}
            selected={selected}
            hoverWorldPoint={hoverWorldPoint}
            onCanvasPointerDown={handleCanvasPointerDown}
            onCanvasPointerMove={handleCanvasPointerMove}
            onCanvasPointerUp={handleCanvasPointerUp}
            onCanvasPointerLeave={handleCanvasPointerLeave}
            onCanvasContextMenu={handleCanvasContextMenu}
            onNodePointerDown={handleNodePointerDown}
            onComponentPointerDown={handleComponentPointerDown}
            onNodeContextMenu={handleNodeContextMenu}
            onComponentContextMenu={handleComponentContextMenu}
          />

          {isEmpty && (
            <SchaltCanvasEmptyState onLoadExample={loadExampleCircuit} />
          )}

          {contextMenu && (
            <SchaltCanvasContextMenu
              state={contextMenu}
              nodes={config.nodes}
              components={config.components}
              onToggleNodeDot={toggleNodeDot}
              onChangeComponentType={changeComponentType}
              onUpdateComponentField={updateComponentField}
              onReverseComponent={reverseComponent}
              onRemoveNode={removeNode}
              onRemoveComponent={removeComponent}
            />
          )}
      </div>

      <SchaltCanvasInspector
        selected={selected}
        config={config}
        onRenameNode={renameNode}
        onUpdateNodePosition={updateNodePosition}
        onToggleNodeDot={toggleNodeDot}
        onRemoveNode={removeNode}
        onChangeComponentType={changeComponentType}
        onUpdateComponentField={updateComponentField}
        onReverseComponent={reverseComponent}
        onRemoveComponent={removeComponent}
      />
    </div>
  )
}
