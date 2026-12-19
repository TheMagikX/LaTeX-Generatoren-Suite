// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo } from 'react'
import type { StrahlenoptikConfig } from '../typesStrahlen'
import {
  approximatePath,
  buildLightConePolygon,
  buildSvgPathD,
  collectBarrierSegments,
  collectRefractionSegments,
  computeRayAngles,
  resolveTikzColor,
  tracePreviewRay,
  type CanvasBounds,
} from '../strahlenPreviewUtils'

interface StrahlenLivePreviewProps {
  config: StrahlenoptikConfig
}

const SVG_SIZE = 420
const PAD = 28

export const StrahlenLivePreview = ({ config }: StrahlenLivePreviewProps) => {
  const {
    canvas_x_min,
    canvas_x_max,
    canvas_y_min,
    canvas_y_max,
    show_grid,
    grid_step,
    show_axes,
    light_sources,
    barriers,
    refraction_areas,
    max_reflections,
    ray_arrow,
  } = config

  const bounds: CanvasBounds = useMemo(() => {
    const xmin = Number.isFinite(canvas_x_min) ? canvas_x_min : -10
    const xmax = Number.isFinite(canvas_x_max) && canvas_x_max > xmin ? canvas_x_max : xmin + 1
    const ymin = Number.isFinite(canvas_y_min) ? canvas_y_min : -10
    const ymax = Number.isFinite(canvas_y_max) && canvas_y_max > ymin ? canvas_y_max : ymin + 1
    return { xmin, xmax, ymin, ymax }
  }, [canvas_x_min, canvas_x_max, canvas_y_min, canvas_y_max])

  const spanX = bounds.xmax - bounds.xmin
  const spanY = bounds.ymax - bounds.ymin
  const inner = SVG_SIZE - PAD * 2
  const scale = Math.min(inner / spanX, inner / spanY)
  const plotW = spanX * scale
  const plotH = spanY * scale
  const offsetX = (SVG_SIZE - plotW) / 2
  const offsetY = (SVG_SIZE - plotH) / 2

  const toSvg = (x: number, y: number): [number, number] => [
    offsetX + (x - bounds.xmin) * scale,
    offsetY + (bounds.ymax - y) * scale,
  ]

  const gridLines = useMemo(() => {
    const step = grid_step > 0 ? grid_step : 1
    const xs: number[] = []
    const ys: number[] = []
    // Guard against huge line counts if grid_step is tiny
    const maxLines = 80
    if (spanX / step <= maxLines) {
      const startX = Math.ceil(bounds.xmin / step) * step
      for (let x = startX; x <= bounds.xmax + 1e-9; x += step) {
        xs.push(Number(x.toFixed(6)))
      }
    }
    if (spanY / step <= maxLines) {
      const startY = Math.ceil(bounds.ymin / step) * step
      for (let y = startY; y <= bounds.ymax + 1e-9; y += step) {
        ys.push(Number(y.toFixed(6)))
      }
    }
    return { xs, ys }
  }, [bounds, grid_step, spanX, spanY])

  const sceneSegments = useMemo(
    () => [
      ...collectBarrierSegments(barriers),
      ...collectRefractionSegments(refraction_areas),
    ],
    [barriers, refraction_areas]
  )

  const renderedSources = useMemo(() => {
    return light_sources.map((src, si) => {
      const color = resolveTikzColor(src.ray_color, '#eab308')
      const conePts = buildLightConePolygon(src, bounds)
      const angles = computeRayAngles(src)
      const rays = angles.map(ang =>
        tracePreviewRay({ x: src.x, y: src.y }, ang, sceneSegments, bounds, max_reflections)
      )
      return { src, si, color, conePts, rays }
    })
  }, [light_sources, sceneSegments, bounds, max_reflections])

  const [axisX0, axisY0] = toSvg(bounds.xmin, 0)
  const [axisX1] = toSvg(bounds.xmax, 0)
  const [axisYx, axisYy0] = toSvg(0, bounds.ymin)
  const [, axisYy1] = toSvg(0, bounds.ymax)
  const hasXAxis = bounds.ymin <= 0 && bounds.ymax >= 0
  const hasYAxis = bounds.xmin <= 0 && bounds.xmax >= 0

  const clipId = 'strahlen-live-clip'
  const arrowId = 'strahlen-live-arrow'

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex-1 flex items-center justify-center rounded-xl border border-line bg-white shadow-inner overflow-hidden p-2 min-h-[260px]">
        <svg
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          className="w-full h-full max-h-[460px] select-none"
          role="img"
          aria-label="Live-Skizze der Strahlenoptik"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={offsetX} y={offsetY} width={plotW} height={plotH} />
            </clipPath>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="context-stroke" />
            </marker>
          </defs>

          {/* Canvas background */}
          <rect
            x={offsetX}
            y={offsetY}
            width={plotW}
            height={plotH}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1}
          />

          {/* Grid */}
          {show_grid && (
            <g stroke="#e2e8f0" strokeWidth={0.75}>
              {gridLines.xs.map(x => {
                const [sx] = toSvg(x, 0)
                return <line key={`gx-${x}`} x1={sx} y1={offsetY} x2={sx} y2={offsetY + plotH} />
              })}
              {gridLines.ys.map(y => {
                const [, sy] = toSvg(0, y)
                return <line key={`gy-${y}`} x1={offsetX} y1={sy} x2={offsetX + plotW} y2={sy} />
              })}
            </g>
          )}

          {/* Subtle reference grid when show_grid is off */}
          {!show_grid && (
            <g stroke="#f1f5f9" strokeWidth={0.75} strokeDasharray="3 3">
              {gridLines.xs
                .filter((_, i) => i % Math.max(1, Math.floor(gridLines.xs.length / 8)) === 0)
                .map(x => {
                  const [sx] = toSvg(x, 0)
                  return <line key={`rx-${x}`} x1={sx} y1={offsetY} x2={sx} y2={offsetY + plotH} />
                })}
              {gridLines.ys
                .filter((_, i) => i % Math.max(1, Math.floor(gridLines.ys.length / 8)) === 0)
                .map(y => {
                  const [, sy] = toSvg(0, y)
                  return <line key={`ry-${y}`} x1={offsetX} y1={sy} x2={offsetX + plotW} y2={sy} />
                })}
            </g>
          )}

          {/* Axes */}
          {show_axes && (
            <g stroke="#94a3b8" strokeWidth={1}>
              {hasXAxis && <line x1={axisX0} y1={axisY0} x2={axisX1} y2={axisY0} />}
              {hasYAxis && <line x1={axisYx} y1={axisYy0} x2={axisYx} y2={axisYy1} />}
            </g>
          )}

          {/* Bounds labels */}
          <g fill="#64748b" fontSize={9} fontFamily="ui-sans-serif, system-ui, sans-serif">
            <text x={offsetX} y={offsetY + plotH + 12} textAnchor="start">
              {bounds.xmin}
            </text>
            <text x={offsetX + plotW} y={offsetY + plotH + 12} textAnchor="end">
              {bounds.xmax}
            </text>
            <text x={offsetX - 4} y={offsetY + plotH} textAnchor="end" dominantBaseline="auto">
              {bounds.ymin}
            </text>
            <text x={offsetX - 4} y={offsetY + 2} textAnchor="end" dominantBaseline="hanging">
              {bounds.ymax}
            </text>
            <text x={offsetX + plotW / 2} y={offsetY + plotH + 12} textAnchor="middle" fill="#94a3b8">
              x
            </text>
            <text x={offsetX - 10} y={offsetY + plotH / 2} textAnchor="middle" fill="#94a3b8">
              y
            </text>
          </g>

          {/* Clipped scene contents */}
          <g clipPath={`url(#${clipId})`}>
            {/* Refraction Areas */}
            {refraction_areas.map((area, ai) => {
              const fillColor = resolveTikzColor(area.fill_color, '#06b6d4')
              const borderColor = resolveTikzColor(area.border_color, '#0891b2')
              const opacity = Math.max(0.05, Math.min(0.85, area.fill_opacity ?? 0.15))

              if (area.mode === 'rectangle') {
                const [x1, y1] = toSvg(Math.min(area.x_min, area.x_max), Math.max(area.y_min, area.y_max))
                const [x2, y2] = toSvg(Math.max(area.x_min, area.x_max), Math.min(area.y_min, area.y_max))
                const cx = (x1 + x2) / 2
                const cy = (y1 + y2) / 2
                return (
                  <g key={`area-${ai}`}>
                    <rect
                      x={x1}
                      y={y1}
                      width={Math.max(0, x2 - x1)}
                      height={Math.max(0, y2 - y1)}
                      fill={fillColor}
                      fillOpacity={opacity}
                      stroke={borderColor}
                      strokeWidth={Math.max(1, area.border_width ?? 1)}
                    />
                    {area.label && (
                      <text
                        x={cx}
                        y={cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={10}
                        fill="#0f172a"
                        opacity={0.75}
                      >
                        {area.label.replace(/\{,\}/g, ',')}
                      </text>
                    )}
                  </g>
                )
              }

              const pts = approximatePath(area.nodes, true, 16)
              if (pts.length < 2) return null
              const d = buildSvgPathD(pts, true, toSvg)
              const avgX = pts.reduce((acc, p) => acc + p.x, 0) / pts.length
              const avgY = pts.reduce((acc, p) => acc + p.y, 0) / pts.length
              const [lx, ly] = toSvg(avgX, avgY)

              return (
                <g key={`area-${ai}`}>
                  <path
                    d={d}
                    fill={fillColor}
                    fillOpacity={opacity}
                    stroke={borderColor}
                    strokeWidth={Math.max(1, area.border_width ?? 1)}
                  />
                  {area.label && (
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={10}
                      fill="#0f172a"
                      opacity={0.75}
                    >
                      {area.label.replace(/\{,\}/g, ',')}
                    </text>
                  )}
                </g>
              )
            })}

            {/* Light Cones */}
            {renderedSources.map(({ src, si, color, conePts }) => {
              if (!conePts) return null
              const d = buildSvgPathD(conePts, true, toSvg)
              const coneOpacity = src.show_light_zone
                ? Math.max(0.08, Math.min(0.6, src.light_zone_opacity ?? 0.2))
                : 0.12
              return (
                <path
                  key={`cone-${si}`}
                  d={d}
                  fill={color}
                  fillOpacity={coneOpacity}
                  stroke={color}
                  strokeOpacity={0.35}
                  strokeWidth={0.75}
                  strokeDasharray={src.show_light_zone ? undefined : '4 3'}
                />
              )
            })}

            {/* Preview Rays */}
            {renderedSources.map(({ si, color, rays }) =>
              rays.map((pathPts, ri) => {
                if (pathPts.length < 2) return null
                const d = buildSvgPathD(pathPts, false, toSvg)
                return (
                  <path
                    key={`ray-${si}-${ri}`}
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={1.3}
                    strokeOpacity={0.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerEnd={ray_arrow ? `url(#${arrowId})` : undefined}
                  />
                )
              })
            )}

            {/* Barriers */}
            {barriers.map((barrier, bi) => {
              const pts = approximatePath(barrier.nodes, barrier.is_closed, 16)
              if (pts.length < 2) return null
              const d = buildSvgPathD(pts, barrier.is_closed, toSvg)
              const strokeColor = resolveTikzColor(barrier.color, '#0f172a')
              const strokeW = Math.max(1.5, Math.min(6, (barrier.line_width ?? 2) * 1.1))
              const midNode = barrier.nodes[Math.floor(barrier.nodes.length / 2)]
              const [lx, ly] = toSvg(midNode.x, midNode.y)

              return (
                <g key={`barrier-${bi}`}>
                  <path
                    d={d}
                    fill={barrier.is_closed ? strokeColor : 'none'}
                    fillOpacity={barrier.is_closed ? 0.12 : 0}
                    stroke={strokeColor}
                    strokeWidth={strokeW}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {barrier.reflecting && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={Math.max(1, strokeW * 0.45)}
                      strokeDasharray="4 3"
                      strokeLinecap="round"
                    />
                  )}
                  {barrier.nodes.map((node, ni) => {
                    const [nx, ny] = toSvg(node.x, node.y)
                    return (
                      <circle
                        key={`bn-${bi}-${ni}`}
                        cx={nx}
                        cy={ny}
                        r={2.5}
                        fill="#ffffff"
                        stroke={strokeColor}
                        strokeWidth={1.2}
                      />
                    )
                  })}
                  {barrier.label && (
                    <text
                      x={lx + 6}
                      y={ly - 6}
                      fontSize={10}
                      fontWeight={600}
                      fill={strokeColor}
                    >
                      {barrier.label}
                    </text>
                  )}
                </g>
              )
            })}

            {/* Light Sources */}
            {renderedSources.map(({ src, si, color }) => {
              const [sx, sy] = toSvg(src.x, src.y)
              const r = Math.max(3.5, Math.min(9, (src.source_size ?? 3) * 1.4))
              const rad = (src.angle * Math.PI) / 180
              const tipX = sx + Math.cos(rad) * (r + 12)
              const tipY = sy - Math.sin(rad) * (r + 12)

              return (
                <g key={`src-${si}`}>
                  {/* Direction stub */}
                  <line
                    x1={sx}
                    y1={sy}
                    x2={tipX}
                    y2={tipY}
                    stroke={color}
                    strokeWidth={1.6}
                    strokeOpacity={0.85}
                  />
                  {/* Halo */}
                  <circle cx={sx} cy={sy} r={r + 4} fill={color} fillOpacity={0.22} />
                  {/* Core */}
                  <circle
                    cx={sx}
                    cy={sy}
                    r={r}
                    fill={color}
                    stroke="#0f172a"
                    strokeWidth={1}
                    strokeOpacity={0.5}
                  />
                  {src.label && (
                    <text
                      x={sx}
                      y={sy - r - 6}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={600}
                      fill="#0f172a"
                    >
                      {src.label}
                    </text>
                  )}
                </g>
              )
            })}
          </g>
        </svg>
      </div>

      <p className="text-[11px] text-ghost leading-snug px-1">
        Live-Skizze (inkl. Reflexion, Brechung &amp; Totalreflexion; Kurven angenähert).
        Schatten, Fresnel-Reflexe, Lote &amp; exakte Beschriftungen erscheinen nach <strong>Kompilieren</strong>.
      </p>
    </div>
  )
}
