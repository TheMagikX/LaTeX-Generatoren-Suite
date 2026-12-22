// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import type { CircuitComponent, CircuitNode } from '../../../../typesSchalt'
import {
  type CanvasBounds,
  type NodeHit,
  isJunctionNode,
  worldToSchaltCanvas,
} from '../../../../utilsSchaltCanvas'

interface SchaltNodesLayerProps {
  nodes: CircuitNode[]
  components: CircuitComponent[]
  nodeMap: Map<string, CircuitNode>
  pendingNode: NodeHit | null
  selectedNodeId?: string | null
  draggingNodeId?: string | null
  bounds: CanvasBounds
  onNodePointerDown: (event: React.PointerEvent, node: CircuitNode) => void
  onNodeContextMenu: (event: React.MouseEvent, nodeName: string) => void
}

export const SchaltNodesLayer: React.FC<SchaltNodesLayerProps> = ({
  nodes,
  components,
  nodeMap,
  pendingNode,
  selectedNodeId,
  draggingNodeId,
  bounds,
  onNodePointerDown,
  onNodeContextMenu,
}) => {
  const pendingNodeData = pendingNode ? nodeMap.get(pendingNode.name) : undefined
  const pendingCenter = pendingNodeData ? worldToSchaltCanvas(pendingNodeData, bounds) : null

  return (
    <>
      {pendingCenter && (
        <circle
          cx={pendingCenter.x}
          cy={pendingCenter.y}
          r={18}
          fill="none"
          stroke="rgb(59,130,246)"
          strokeDasharray="4 4"
          strokeWidth={2}
        />
      )}

      {nodes.map(node => {
        const center = worldToSchaltCanvas(node, bounds)
        const isPending = pendingNode?.id === node.id
        const isSelected = selectedNodeId === node.id
        const hasJunctionDot = isJunctionNode(node, components)

        return (
          <g
            key={node.id}
            data-testid={`node-${node.id}`}
            data-selected={isSelected ? 'true' : undefined}
            className="cursor-pointer group"
            onPointerDown={event => onNodePointerDown(event, node)}
            onContextMenu={event => onNodeContextMenu(event, node.name)}
          >
            <circle cx={center.x} cy={center.y} r={20} fill="transparent" />
            {isSelected && (
              <circle
                cx={center.x}
                cy={center.y}
                r={17}
                fill="rgba(59,130,246,0.14)"
                stroke="rgb(59,130,246)"
                strokeWidth={2}
              />
            )}
            <circle
              cx={center.x}
              cy={center.y}
              r={15}
              className={`transition-all duration-150 ${
                isPending
                  ? 'fill-blue-500/20 stroke-blue-500 stroke-2'
                  : 'fill-transparent stroke-teal-400/0 group-hover:stroke-teal-400/60 group-hover:stroke-2 group-hover:fill-teal-400/10'
              }`}
            />
            <circle
              cx={center.x}
              cy={center.y}
              r={hasJunctionDot ? 4.5 : 7}
              className={`transition-colors ${
                isPending
                  ? 'fill-blue-500 stroke-slate-900 stroke-2'
                  : hasJunctionDot
                    ? 'fill-slate-100 stroke-slate-900 stroke-[1.5]'
                    : 'fill-teal-500 stroke-slate-900 stroke-2'
              }`}
            />
            <text
              x={center.x}
              y={center.y - 14}
              textAnchor="middle"
              className={`select-none text-[12px] font-bold transition-colors ${
                isPending ? 'fill-blue-400' : 'fill-slate-300 group-hover:fill-white'
              }`}
            >
              {node.name}
            </text>
            {draggingNodeId === node.id && (
              <g className="pointer-events-none">
                <rect
                  x={center.x + 12}
                  y={center.y - 11}
                  width={54}
                  height={20}
                  rx={5}
                  fill="rgb(15,23,42)"
                  stroke="rgb(59,130,246)"
                  strokeWidth={1}
                  opacity={0.92}
                />
                <text
                  x={center.x + 39}
                  y={center.y + 3}
                  textAnchor="middle"
                  className="select-none fill-blue-300 font-mono text-[10px] font-semibold"
                >
                  ({node.x}, {node.y})
                </text>
              </g>
            )}
          </g>
        )
      })}
    </>
  )
}
