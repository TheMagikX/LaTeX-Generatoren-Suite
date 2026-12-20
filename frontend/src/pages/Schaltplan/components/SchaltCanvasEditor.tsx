// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Settings } from 'lucide-react'
import { Accordion } from '../../../components/ui'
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
          pendingLabel={pendingLabel}
          hasPanOffset={hasPanOffset}
          onResetPan={resetPan}
          nodeCount={config.nodes.length}
          componentCount={config.components.length}
        />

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
            <SchaltCanvasContextMenu
              state={contextMenu}
              nodes={config.nodes}
              components={config.components}
              onToggleNodeDot={toggleNodeDot}
              onChangeComponentType={changeComponentType}
              onUpdateComponentField={updateComponentField}
              onRemoveNode={removeNode}
              onRemoveComponent={removeComponent}
            />
          )}
        </div>
      </div>
    </Accordion>
  )
}
