// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import type { CircuitComponent, CircuitNode } from '../../../typesSchalt'
import {
  SCHALT_CANVAS_HEIGHT,
  SCHALT_CANVAS_WIDTH,
  type CanvasBounds,
  type CanvasPoint,
  type NodeHit,
  type SchaltCanvasMode,
} from '../../../utilsSchaltCanvas'
import { SchaltComponentsLayer } from './layers/SchaltComponentsLayer'
import { SchaltGridLayer } from './layers/SchaltGridLayer'
import { SchaltNodesLayer } from './layers/SchaltNodesLayer'
import { SchaltPreviewLayer } from './layers/SchaltPreviewLayer'

interface SchaltCanvasSvgViewportProps {
  mode: SchaltCanvasMode
  componentType: string
  isPanning: boolean
  isDragging: boolean
  draggingNodeId?: string | null
  bounds: CanvasBounds
  grid: {
    vertical: number[]
    horizontal: number[]
  }
  nodes: CircuitNode[]
  components: CircuitComponent[]
  nodeMap: Map<string, CircuitNode>
  pendingNode: NodeHit | null
  hoverWorldPoint: CanvasPoint | null
  onCanvasPointerDown: (event: React.PointerEvent<SVGSVGElement>) => void
  onCanvasPointerMove: (event: React.PointerEvent<SVGSVGElement>) => void
  onCanvasPointerUp: () => void
  onCanvasPointerLeave?: () => void
  onCanvasContextMenu: (event: React.MouseEvent<SVGSVGElement>) => void
  onNodePointerDown: (event: React.PointerEvent, node: CircuitNode) => void
  onNodeContextMenu: (event: React.MouseEvent, nodeName: string) => void
  onComponentContextMenu: (event: React.MouseEvent, component: CircuitComponent) => void
}

export const SchaltCanvasSvgViewport: React.FC<SchaltCanvasSvgViewportProps> = ({
  mode,
  componentType,
  isPanning,
  isDragging,
  draggingNodeId,
  bounds,
  grid,
  nodes,
  components,
  nodeMap,
  pendingNode,
  hoverWorldPoint,
  onCanvasPointerDown,
  onCanvasPointerMove,
  onCanvasPointerUp,
  onCanvasPointerLeave,
  onCanvasContextMenu,
  onNodePointerDown,
  onNodeContextMenu,
  onComponentContextMenu,
}) => {
  const cursorClass =
    mode === 'move'
      ? isPanning || isDragging
        ? 'cursor-grabbing'
        : 'cursor-grab'
      : mode === 'node'
        ? 'cursor-crosshair'
        : 'cursor-pointer'

  return (
    <svg
      viewBox={`0 0 ${SCHALT_CANVAS_WIDTH} ${SCHALT_CANVAS_HEIGHT}`}
      className={`h-[420px] w-full touch-none select-none rounded-xl border border-line bg-canvas shadow-inner ${cursorClass}`}
      onPointerDown={onCanvasPointerDown}
      onPointerMove={onCanvasPointerMove}
      onPointerUp={onCanvasPointerUp}
      onPointerLeave={onCanvasPointerLeave ?? onCanvasPointerUp}
      onContextMenu={onCanvasContextMenu}
      role="img"
      aria-label="Visueller Schaltplan-Editor"
    >
      <rect width={SCHALT_CANVAS_WIDTH} height={SCHALT_CANVAS_HEIGHT} fill="transparent" />

      <SchaltGridLayer bounds={bounds} grid={grid} />

      <SchaltComponentsLayer
        components={components}
        nodeMap={nodeMap}
        bounds={bounds}
        onComponentContextMenu={onComponentContextMenu}
      />

      <SchaltPreviewLayer
        mode={mode}
        componentType={componentType}
        pendingNode={pendingNode}
        hoverWorldPoint={hoverWorldPoint}
        nodeMap={nodeMap}
        bounds={bounds}
        isDragging={isDragging}
        isPanning={isPanning}
      />

      <SchaltNodesLayer
        nodes={nodes}
        components={components}
        nodeMap={nodeMap}
        pendingNode={pendingNode}
        draggingNodeId={draggingNodeId}
        bounds={bounds}
        onNodePointerDown={onNodePointerDown}
        onNodeContextMenu={onNodeContextMenu}
      />
    </svg>
  )
}
