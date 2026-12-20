// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { forwardRef } from 'react'
import type { AnchorConfig, FlaschenzugConfig, PulleyConfig, RopeConfig } from '../../../typesFlasche'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type CanvasBounds,
  type CanvasEditorMode,
  type CanvasElementHit,
  type CanvasPoint,
  type RopeSideMode,
  computeRopeCanvasPath,
  getForceOriginWorld,
  getMassGeometry,
  inferRopeSide,
  resolveSvgColor,
  worldToCanvas,
} from '../../../utilsFlascheCanvas'
import { SIDE_META, type SelectedCanvasElement } from '../types'

const LABEL_SVG_OFFSETS: Record<string, { dx: number; dy: number; textAnchor: 'start' | 'middle' | 'end'; dominantBaseline: 'hanging' | 'middle' | 'auto' }> = {
  'above': { dx: 0, dy: 1, textAnchor: 'middle', dominantBaseline: 'auto' },
  'above right': { dx: 0.7071, dy: 0.7071, textAnchor: 'start', dominantBaseline: 'auto' },
  'right': { dx: 1, dy: 0, textAnchor: 'start', dominantBaseline: 'middle' },
  'below right': { dx: 0.7071, dy: -0.7071, textAnchor: 'start', dominantBaseline: 'hanging' },
  'below': { dx: 0, dy: -1, textAnchor: 'middle', dominantBaseline: 'hanging' },
  'below left': { dx: -0.7071, dy: -0.7071, textAnchor: 'end', dominantBaseline: 'hanging' },
  'left': { dx: -1, dy: 0, textAnchor: 'end', dominantBaseline: 'middle' },
  'above left': { dx: -0.7071, dy: 0.7071, textAnchor: 'end', dominantBaseline: 'auto' },
}

export interface CanvasSvgViewportProps {
  mode: CanvasEditorMode
  isPanning: boolean
  dragging: CanvasElementHit | null
  bounds: CanvasBounds
  zoomLevel: number
  grid: { vertical: number[]; horizontal: number[] }
  canvasScale: number
  cfg: FlaschenzugConfig
  activeRope?: RopeConfig
  ropeSideMode?: RopeSideMode
  ropeSide?: 'cw' | 'ccw' | 'none'
  hoverWorldPoint?: CanvasPoint | null
  hoverTarget?: CanvasElementHit | null
  selectedElement?: SelectedCanvasElement | null
  handleCanvasPointerDown: (event: React.PointerEvent<SVGSVGElement>) => void
  handleCanvasPointerMove: (event: React.PointerEvent<SVGSVGElement>) => void
  handleCanvasPointerUp: () => void
  handleCanvasPointerLeave?: () => void
  handleCanvasContextMenu: (event: React.MouseEvent<SVGSVGElement>) => void
  handleElementPointerDown: (event: React.PointerEvent<SVGElement>, hit: CanvasElementHit) => void
  handleManualMountPointerDown?: (event: React.PointerEvent<SVGElement>, mountId: string) => void
  handleRopeSegmentClick?: (ropeId: string, segmentIdx: number) => void
  handlePulleyContextMenu: (event: React.MouseEvent, pulley: PulleyConfig) => void
  handleAnchorContextMenu: (event: React.MouseEvent, anchor: AnchorConfig) => void
  handleRopeSegmentContextMenu: (event: React.MouseEvent, rope: RopeConfig, segmentIdx: number) => void
  handleRopeArcClick?: (ropeId: string, segmentIdx: number) => void
}

export const CanvasSvgViewport = forwardRef<SVGSVGElement, CanvasSvgViewportProps>(
  (
    {
      mode,
      isPanning,
      dragging,
      bounds,
      zoomLevel,
      grid,
      canvasScale,
      cfg,
      activeRope,
      ropeSideMode = 'auto',
      ropeSide = 'cw',
      hoverWorldPoint = null,
      hoverTarget = null,
      selectedElement = null,
      handleCanvasPointerDown,
      handleCanvasPointerMove,
      handleCanvasPointerUp,
      handleCanvasPointerLeave,
      handleCanvasContextMenu,
      handleElementPointerDown,
      handleManualMountPointerDown,
      handleRopeSegmentClick,
      handlePulleyContextMenu,
      handleAnchorContextMenu,
      handleRopeSegmentContextMenu,
      handleRopeArcClick,
    },
    ref,
  ) => {
    const renderRopePath = (rope: RopeConfig) => {
      const parts = computeRopeCanvasPath(cfg, rope, bounds, zoomLevel)
      if (parts.length === 0) return null

      const isSelected = rope.id === activeRope?.id
      const strokeW = Math.max(1.5, (rope.width || 1.0) * (isSelected ? 3.5 : 2.2))

      return (
        <g key={rope.id}>
          {parts.map((part, idx) => {
            const isArc = part.type === 'arc'
            const isInteractiveArc = isArc && Boolean(handleRopeArcClick)
            const isPartSelected =
              selectedElement?.kind === 'rope_segment' &&
              selectedElement.ropeId === rope.id &&
              selectedElement.segmentIndex === part.segmentIndex
            return (
              <g
                key={`${rope.id}-part-${idx}`}
                data-editor-element="true"
                data-selected={isPartSelected ? 'true' : undefined}
                className="group"
              >
                <path
                  d={part.pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={isArc ? 20 : 16}
                  data-rope-arc={isArc ? `${rope.id}:${part.segmentIndex}` : undefined}
                  data-rope-part={`${rope.id}:${part.segmentIndex}`}
                  className={isInteractiveArc || mode === 'move' ? 'cursor-pointer' : undefined}
                  pointerEvents="stroke"
                  onPointerDown={
                    (isInteractiveArc && mode === 'rope') || (mode === 'move' && handleRopeSegmentClick)
                      ? e => {
                          if (e.button === 0) e.stopPropagation()
                        }
                      : undefined
                  }
                  onClick={e => {
                    if (mode === 'rope' && isInteractiveArc) {
                      e.stopPropagation()
                      handleRopeArcClick?.(rope.id, part.segmentIndex)
                    } else if (mode === 'move' && handleRopeSegmentClick) {
                      e.stopPropagation()
                      handleRopeSegmentClick(rope.id, part.segmentIndex)
                    }
                  }}
                  onDoubleClick={
                    isInteractiveArc && mode === 'move'
                      ? e => {
                          e.stopPropagation()
                          handleRopeArcClick?.(rope.id, part.segmentIndex)
                        }
                      : undefined
                  }
                  onContextMenu={e => handleRopeSegmentContextMenu(e, rope, part.segmentIndex)}
                >
                  {isInteractiveArc && (
                    <title>
                      {mode === 'rope'
                        ? 'Klick: Umlaufrichtung umkehren'
                        : 'Klick: Auswählen · Doppelklick: Umlaufrichtung umkehren'}
                    </title>
                  )}
                </path>
                {isPartSelected && (
                  <path
                    d={part.pathD}
                    fill="none"
                    stroke="rgb(59,130,246)"
                    strokeWidth={strokeW + 6}
                    strokeLinecap="round"
                    opacity={0.45}
                    pointerEvents="none"
                  />
                )}
                {isInteractiveArc && (
                  <path
                    d={part.pathD}
                    fill="none"
                    stroke="rgb(251,191,36)"
                    strokeWidth={strokeW + 5}
                    strokeLinecap="round"
                    opacity={0}
                    className="group-hover:opacity-35 transition-opacity"
                    pointerEvents="none"
                  />
                )}
                <path
                  d={part.pathD}
                  fill="none"
                  stroke={rope.color || 'currentColor'}
                  strokeWidth={strokeW}
                  strokeDasharray={rope.style === 'rope' ? '6 3' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={isSelected ? 0.95 : 0.55}
                  pointerEvents="none"
                />
              </g>
            )
          })}
        </g>
      )
    }

    return (
      <svg
        ref={ref}
        viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
        className={`h-[580px] w-full touch-none select-none rounded-xl border border-line bg-canvas shadow-inner ${
          mode === 'move'
            ? isPanning || dragging
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : mode === 'rope'
              ? 'cursor-pointer'
              : 'cursor-crosshair'
        }`}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerLeave ?? handleCanvasPointerUp}
        onContextMenu={handleCanvasContextMenu}
        role="img"
        aria-label="Interaktiver Flaschenzug-Editor"
      >
        <defs>
          <pattern
            id="flasche-ceiling-hatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(148,163,184,0.6)" strokeWidth="2" />
          </pattern>
        </defs>

        <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="transparent" pointerEvents="all" />
        {grid.vertical.map(x => {
          const a = worldToCanvas({ x, y: 0 }, bounds, zoomLevel)
          const isCenter = Math.abs(x) < 1e-6
          const isInteger = Math.abs(x - Math.round(x)) < 1e-6

          return (
            <g key={`vx-${x}`}>
              <line
                x1={a.x}
                y1={0}
                x2={a.x}
                y2={CANVAS_HEIGHT}
                stroke={
                  isCenter
                    ? 'rgba(59,130,246,0.6)'
                    : isInteger
                      ? 'rgba(148,163,184,0.35)'
                      : 'rgba(148,163,184,0.12)'
                }
                strokeWidth={isCenter ? 2 : isInteger ? 1.2 : 0.8}
                strokeDasharray={isInteger ? undefined : '3 3'}
              />
              {isInteger && (
                <text
                  x={a.x}
                  y={CANVAS_HEIGHT - 12}
                  textAnchor="middle"
                  className="fill-muted/75 text-[11px] select-none font-mono font-medium pointer-events-none"
                >
                  {Math.round(x)}
                </text>
              )}
            </g>
          )
        })}
        {grid.horizontal.map(y => {
          const a = worldToCanvas({ x: 0, y }, bounds, zoomLevel)
          const isCenter = Math.abs(y) < 1e-6
          const isInteger = Math.abs(y - Math.round(y)) < 1e-6

          return (
            <g key={`hy-${y}`}>
              <line
                x1={0}
                y1={a.y}
                x2={CANVAS_WIDTH}
                y2={a.y}
                stroke={
                  isCenter
                    ? 'rgba(59,130,246,0.6)'
                    : isInteger
                      ? 'rgba(148,163,184,0.35)'
                      : 'rgba(148,163,184,0.12)'
                }
                strokeWidth={isCenter ? 2 : isInteger ? 1.2 : 0.8}
                strokeDasharray={isInteger ? undefined : '3 3'}
              />
              {isInteger && (
                <text
                  x={18}
                  y={Math.max(22, Math.min(CANVAS_HEIGHT - 22, a.y + 4))}
                  textAnchor="middle"
                  className="fill-muted/75 text-[11px] select-none font-mono font-medium pointer-events-none"
                >
                  {Math.round(y)}
                </text>
              )}
            </g>
          )
        })}

        {/* Boden (Umgebung) */}
        {cfg.environment?.show_boden && (() => {
          const left = -cfg.environment.boden_width / 2
          const right = cfg.environment.boden_width / 2
          const topLeft = worldToCanvas({ x: left, y: cfg.environment.boden_y }, bounds, zoomLevel)
          const bottomRight = worldToCanvas({ x: right, y: cfg.environment.boden_y - 0.3 }, bounds, zoomLevel)
          const width = Math.max(0, bottomRight.x - topLeft.x)
          const height = Math.max(4, bottomRight.y - topLeft.y)
          return (
            <g data-preview-element="boden" pointerEvents="none">
              <rect
                x={topLeft.x}
                y={topLeft.y}
                width={width}
                height={height}
                fill="rgba(100,116,139,0.35)"
                stroke="rgba(148,163,184,0.8)"
                strokeWidth={1.5}
              />
              <line
                x1={topLeft.x}
                y1={topLeft.y}
                x2={topLeft.x + width}
                y2={topLeft.y}
                stroke="rgba(226,232,240,0.85)"
                strokeWidth={2.5}
              />
            </g>
          )
        })()}

        {/* Decke (Umgebung) */}
        {cfg.environment?.show_decke && (() => {
          const left = -cfg.environment.decke_width / 2
          const right = cfg.environment.decke_width / 2
          const topLeft = worldToCanvas({ x: left, y: cfg.environment.decke_y + 0.3 }, bounds, zoomLevel)
          const bottomRight = worldToCanvas({ x: right, y: cfg.environment.decke_y }, bounds, zoomLevel)
          const width = Math.max(0, bottomRight.x - topLeft.x)
          const height = Math.max(4, bottomRight.y - topLeft.y)
          return (
            <g data-preview-element="decke" pointerEvents="none">
              <rect
                x={topLeft.x}
                y={topLeft.y}
                width={width}
                height={height}
                fill="url(#flasche-ceiling-hatch)"
              />
              <line
                x1={topLeft.x}
                y1={topLeft.y + height}
                x2={topLeft.x + width}
                y2={topLeft.y + height}
                stroke="rgba(226,232,240,0.9)"
                strokeWidth={2.5}
              />
            </g>
          )
        })()}

        {cfg.ropes.map(renderRopePath)}

        {/* Gummiband-Vorschau im Seil-Modus */}
        {mode === 'rope' && activeRope && activeRope.path.length > 0 && hoverWorldPoint && (() => {
          const lastSeg = activeRope.path[activeRope.path.length - 1]
          const lastPulley = cfg.pulleys.find(p => p.name === lastSeg.name)
          const lastAnchor = !lastPulley ? cfg.anchors.find(a => a.name === lastSeg.name) : undefined
          const lastElem = lastPulley ?? lastAnchor
          if (!lastElem) return null

          const previewColor = 'rgb(59,130,246)'

          if (
            hoverTarget &&
            (hoverTarget.kind === 'pulley' || hoverTarget.kind === 'anchor') &&
            hoverTarget.name !== lastSeg.name
          ) {
            const targetPulley = hoverTarget.kind === 'pulley'
              ? cfg.pulleys.find(p => p.id === hoverTarget.id)
              : undefined
            const inferredSide: 'cw' | 'ccw' | 'none' = targetPulley
              ? ropeSideMode === 'auto'
                ? inferRopeSide(lastElem, targetPulley, hoverWorldPoint, ropeSide)
                : ropeSideMode
              : 'none'

            const previewRope: RopeConfig = {
              ...activeRope,
              path: [lastSeg, { name: hoverTarget.name, side: inferredSide }],
            }
            const previewParts = computeRopeCanvasPath(cfg, previewRope, bounds, zoomLevel)
            const targetCenter = targetPulley
              ? worldToCanvas(targetPulley, bounds, zoomLevel)
              : null

            return (
              <g data-preview-element="rope-rubberband" pointerEvents="none">
                {previewParts.map((part, idx) => (
                  <path
                    key={`preview-part-${idx}`}
                    d={part.pathD}
                    fill="none"
                    stroke={previewColor}
                    strokeWidth={part.type === 'arc' ? 3 : 2}
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                ))}
                {targetPulley && targetCenter && inferredSide !== 'none' && (
                  <text
                    x={targetCenter.x}
                    y={targetCenter.y - Math.max(14, targetPulley.radius * canvasScale) - 10}
                    textAnchor="middle"
                    className="fill-primary text-[11px] font-bold select-none"
                  >
                    {SIDE_META[inferredSide].shortLabel}
                  </text>
                )}
              </g>
            )
          }

          const fromCanvas = worldToCanvas(lastElem, bounds, zoomLevel)
          const toCanvas = worldToCanvas(hoverWorldPoint, bounds, zoomLevel)
          return (
            <g data-preview-element="rope-rubberband" pointerEvents="none">
              <line
                x1={fromCanvas.x}
                y1={fromCanvas.y}
                x2={toCanvas.x}
                y2={toCanvas.y}
                stroke={previewColor}
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeLinecap="round"
                opacity={0.65}
              />
            </g>
          )
        })()}

        {cfg.anchors.map(anchor => {
          const center = worldToCanvas(anchor, bounds, zoomLevel)
          const hit: CanvasElementHit = { kind: 'anchor', id: anchor.id, name: anchor.name }
          const sizePx = Math.max(12, (anchor.size || 2.0) * 5)
          const isAnchorSelected =
            selectedElement?.kind === 'anchor' && selectedElement.id === anchor.id

          return (
            <g
              key={anchor.id}
              data-editor-element="true"
              data-selected={isAnchorSelected ? 'true' : undefined}
              onPointerDown={event => handleElementPointerDown(event, hit)}
              onContextMenu={event => handleAnchorContextMenu(event, anchor)}
              className="cursor-pointer group"
            >
              <circle cx={center.x} cy={center.y} r={sizePx + 10} fill="transparent" pointerEvents="all" />
              {isAnchorSelected && (
                <circle
                  cx={center.x}
                  cy={center.y}
                  r={sizePx / 2 + 7}
                  fill="rgba(59,130,246,0.12)"
                  stroke="rgb(59,130,246)"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  pointerEvents="none"
                />
              )}
              {anchor.shape === 'Kreis' && (
                <circle
                  cx={center.x}
                  cy={center.y}
                  r={sizePx / 2}
                  fill="rgba(20,184,166,0.22)"
                  stroke="rgb(20,184,166)"
                  strokeWidth={2}
                />
              )}
              {anchor.shape === 'Rechteck' && (
                <rect
                  x={center.x - sizePx / 2}
                  y={center.y - sizePx / 2}
                  width={sizePx}
                  height={sizePx}
                  rx={4}
                  fill="rgba(20,184,166,0.22)"
                  stroke="rgb(20,184,166)"
                  strokeWidth={2}
                />
              )}
              {anchor.shape === 'Keine' && <circle cx={center.x} cy={center.y} r={4} fill="rgb(20,184,166)" />}
              <text
                x={center.x}
                y={center.y - sizePx / 2 - 6}
                textAnchor="middle"
                className="fill-teal-300 text-[12px] font-semibold select-none group-hover:fill-white"
              >
                {anchor.name}
                {anchor.label ? ` (${anchor.label})` : ''}
              </text>
            </g>
          )
        })}

        {cfg.pulleys.map(pulley => {
          const center = worldToCanvas(pulley, bounds, zoomLevel)
          const radius = Math.max(14, pulley.radius * canvasScale)
          const hit: CanvasElementHit = { kind: 'pulley', id: pulley.id, name: pulley.name }
          const isPulleySelected =
            selectedElement?.kind === 'pulley' && selectedElement.id === pulley.id

          return (
            <g
              key={pulley.id}
              data-editor-element="true"
              data-selected={isPulleySelected ? 'true' : undefined}
              onPointerDown={event => handleElementPointerDown(event, hit)}
              onContextMenu={event => handlePulleyContextMenu(event, pulley)}
              className="cursor-pointer group"
            >
              <circle cx={center.x} cy={center.y} r={radius + 12} fill="transparent" pointerEvents="all" />
              {isPulleySelected && (
                <circle
                  cx={center.x}
                  cy={center.y}
                  r={radius + 6}
                  fill="rgba(59,130,246,0.10)"
                  stroke="rgb(59,130,246)"
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                  pointerEvents="none"
                />
              )}

              <circle
                cx={center.x}
                cy={center.y}
                r={radius}
                fill="rgba(15,23,42,0.92)"
                stroke="rgb(245,158,11)"
                strokeWidth={2.5}
              />
              <circle cx={center.x} cy={center.y} r={4} fill="rgb(245,158,11)" />

              {(() => {
                const labelOffset = LABEL_SVG_OFFSETS[pulley.label_pos] || LABEL_SVG_OFFSETS['above right']
                const labelX = center.x + labelOffset.dx * (radius + 8)
                const labelY = center.y - labelOffset.dy * (radius + 8)
                return (
                  <text
                    x={labelX}
                    y={labelY}
                    textAnchor={labelOffset.textAnchor}
                    dominantBaseline={labelOffset.dominantBaseline}
                    className="fill-slate-200 text-[12px] font-semibold select-none group-hover:fill-white"
                  >
                    {pulley.name}
                    {pulley.label ? ` (${pulley.label})` : ''}
                  </text>
                )
              })()}

              <text
                x={center.x}
                y={center.y + 4}
                textAnchor="middle"
                className="fill-amber-400 text-[10px] font-mono font-bold select-none pointer-events-none"
              >
                r={pulley.radius}
              </text>
            </g>
          )
        })}

        {/* Manuelle Halterungen */}
        {(cfg.manual_mounts ?? []).map(hm => {
          const p1 = worldToCanvas({ x: hm.x1, y: hm.y1 }, bounds, zoomLevel)
          const p2 = worldToCanvas({ x: hm.x2, y: hm.y2 }, bounds, zoomLevel)
          const dx = p2.x - p1.x
          const dy = p2.y - p1.y
          const len = Math.hypot(dx, dy) || 1
          const nx = (-dy / len) * 2.5
          const ny = (dx / len) * 2.5
          const isDouble = hm.type === 'Zweiseitig'
          const isMountSelected =
            selectedElement?.kind === 'manual_mount' && selectedElement.id === hm.id

          return (
            <g
              key={`manual-mount-${hm.id}`}
              data-editor-element="true"
              data-preview-element="manual-mount"
              data-selected={isMountSelected ? 'true' : undefined}
              onPointerDown={e => handleManualMountPointerDown?.(e, hm.id)}
              className="cursor-pointer"
            >
              {isMountSelected && (
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="rgb(59,130,246)"
                  strokeWidth={10}
                  strokeLinecap="round"
                  opacity={0.4}
                  pointerEvents="none"
                />
              )}
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="transparent"
                strokeWidth={12}
                pointerEvents="stroke"
              />
              {isDouble ? (
                <>
                  <line
                    x1={p1.x + nx}
                    y1={p1.y + ny}
                    x2={p2.x + nx}
                    y2={p2.y + ny}
                    stroke="rgb(251,191,36)"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                  <line
                    x1={p1.x - nx}
                    y1={p1.y - ny}
                    x2={p2.x - nx}
                    y2={p2.y - ny}
                    stroke="rgb(251,191,36)"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="rgb(251,191,36)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              )}
              <circle cx={p1.x} cy={p1.y} r={3} fill="rgb(251,191,36)" />
              <circle cx={p2.x} cy={p2.y} r={3} fill="rgb(251,191,36)" />
            </g>
          )
        })}

        {/* Halterungen im Vordergrund */}
        {cfg.pulleys
          .filter(p => p.mount !== 'Keine')
          .map(pulley => {
            const center = worldToCanvas(pulley, bounds, zoomLevel)
            const rad = (pulley.mount_angle * Math.PI) / 180
            const mountWorldEnd = {
              x: pulley.x + Math.cos(rad) * pulley.mount_length,
              y: pulley.y + Math.sin(rad) * pulley.mount_length,
            }
            const mountEndCanvas = worldToCanvas(mountWorldEnd, bounds, zoomLevel)

            return (
              <g key={`mount-${pulley.id}`} pointerEvents="none">
                <line
                  x1={center.x}
                  y1={center.y}
                  x2={mountEndCanvas.x}
                  y2={mountEndCanvas.y}
                  stroke="rgb(245,158,11)"
                  strokeWidth={pulley.mount === 'Zweiseitig' ? 4 : 2.5}
                  strokeLinecap="round"
                  opacity={0.95}
                />
                <circle cx={mountEndCanvas.x} cy={mountEndCanvas.y} r={3.5} fill="rgb(245,158,11)" />
              </g>
            )
          })}

        {/* Massestücke */}
        {cfg.masses?.map(m => {
          const geom = getMassGeometry(cfg, m, bounds, zoomLevel)
          if (!geom) return null
          const { startCanvas, massPt, massW, massH } = geom
          const hit: CanvasElementHit = { kind: 'mass', id: m.id, name: m.name || m.label || 'Masse' }
          const isMassSelected =
            selectedElement?.kind === 'mass' && selectedElement.id === m.id

          return (
            <g
              key={`mass-${m.id}`}
              data-editor-element="true"
              data-preview-element="mass"
              data-selected={isMassSelected ? 'true' : undefined}
              pointerEvents="all"
              onPointerDown={event => handleElementPointerDown(event, hit)}
              className="cursor-pointer group"
            >
              <line
                x1={startCanvas.x}
                y1={startCanvas.y}
                x2={massPt.x}
                y2={massPt.y}
                stroke="transparent"
                strokeWidth={10}
              />
              {isMassSelected && (
                <>
                  <line
                    x1={startCanvas.x}
                    y1={startCanvas.y}
                    x2={massPt.x}
                    y2={massPt.y}
                    stroke="rgb(59,130,246)"
                    strokeWidth={7}
                    strokeLinecap="round"
                    opacity={0.4}
                    pointerEvents="none"
                  />
                  <rect
                    x={massPt.x - massW / 2 - 4}
                    y={massPt.y - 4}
                    width={massW + 8}
                    height={massH + 8}
                    rx={6}
                    fill="rgba(59,130,246,0.12)"
                    stroke="rgb(59,130,246)"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                </>
              )}
              <line
                x1={startCanvas.x}
                y1={startCanvas.y}
                x2={massPt.x}
                y2={massPt.y}
                stroke="rgb(245,158,11)"
                strokeWidth={2.5}
                strokeLinecap="round"
                opacity={0.95}
              />
              <rect
                x={massPt.x - massW / 2}
                y={massPt.y}
                width={massW}
                height={massH}
                rx={4}
                fill="rgba(30,41,59,0.98)"
                stroke="rgb(100,0,0)"
                strokeWidth={2}
                className="group-hover:stroke-amber-400 transition-colors"
              />
              <text
                x={massPt.x}
                y={massPt.y + massH / 2}
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-slate-200 text-[11px] font-mono select-none pointer-events-none"
              >
                {m.label ? m.label.replace(/[$\\]/g, '') : (m.name || 'm')}
              </text>
            </g>
          )
        })}

        {/* Kraftpfeile */}
        {(cfg.forces ?? []).map(f => {
          const originWorld = getForceOriginWorld(cfg, f)
          if (!originWorld) return null
          const rad = (f.angle * Math.PI) / 180
          const endWorld = {
            x: originWorld.x + Math.cos(rad) * f.magnitude,
            y: originWorld.y + Math.sin(rad) * f.magnitude,
          }
          const start = worldToCanvas(originWorld, bounds, zoomLevel)
          const end = worldToCanvas(endWorld, bounds, zoomLevel)
          const dx = end.x - start.x
          const dy = end.y - start.y
          const len = Math.hypot(dx, dy)
          if (len < 1) return null

          const ux = dx / len
          const uy = dy / len
          const headLen = Math.min(12, Math.max(7, len * 0.35))
          const headHalfW = headLen * 0.42
          const baseX = end.x - ux * headLen
          const baseY = end.y - uy * headLen
          const pLeftX = baseX - uy * headHalfW
          const pLeftY = baseY + ux * headHalfW
          const pRightX = baseX + uy * headHalfW
          const pRightY = baseY - ux * headHalfW
          const arrowColor = resolveSvgColor(f.color, '#ef4444')
          const labelX = start.x + dx * 1.15
          const labelY = start.y + dy * 1.15

          return (
            <g key={`force-${f.id}`} data-preview-element="force" pointerEvents="none">
              <line
                x1={start.x}
                y1={start.y}
                x2={baseX}
                y2={baseY}
                stroke={arrowColor}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              <polygon
                points={`${end.x},${end.y} ${pLeftX},${pLeftY} ${pRightX},${pRightY}`}
                fill={arrowColor}
              />
              {f.label && (
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={arrowColor}
                  className="text-[11px] font-semibold select-none"
                >
                  {f.label.replace(/[$\\]/g, '')}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    )
  },
)

CanvasSvgViewport.displayName = 'CanvasSvgViewport'
