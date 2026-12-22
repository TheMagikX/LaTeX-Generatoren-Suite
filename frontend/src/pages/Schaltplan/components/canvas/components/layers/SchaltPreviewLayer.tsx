// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import type { CircuitNode } from '../../../../typesSchalt'
import {
  type CanvasBounds,
  type CanvasPoint,
  type NodeHit,
  type SchaltCanvasMode,
  worldToSchaltCanvas,
} from '../../../../utilsSchaltCanvas'

interface SchaltPreviewLayerProps {
  mode: SchaltCanvasMode
  componentType: string
  pendingNode: NodeHit | null
  hoverWorldPoint: CanvasPoint | null
  nodeMap: Map<string, CircuitNode>
  bounds: CanvasBounds
  isDragging: boolean
  isPanning: boolean
}

export const SchaltPreviewLayer: React.FC<SchaltPreviewLayerProps> = ({
  mode,
  componentType,
  pendingNode,
  hoverWorldPoint,
  nodeMap,
  bounds,
  isDragging,
  isPanning,
}) => {
  if (!hoverWorldPoint || isDragging || isPanning) return null
  if (mode !== 'node' && mode !== 'component') return null

  const hoverCenter = worldToSchaltCanvas(hoverWorldPoint, bounds)
  const isGround = mode === 'component' && componentType === 'Masse (Ground)'
  const pendingNodeData = mode === 'component' && pendingNode ? nodeMap.get(pendingNode.name) : undefined
  const pendingCenter = pendingNodeData ? worldToSchaltCanvas(pendingNodeData, bounds) : null

  return (
    <g className="pointer-events-none" data-testid="schalt-preview-layer">
      {!isGround && pendingCenter && (
        <line
          x1={pendingCenter.x}
          y1={pendingCenter.y}
          x2={hoverCenter.x}
          y2={hoverCenter.y}
          stroke="rgb(59,130,246)"
          strokeWidth={2.5}
          strokeDasharray="6 5"
          strokeLinecap="round"
          opacity={0.75}
        />
      )}

      {isGround ? (
        <circle
          cx={hoverCenter.x}
          cy={hoverCenter.y}
          r={13}
          fill="rgba(20,184,166,0.14)"
          stroke="rgb(20,184,166)"
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      ) : (
        <circle
          cx={hoverCenter.x}
          cy={hoverCenter.y}
          r={6}
          fill={mode === 'node' ? 'rgba(20,184,166,0.35)' : 'rgba(59,130,246,0.35)'}
          stroke={mode === 'node' ? 'rgb(20,184,166)' : 'rgb(59,130,246)'}
          strokeWidth={1.75}
        />
      )}
    </g>
  )
}
