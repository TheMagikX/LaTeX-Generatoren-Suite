// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import {
  SCHALT_CANVAS_HEIGHT,
  type CanvasBounds,
  worldToSchaltCanvas,
} from '../../../../utilsSchaltCanvas'

interface SchaltGridLayerProps {
  bounds: CanvasBounds
  grid: {
    vertical: number[]
    horizontal: number[]
  }
}

export const SchaltGridLayer: React.FC<SchaltGridLayerProps> = ({ bounds, grid }) => (
  <>
    {grid.vertical.map(x => {
      const a = worldToSchaltCanvas({ x, y: bounds.minY }, bounds)
      const b = worldToSchaltCanvas({ x, y: bounds.maxY }, bounds)
      const isCenter = x === 0
      return (
        <g key={`vx-${x}`}>
          <line
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={isCenter ? 'rgba(59,130,246,0.35)' : 'rgba(148,163,184,0.14)'}
            strokeWidth={isCenter ? 1.5 : 1}
          />
          <text
            x={a.x}
            y={SCHALT_CANVAS_HEIGHT - 12}
            textAnchor="middle"
            className="fill-muted/50 text-[10px] select-none font-mono"
          >
            {x}
          </text>
        </g>
      )
    })}
    {grid.horizontal.map(y => {
      const a = worldToSchaltCanvas({ x: bounds.minX, y }, bounds)
      const b = worldToSchaltCanvas({ x: bounds.maxX, y }, bounds)
      const isCenter = y === 0
      return (
        <g key={`hy-${y}`}>
          <line
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={isCenter ? 'rgba(59,130,246,0.35)' : 'rgba(148,163,184,0.14)'}
            strokeWidth={isCenter ? 1.5 : 1}
          />
          <text
            x={16}
            y={a.y + 3}
            textAnchor="middle"
            className="fill-muted/50 text-[10px] select-none font-mono"
          >
            {y}
          </text>
        </g>
      )
    })}
  </>
)
