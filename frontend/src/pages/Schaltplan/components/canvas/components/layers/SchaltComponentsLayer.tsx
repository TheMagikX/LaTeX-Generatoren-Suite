// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import type { CircuitComponent, CircuitNode } from '../../../../typesSchalt'
import {
  type CanvasBounds,
  calculateComponentGeometry,
  getComponentStroke,
  worldToSchaltCanvas,
} from '../../../../utilsSchaltCanvas'
import { SchaltSymbol } from '../../../SchaltSymbol'

interface SchaltComponentsLayerProps {
  components: CircuitComponent[]
  nodeMap: Map<string, CircuitNode>
  bounds: CanvasBounds
  selectedComponentId?: string | null
  onComponentPointerDown?: (event: React.PointerEvent, component: CircuitComponent) => void
  onComponentContextMenu: (event: React.MouseEvent, component: CircuitComponent) => void
}

export const SchaltComponentsLayer: React.FC<SchaltComponentsLayerProps> = ({
  components,
  nodeMap,
  bounds,
  selectedComponentId,
  onComponentPointerDown,
  onComponentContextMenu,
}) => (
  <>
    {components.map(component => {
      const fromNode = nodeMap.get(component.from_node)
      const toNode = nodeMap.get(component.to_node)
      if (!fromNode) return null

      const from = worldToSchaltCanvas(fromNode, bounds)
      const stroke = getComponentStroke(component.type_name)
      const isSelected = selectedComponentId === component.id

      if (component.type_name === 'Masse (Ground)' || !toNode) {
        return (
          <g
            key={component.id}
            data-testid={`component-${component.id}`}
            data-selected={isSelected ? 'true' : undefined}
            className="cursor-pointer"
            onPointerDown={onComponentPointerDown ? event => onComponentPointerDown(event, component) : undefined}
            onContextMenu={event => onComponentContextMenu(event, component)}
          >
            {isSelected && (
              <circle
                cx={from.x}
                cy={from.y + 30}
                r={22}
                fill="rgba(59,130,246,0.14)"
                stroke="rgb(59,130,246)"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
            )}
            <line x1={from.x} y1={from.y} x2={from.x} y2={from.y + 30} stroke="transparent" strokeWidth={18} />
            <line x1={from.x} y1={from.y} x2={from.x} y2={from.y + 30} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
            <line x1={from.x - 14} y1={from.y + 30} x2={from.x + 14} y2={from.y + 30} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
            <line x1={from.x - 9} y1={from.y + 37} x2={from.x + 9} y2={from.y + 37} stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />
            <line x1={from.x - 4} y1={from.y + 44} x2={from.x + 4} y2={from.y + 44} stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />
          </g>
        )
      }

      const to = worldToSchaltCanvas(toNode, bounds)
      const { mid, angle } = calculateComponentGeometry(from, to)

      return (
        <g
          key={component.id}
          data-testid={`component-${component.id}`}
          data-selected={isSelected ? 'true' : undefined}
          className="cursor-pointer"
          onPointerDown={onComponentPointerDown ? event => onComponentPointerDown(event, component) : undefined}
          onContextMenu={event => onComponentContextMenu(event, component)}
        >
          <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="transparent" strokeWidth={16} />
          {isSelected && (
            <line
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="rgb(59,130,246)"
              strokeWidth={10}
              strokeLinecap="round"
              opacity={0.28}
            />
          )}
          <line
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={stroke}
            strokeWidth={3}
            strokeLinecap="round"
            opacity={component.type_name === 'Draht (Verbindung)' ? 0.6 : 0.9}
          />
          {component.type_name !== 'Draht (Verbindung)' && (
            <SchaltSymbol
              typeName={component.type_name}
              mid={mid}
              angle={angle}
              stroke={stroke}
              label={component.label}
              value={component.value}
            />
          )}
          {component.type_name === 'Draht (Verbindung)' && (component.label || component.value) && (
            <text x={mid.x} y={mid.y - 14} textAnchor="middle" className="fill-muted text-[11px] font-semibold">
              {[component.label, component.value].filter(Boolean).join(' ')}
            </text>
          )}
        </g>
      )
    })}
  </>
)
