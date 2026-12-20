// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useMemo } from 'react'
import type { AnchorConfig, FlaschenzugConfig, PulleyConfig, RopeConfig, RopeSegmentConfig } from '../../../typesFlasche'
import { type ContextMenuState, getElementNameMap } from '../types'
import {
  removeAnchor as removeAnchorFromCfg,
  removePulley as removePulleyFromCfg,
  removeRope as removeRopeFromCfg,
  removeRopeSegment as removeRopeSegmentFromCfg,
  updateAnchor as updateAnchorInCfg,
  updatePulley as updatePulleyInCfg,
  updateRope as updateRopeInCfg,
  updateRopeSegmentSide as updateRopeSegmentSideInCfg,
} from '../utils/mutations'
import { PulleyContextMenu } from './contextMenus/PulleyContextMenu'
import { AnchorContextMenu } from './contextMenus/AnchorContextMenu'
import { RopeContextMenu } from './contextMenus/RopeContextMenu'

export interface CanvasContextMenuProps {
  state: ContextMenuState
  onClose: () => void
  cfg: FlaschenzugConfig
  setCfg: React.Dispatch<React.SetStateAction<FlaschenzugConfig>>
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  state,
  onClose,
  cfg,
  setCfg,
}) => {
  const elementNames = useMemo(() => getElementNameMap(cfg), [cfg])

  const updatePulley = (id: string, updates: Partial<PulleyConfig>) => {
    setCfg(c => updatePulleyInCfg(c, id, updates))
  }

  const removePulley = (id: string) => {
    setCfg(c => removePulleyFromCfg(c, id))
    onClose()
  }

  const updateAnchor = (id: string, updates: Partial<AnchorConfig>) => {
    setCfg(c => updateAnchorInCfg(c, id, updates))
  }

  const removeAnchor = (id: string) => {
    setCfg(c => removeAnchorFromCfg(c, id))
    onClose()
  }

  const updateRopeSegmentSide = (ropeId: string, segmentIdx: number, side: RopeSegmentConfig['side']) => {
    setCfg(c => updateRopeSegmentSideInCfg(c, ropeId, segmentIdx, side))
  }

  const removeRopeSegment = (ropeId: string, segmentIdx: number) => {
    setCfg(c => removeRopeSegmentFromCfg(c, ropeId, segmentIdx))
    onClose()
  }

  const updateRope = (ropeId: string, updates: Partial<RopeConfig>) => {
    setCfg(c => updateRopeInCfg(c, ropeId, updates))
  }

  const removeRope = (ropeId: string) => {
    setCfg(c => removeRopeFromCfg(c, ropeId))
    onClose()
  }

  return (
    <div
      className="absolute z-30 w-60 rounded-xl border border-line bg-panel p-3 shadow-2xl space-y-2.5 max-h-[380px] overflow-y-auto animate-in fade-in zoom-in-95 duration-100"
      style={{ left: state.x, top: state.y }}
      onPointerDown={e => e.stopPropagation()}
    >
      <div className="px-1 py-0.5 text-[11px] font-bold text-muted border-b border-line/60 pb-1.5 truncate">
        {state.title}
      </div>

      {state.type === 'pulley' && (() => {
        const p = cfg.pulleys.find(x => x.id === state.targetId)
        if (!p) return null
        return <PulleyContextMenu pulley={p} onUpdate={updatePulley} onRemove={removePulley} />
      })()}

      {state.type === 'anchor' && (() => {
        const a = cfg.anchors.find(x => x.id === state.targetId)
        if (!a) return null
        return <AnchorContextMenu anchor={a} onUpdate={updateAnchor} onRemove={removeAnchor} />
      })()}

      {state.type === 'rope_segment' && (() => {
        const rope = cfg.ropes.find(r => r.id === state.targetId)
        if (!rope) return null
        return (
          <RopeContextMenu
            rope={rope}
            segmentIndex={state.segmentIndex}
            elementNames={elementNames}
            onUpdateSegmentSide={updateRopeSegmentSide}
            onRemoveSegment={removeRopeSegment}
            onUpdateRope={updateRope}
            onRemoveRope={removeRope}
          />
        )
      })()}
    </div>
  )
}
