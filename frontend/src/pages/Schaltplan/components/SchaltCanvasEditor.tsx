// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import type { SchaltplanConfig } from '../typesSchalt'
import { SchaltCanvasContextMenu } from './canvas/components/SchaltCanvasContextMenu'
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
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasPointerLeave,
    handleComponentContextMenu,
    handleNodeContextMenu,
    handleCanvasContextMenu,
    removeNode,
    toggleNodeDot,
    removeComponent,
    reverseComponent,
    changeComponentType,
    updateComponentField,
  } = useSchaltCanvasInteraction({ config, setConfig })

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
            hoverWorldPoint={hoverWorldPoint}
            onCanvasPointerDown={handleCanvasPointerDown}
            onCanvasPointerMove={handleCanvasPointerMove}
            onCanvasPointerUp={handleCanvasPointerUp}
            onCanvasPointerLeave={handleCanvasPointerLeave}
            onCanvasContextMenu={handleCanvasContextMenu}
            onNodePointerDown={handleNodePointerDown}
            onNodeContextMenu={handleNodeContextMenu}
            onComponentContextMenu={handleComponentContextMenu}
          />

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
    </div>
  )
}
