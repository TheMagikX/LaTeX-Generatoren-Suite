// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Config, HelperLine } from '../typesGeo'
import { resolveTikzColor } from '../../../utils/tikzColor'
import {
  computeAngleBisectorFoot,
  computeCircumcircle,
  computeIncircle,
  computePythagorasSquares,
  distance,
  formatAngleText,
  formatGeoLabel,
  mapHelperStroke,
  mapTikzLineWidth,
  midpoint,
  projectOntoLine,
  rotatePoint,
  solveGeometry,
  type GeoSolvedResult,
  type GeoViewport,
  type Pt,
} from '../geoPreviewMath'

interface GeoLivePreviewProps {
  cfg: Config
  extraOverlay?: (ctx: { result: GeoSolvedResult; vp: GeoViewport; rot: (p: Pt) => Pt }) => React.ReactNode
}

const SVG_W = 520
const SVG_H = 440

const normAngle = (rad: number) => (rad < 0 ? rad + Math.PI * 2 : rad)

function angleSectorPath(vertex: Pt, p1: Pt, p2: Pt, rPx: number, vp: GeoViewport): { d: string; labelPt: Pt } {
  const sv = vp.toSvg(vertex)
  const s1 = vp.toSvg(p1)
  const s2 = vp.toSvg(p2)
  const a1 = Math.atan2(s1[1] - sv[1], s1[0] - sv[0])
  const a2 = Math.atan2(s2[1] - sv[1], s2[0] - sv[0])
  let delta = normAngle(a1 - a2)
  let start = a2
  if (delta > Math.PI) {
    delta = normAngle(a2 - a1)
    start = a1
  }
  const end = start + delta
  const x1 = sv[0] + Math.cos(start) * rPx
  const y1 = sv[1] + Math.sin(start) * rPx
  const x2 = sv[0] + Math.cos(end) * rPx
  const y2 = sv[1] + Math.sin(end) * rPx
  const midA = start + delta / 2
  return {
    d: `M ${sv[0]} ${sv[1]} L ${x1} ${y1} A ${rPx} ${rPx} 0 0 1 ${x2} ${y2} Z`,
    labelPt: [sv[0] + Math.cos(midA) * (rPx * 0.62), sv[1] + Math.sin(midA) * (rPx * 0.62)],
  }
}

function rightAnglePath(vertex: Pt, p1: Pt, p2: Pt, sizePx: number, vp: GeoViewport): string {
  const sv = vp.toSvg(vertex)
  const s1 = vp.toSvg(p1)
  const s2 = vp.toSvg(p2)
  const d1 = Math.hypot(s1[0] - sv[0], s1[1] - sv[1]) || 1
  const d2 = Math.hypot(s2[0] - sv[0], s2[1] - sv[1]) || 1
  const u1: Pt = [((s1[0] - sv[0]) / d1) * sizePx, ((s1[1] - sv[1]) / d1) * sizePx]
  const u2: Pt = [((s2[0] - sv[0]) / d2) * sizePx, ((s2[1] - sv[1]) / d2) * sizePx]
  return `M ${sv[0] + u1[0]} ${sv[1] + u1[1]} L ${sv[0] + u1[0] + u2[0]} ${sv[1] + u1[1] + u2[1]} L ${sv[0] + u2[0]} ${sv[1] + u2[1]}`
}

function sideLabelPos(p: Pt, q: Pt, offsetPx: number, vp: GeoViewport): Pt {
  const sp = vp.toSvg(p)
  const sq = vp.toSvg(q)
  const mx = (sp[0] + sq[0]) / 2
  const my = (sp[1] + sq[1]) / 2
  const dx = sq[0] - sp[0]
  const dy = sq[1] - sp[1]
  const len = Math.hypot(dx, dy) || 1
  // Outward normal for CCW polygon in SVG coords (y inverted)
  return [mx - (dy / len) * offsetPx, my + (dx / len) * offsetPx]
}

function arcSegmentPath(center: Pt, radius: number, startDeg: number, endDeg: number, vp: GeoViewport): string {
  const steps = 20
  const parts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const a = ((startDeg + ((endDeg - startDeg) * i) / steps) * Math.PI) / 180
    const [sx, sy] = vp.toSvg([center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius])
    parts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`)
  }
  return parts.join(' ')
}

function raySegment(origin: Pt, angleDeg: number, length: number): [Pt, Pt] {
  const r = (angleDeg * Math.PI) / 180
  return [origin, [origin[0] + Math.cos(r) * length, origin[1] + Math.sin(r) * length]]
}

function HelperSegment({
  line, from, to, vp, showRightAngleAt,
}: {
  line: HelperLine; from: Pt; to: Pt; vp: GeoViewport; showRightAngleAt?: [Pt, Pt]
}) {
  if (!line.show) return null
  const { color, dasharray, strokeWidth } = mapHelperStroke(line.style)
  const sf = vp.toSvg(from)
  const st = vp.toSvg(to)
  const mx = (sf[0] + st[0]) / 2
  const my = (sf[1] + st[1]) / 2
  const lbl = line.show_label ? formatGeoLabel(line.label) : ''
  return (
    <g>
      <line x1={sf[0]} y1={sf[1]} x2={st[0]} y2={st[1]} stroke={color} strokeWidth={strokeWidth} strokeDasharray={dasharray} />
      {line.show_right_angle && showRightAngleAt && (
        <path d={rightAnglePath(to, showRightAngleAt[0], showRightAngleAt[1], 8, vp)} fill="none" stroke={color} strokeWidth={1} />
      )}
      {lbl && (
        <text x={mx + 4} y={my - 4} fontSize={10} fill={color} fontStyle="italic">{lbl}</text>
      )}
    </g>
  )
}

export const GeoLivePreview = ({ cfg, extraOverlay }: GeoLivePreviewProps) => {
  const outcome = useMemo(() => solveGeometry(cfg), [cfg])
  const rotDeg = cfg.construction.rotation || 0
  const isTri = cfg.shape === 'Triangle'
  const el = cfg.elements
  const st = cfg.style

  const scene = useMemo(() => {
    if (!outcome.ok) return null
    const res = outcome.result
    const rot = (p: Pt) => rotatePoint(p, rotDeg)
    const rA = rot(res.coords.A)
    const rB = rot(res.coords.B)
    const rC = rot(res.coords.C)
    const rD = res.coords.D ? rot(res.coords.D) : undefined
    const boundsPts: Pt[] = rD ? [rA, rB, rC, rD] : [rA, rB, rC]

    const pythSquares = isTri && el.others.pythagoras_squares
      ? computePythagorasSquares(res, el.measurements.show_sides)
      : []
    for (const sq of pythSquares) {
      for (const c of sq.corners) boundsPts.push(rot(c))
    }

    const circum = isTri ? computeCircumcircle(res.coords.A, res.coords.B, res.coords.C) : null
    if (isTri && el.others.circumcircle && circum) {
      const rc = rot(circum.center)
      boundsPts.push([rc[0] - circum.radius, rc[1] - circum.radius], [rc[0] + circum.radius, rc[1] + circum.radius])
    }

    const incircle = isTri && el.others.incircle
      ? computeIncircle(res.coords.A, res.coords.B, res.coords.C, res.sides, res.area)
      : null

    const thalesCenter = midpoint(res.coords.A, res.coords.B)
    const thalesR = res.sides.c / 2
    if (isTri && el.others.thales_circle) {
      const rt = rot(thalesCenter)
      boundsPts.push([rt[0] - thalesR, rt[1] - thalesR], [rt[0] + thalesR, rt[1] + thalesR])
    }

    // Build viewport using simple bounding calculation
    const xs = boundsPts.map(p => p[0])
    const ys = boundsPts.map(p => p[1])
    const minX = Math.min(...xs), maxX = Math.max(...xs)
    const minY = Math.min(...ys), maxY = Math.max(...ys)
    const padUnits = Math.max(0.5, Math.max(maxX - minX, maxY - minY) * 0.1)
    const xmin = minX - padUnits, xmax = maxX + padUnits
    const ymin = minY - padUnits, ymax = maxY + padUnits
    const spanX = Math.max(0.1, xmax - xmin)
    const spanY = Math.max(0.1, ymax - ymin)
    const marginPx = 38
    const scale = Math.min((SVG_W - marginPx * 2) / spanX, (SVG_H - marginPx * 2) / spanY)
    const ox = (SVG_W - spanX * scale) / 2
    const oy = (SVG_H - spanY * scale) / 2
    const vp: GeoViewport = {
      xmin, xmax, ymin, ymax, scale,
      toSvg: ([x, y]) => [ox + (x - xmin) * scale, oy + (ymax - y) * scale],
    }

    return { res, rot, rA, rB, rC, rD, pythSquares, circum, incircle, thalesCenter, thalesR, vp }
  }, [outcome, rotDeg, isTri, el])

  if (!outcome.ok || !scene) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-6 text-center text-amber-200 min-h-[360px]">
        <AlertTriangle size={28} className="text-amber-400" />
        <p className="text-sm font-semibold">Ungültige Geometrie</p>
        <p className="text-xs opacity-90">{!outcome.ok ? outcome.error : 'Unbekannter Fehler.'}</p>
      </div>
    )
  }

  const { res, rot, rA, rB, rC, rD, pythSquares, circum, incircle, thalesCenter, thalesR, vp } = scene
  const strokeColor = resolveTikzColor(st.stroke_color, '#1e293b')
  const fillColor = resolveTikzColor(st.fill_color, '#e67e22')
  const strokeW = mapTikzLineWidth(st.line_width)
  const polyPts = (rD ? [rA, rB, rC, rD] : [rA, rB, rC]).map(p => vp.toSvg(p).join(',')).join(' ')
  const hideFullBody = isTri && cfg.construction.step > 0

  const gridXs: number[] = []
  const gridYs: number[] = []
  if (isTri && el.others.grid) {
    for (let x = Math.ceil(vp.xmin); x <= Math.floor(vp.xmax); x++) gridXs.push(x)
    for (let y = Math.ceil(vp.ymin); y <= Math.floor(vp.ymax); y++) gridYs.push(y)
  }

  const angles = el.angles
  const ma = el.measurements.show_angles
  const ms = el.measurements.show_sides
  const angleDefs: Array<{ key: 'alpha' | 'beta' | 'gamma' | 'delta'; v: Pt; p1: Pt; p2: Pt; deg: number }> = rD
    ? [
        { key: 'alpha', v: rA, p1: rB, p2: rD, deg: res.angles.alpha },
        { key: 'beta', v: rB, p1: rC, p2: rA, deg: res.angles.beta },
        { key: 'gamma', v: rC, p1: rD, p2: rB, deg: res.angles.gamma },
        { key: 'delta', v: rD, p1: rA, p2: rC, deg: res.angles.delta ?? 0 },
      ]
    : [
        { key: 'alpha', v: rA, p1: rB, p2: rC, deg: res.angles.alpha },
        { key: 'beta', v: rB, p1: rC, p2: rA, deg: res.angles.beta },
        { key: 'gamma', v: rC, p1: rA, p2: rB, deg: res.angles.gamma },
      ]

  const thalesArcD = (() => {
    const start = vp.toSvg(rot([res.coords.B[0], res.coords.B[1]]))
    const end = vp.toSvg(rot([res.coords.A[0], res.coords.A[1]]))
    const rPx = thalesR * vp.scale
    return `M ${start[0]} ${start[1]} A ${rPx} ${rPx} 0 0 0 ${end[0]} ${end[1]}`
  })()

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3 shadow-inner">
      <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} className="w-full h-auto max-h-[540px] select-none" role="img" aria-label="Geometrie Live-Vorschau">
        {/* Grid */}
        {gridXs.map(x => {
          const [sx] = vp.toSvg([x, 0])
          return <line key={`gx-${x}`} x1={sx} y1={0} x2={sx} y2={SVG_H} stroke="#e2e8f0" strokeWidth={1} />
        })}
        {gridYs.map(y => {
          const [, sy] = vp.toSvg([0, y])
          return <line key={`gy-${y}`} x1={0} y1={sy} x2={SVG_W} y2={sy} stroke="#e2e8f0" strokeWidth={1} />
        })}

        {!hideFullBody && (
          <>
            {/* Pythagoras squares */}
            {pythSquares.map(sq => {
              const pts = sq.corners.map(c => vp.toSvg(rot(c)).join(',')).join(' ')
              const [cx, cy] = vp.toSvg(rot(sq.center))
              const lbl = sq.showValue ? `${sq.name}² = ${(sq.value ** 2).toFixed(1)} cm²` : `${sq.name}²`
              return (
                <g key={`sq-${sq.name}`}>
                  <polygon points={pts} fill={sq.fill} fillOpacity={0.45} stroke={sq.stroke} strokeWidth={1.3} />
                  <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={600} fill={sq.stroke}>{lbl}</text>
                </g>
              )
            })}

            {/* Angle arcs */}
            {angles.show_arcs && angleDefs.map(({ key, v, p1, p2, deg }) => {
              const col = resolveTikzColor(angles.colors[key], '#F1C40F')
              const rPx = Math.max(10, Math.min(48, (angles.radii[key] || 7) * 3.1))
              const { d, labelPt } = angleSectorPath(v, p1, p2, rPx, vp)
              const txt = formatAngleText(angles.labels[key], deg, angles.show_labels, ma[key])
              return (
                <g key={key}>
                  <path d={d} fill={col} fillOpacity={angles.opacities[key] ?? 0.2} stroke={col} strokeWidth={1.2} />
                  {txt && <text x={labelPt[0]} y={labelPt[1]} textAnchor="middle" dominantBaseline="central" fontSize={10} fill="#1e293b">{txt}</text>}
                </g>
              )
            })}
            {isTri && angles.show_arcs && cfg.construction.mode === 'Right' && (
              <path d={rightAnglePath(rC, rB, rA, 12, vp)} fill="none" stroke={strokeColor} strokeWidth={1.2} />
            )}

            {/* Main polygon */}
            <polygon points={polyPts} fill={fillColor} fillOpacity={st.fill_opacity} stroke={strokeColor} strokeWidth={strokeW} strokeLinejoin="round" />

            {/* Side length & trig labels (triangle & quad) */}
            {(() => {
              const trig = isTri ? (el.others.trig_labels ?? 'none') : 'none'
              const roles: Record<'a' | 'b' | 'c' | 'd', string> = trig === 'alpha'
                ? { a: 'Gegenkathete', b: 'Ankathete', c: 'Hypotenuse', d: '' }
                : trig === 'beta'
                  ? { a: 'Ankathete', b: 'Gegenkathete', c: 'Hypotenuse', d: '' }
                  : { a: '', b: '', c: '', d: '' }
              const fmtEdge = (key: 'a' | 'b' | 'c' | 'd', len: number, show: boolean) => {
                const role = roles[key]
                if (role && show) return `${role} (${key} = ${len.toFixed(1)} cm)`
                if (role) return role
                return show ? `${key} = ${len.toFixed(1)} cm` : ''
              }
              const edges: Array<{ key: 'a' | 'b' | 'c' | 'd'; p: Pt; q: Pt; len: number; show: boolean }> = rD
                ? [
                    { key: 'a', p: rA, q: rB, len: res.sides.a, show: ms.a },
                    { key: 'b', p: rB, q: rC, len: res.sides.b, show: ms.b },
                    { key: 'c', p: rC, q: rD, len: res.sides.c, show: ms.c },
                    { key: 'd', p: rD, q: rA, len: res.sides.d ?? distance(res.coords.D!, res.coords.A), show: ms.d },
                  ]
                : [
                    { key: 'a', p: rB, q: rC, len: res.sides.a, show: ms.a },
                    { key: 'b', p: rC, q: rA, len: res.sides.b, show: ms.b },
                    { key: 'c', p: rA, q: rB, len: res.sides.c, show: ms.c },
                  ]
              return edges.map(e => {
                const txt = fmtEdge(e.key, e.len, e.show)
                if (!txt) return null
                const [lx, ly] = sideLabelPos(e.p, e.q, 15, vp)
                return <text key={`side-${e.key}`} x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={500} fill="#0f172a">{txt}</text>
              })
            })()}

            {/* Special lines */}
            {isTri ? (
              <>
                <HelperSegment line={el.heights.hc} from={rC} to={rot(projectOntoLine(res.coords.C, res.coords.A, res.coords.B))} vp={vp} showRightAngleAt={[rC, rB]} />
                <HelperSegment line={el.heights.ha} from={rA} to={rot(projectOntoLine(res.coords.A, res.coords.B, res.coords.C))} vp={vp} showRightAngleAt={[rA, rC]} />
                <HelperSegment line={el.heights.hb} from={rB} to={rot(projectOntoLine(res.coords.B, res.coords.A, res.coords.C))} vp={vp} showRightAngleAt={[rB, rC]} />
                <HelperSegment line={el.medians.sc} from={rC} to={midpoint(rA, rB)} vp={vp} />
                <HelperSegment line={el.medians.sa} from={rA} to={midpoint(rB, rC)} vp={vp} />
                <HelperSegment line={el.medians.sb} from={rB} to={midpoint(rA, rC)} vp={vp} />
                <HelperSegment line={el.angle_bisectors.wa} from={rA} to={rot(computeAngleBisectorFoot(res.sides.b, res.coords.B, res.sides.c, res.coords.C))} vp={vp} />
                <HelperSegment line={el.angle_bisectors.wb} from={rB} to={rot(computeAngleBisectorFoot(res.sides.a, res.coords.A, res.sides.c, res.coords.C))} vp={vp} />
                <HelperSegment line={el.angle_bisectors.wc} from={rC} to={rot(computeAngleBisectorFoot(res.sides.a, res.coords.A, res.sides.b, res.coords.B))} vp={vp} />
                {circum && (
                  <>
                    <HelperSegment line={el.perpendicular_bisectors.ma} from={midpoint(rB, rC)} to={rot(circum.center)} vp={vp} />
                    <HelperSegment line={el.perpendicular_bisectors.mb} from={midpoint(rA, rC)} to={rot(circum.center)} vp={vp} />
                    <HelperSegment line={el.perpendicular_bisectors.mc} from={midpoint(rA, rB)} to={rot(circum.center)} vp={vp} />
                  </>
                )}
              </>
            ) : (
              <HelperSegment line={el.heights.hc} from={rC} to={rot(projectOntoLine(res.coords.C, res.coords.A, res.coords.B))} vp={vp} showRightAngleAt={[rC, rB]} />
            )}

            {/* Circles */}
            {isTri && el.others.incircle && incircle && (() => {
              const [cx, cy] = vp.toSvg(rot(incircle.center))
              return (
                <g>
                  <circle cx={cx} cy={cy} r={incircle.radius * vp.scale} fill="none" stroke="#2563eb" strokeWidth={1.3} strokeDasharray="5 4" />
                  <circle cx={cx} cy={cy} r={2.5} fill="#2563eb" />
                </g>
              )
            })()}
            {isTri && el.others.circumcircle && circum && (() => {
              const [cx, cy] = vp.toSvg(rot(circum.center))
              return (
                <g>
                  <circle cx={cx} cy={cy} r={circum.radius * vp.scale} fill="none" stroke="#dc2626" strokeWidth={1.3} strokeDasharray="5 4" />
                  <circle cx={cx} cy={cy} r={2.5} fill="#dc2626" />
                </g>
              )
            })()}
            {isTri && el.others.thales_circle && (() => {
              const [mx, my] = vp.toSvg(rot(thalesCenter))
              return (
                <g>
                  <path d={thalesArcD} fill="none" stroke="#0f766e" strokeWidth={1.5} strokeDasharray="6 4" />
                  <circle cx={mx} cy={my} r={2.8} fill="#0f766e" />
                  <text x={mx} y={my + 13} textAnchor="middle" fontSize={10} fill="#0f766e" fontWeight={600}>M</text>
                </g>
              )
            })()}

            {/* Points */}
            {el.points.show && (
              (rD
                ? [
                    { p: rA, l: el.points.labels.A, dx: -10, dy: 12 },
                    { p: rB, l: el.points.labels.B, dx: 10, dy: 12 },
                    { p: rC, l: el.points.labels.C, dx: 10, dy: -10 },
                    { p: rD, l: el.points.labels.D, dx: -10, dy: -10 },
                  ]
                : [
                    { p: rA, l: el.points.labels.A, dx: -10, dy: 12 },
                    { p: rB, l: el.points.labels.B, dx: 10, dy: 12 },
                    { p: rC, l: el.points.labels.C, dx: 0, dy: -11 },
                  ]
              ).map(({ p, l, dx, dy }, i) => {
                const [sx, sy] = vp.toSvg(p)
                return (
                  <g key={i}>
                    <circle cx={sx} cy={sy} r={3} fill="#0f172a" />
                    <text x={sx + dx} y={sy + dy} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={600} fill="#0f172a">{formatGeoLabel(l)}</text>
                  </g>
                )
              })
            )}
          </>
        )}

        {hideFullBody && (() => {
          const step = cfg.construction.step
          const mode = cfg.construction.mode
          const { A, B, C } = res.coords
          const angAC = (Math.atan2(C[1] - A[1], C[0] - A[0]) * 180) / Math.PI + rotDeg
          const angBC = (Math.atan2(C[1] - B[1], C[0] - B[0]) * 180) / Math.PI + rotDeg
          const sA = vp.toSvg(rA)
          const sB = vp.toSvg(rB)
          const sC = vp.toSvg(rC)
          const rayA = raySegment(rA, res.angles.alpha + rotDeg, res.sides.b + 1)
          const rayB = raySegment(rB, 180 - res.angles.beta + rotDeg, res.sides.a + 1)
          const lblA = formatGeoLabel(el.points.labels.A)
          const lblB = formatGeoLabel(el.points.labels.B)
          const lblC = formatGeoLabel(el.points.labels.C)
          const showC = step >= 4 || (mode === 'SWS' && step >= 3)
          return (
            <g>
              {step >= 4 && <polygon points={polyPts} fill={fillColor} fillOpacity={st.fill_opacity} stroke={strokeColor} strokeWidth={strokeW} strokeLinejoin="round" />}
              {step >= 1 && (
                <>
                  <line x1={sA[0]} y1={sA[1]} x2={sB[0]} y2={sB[1]} stroke={strokeColor} strokeWidth={strokeW} />
                  <circle cx={sA[0]} cy={sA[1]} r={3} fill="#0f172a" />
                  <text x={sA[0] - 10} y={sA[1] + 12} textAnchor="middle" fontSize={12} fontWeight={600} fill="#0f172a">{lblA}</text>
                  <circle cx={sB[0]} cy={sB[1]} r={3} fill="#0f172a" />
                  <text x={sB[0] + 10} y={sB[1] + 12} textAnchor="middle" fontSize={12} fontWeight={600} fill="#0f172a">{lblB}</text>
                </>
              )}
              {mode === 'SSS' && step >= 2 && <path d={arcSegmentPath(rA, res.sides.b, angAC - 20, angAC + 20, vp)} fill="none" stroke="#64748b" strokeWidth={1.3} strokeDasharray="5 4" />}
              {mode === 'SSS' && step >= 3 && <path d={arcSegmentPath(rB, res.sides.a, angBC - 20, angBC + 20, vp)} fill="none" stroke="#64748b" strokeWidth={1.3} strokeDasharray="5 4" />}
              {(mode === 'SWS' || mode === 'WSW') && step >= 2 && (
                <line x1={sA[0]} y1={sA[1]} x2={vp.toSvg(rayA[1])[0]} y2={vp.toSvg(rayA[1])[1]} stroke="#64748b" strokeWidth={1.3} strokeDasharray="5 4" />
              )}
              {mode === 'SWS' && step >= 3 && <line x1={sA[0]} y1={sA[1]} x2={sC[0]} y2={sC[1]} stroke={strokeColor} strokeWidth={strokeW} />}
              {mode === 'WSW' && step >= 3 && (
                <line x1={sB[0]} y1={sB[1]} x2={vp.toSvg(rayB[1])[0]} y2={vp.toSvg(rayB[1])[1]} stroke="#64748b" strokeWidth={1.3} strokeDasharray="5 4" />
              )}
              {mode === 'Right' && step >= 2 && <path d={thalesArcD} fill="none" stroke="#64748b" strokeWidth={1.3} strokeDasharray="5 4" />}
              {mode === 'Right' && step >= 3 && (cfg.construction.right_mode === 'thales'
                ? <line x1={sA[0]} y1={sA[1]} x2={vp.toSvg(rayA[1])[0]} y2={vp.toSvg(rayA[1])[1]} stroke="#64748b" strokeWidth={1.3} strokeDasharray="5 4" />
                : <path d={arcSegmentPath(rB, res.sides.a, angBC - 20, angBC + 20, vp)} fill="none" stroke="#64748b" strokeWidth={1.3} strokeDasharray="5 4" />
              )}
              {mode === 'Right' && step >= 4 && <path d={rightAnglePath(rC, rB, rA, 12, vp)} fill="none" stroke={strokeColor} strokeWidth={1.2} />}
              {showC && (
                <>
                  <circle cx={sC[0]} cy={sC[1]} r={3} fill="#0f172a" />
                  <text x={sC[0]} y={sC[1] - 11} textAnchor="middle" fontSize={12} fontWeight={600} fill="#0f172a">{lblC}</text>
                </>
              )}
            </g>
          )
        })()}

        {extraOverlay?.({ result: res, vp, rot })}
      </svg>
      <p className="text-[11px] text-center text-muted">
        Schematische Live-Vorschau (ohne XeLaTeX). Für exakten Mathesatz und Export auf <strong>LaTeX</strong> bzw. <strong>Kompilieren</strong> wechseln.
      </p>
    </div>
  )
}
