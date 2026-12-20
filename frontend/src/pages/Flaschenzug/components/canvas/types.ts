// SPDX-License-Identifier: AGPL-3.0-or-later

import type { FlaschenzugConfig, RopeSegmentConfig } from '../../typesFlasche'

export interface ContextMenuState {
  type: 'pulley' | 'anchor' | 'rope_segment'
  targetId: string
  segmentIndex?: number
  title: string
  x: number
  y: number
}

export type SelectedCanvasElement =
  | { kind: 'pulley'; id: string }
  | { kind: 'anchor'; id: string }
  | { kind: 'mass'; id: string }
  | { kind: 'manual_mount'; id: string }
  | { kind: 'rope_segment'; ropeId: string; segmentIndex: number }

export const PATH_SIDE_OPTIONS: RopeSegmentConfig['side'][] = ['cw', 'ccw', 'none']

export const SIDE_META: Record<
  RopeSegmentConfig['side'],
  { label: string; shortLabel: string; symbol: string }
> = {
  cw: { label: 'Im UZS (↻)', shortLabel: 'cw ↻', symbol: '↻' },
  ccw: { label: 'Gegen UZS (↺)', shortLabel: 'ccw ↺', symbol: '↺' },
  none: { label: 'Mitte', shortLabel: 'Mitte', symbol: '·' },
}

export const getElementNameMap = (cfg: FlaschenzugConfig) => {
  const names = new Map<string, { x: number; y: number; kind: 'pulley' | 'anchor' }>()
  cfg.pulleys.forEach(p => names.set(p.name, { x: p.x, y: p.y, kind: 'pulley' }))
  cfg.anchors.forEach(a => names.set(a.name, { x: a.x, y: a.y, kind: 'anchor' }))
  return names
}
