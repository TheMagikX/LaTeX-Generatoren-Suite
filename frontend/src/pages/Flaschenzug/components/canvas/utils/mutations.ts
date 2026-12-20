// SPDX-License-Identifier: AGPL-3.0-or-later

import type {
  AnchorConfig,
  FlaschenzugConfig,
  ManualMountConfig,
  MassConfig,
  PulleyConfig,
  RopeConfig,
  RopeSegmentConfig,
} from '../../../typesFlasche'

const cascadeRename = (
  cfg: FlaschenzugConfig,
  oldName: string,
  newName: string,
): Pick<FlaschenzugConfig, 'ropes' | 'masses' | 'forces'> => ({
  ropes: cfg.ropes.map(r => ({
    ...r,
    path: r.path.map(seg => (seg.name === oldName ? { ...seg, name: newName } : seg)),
  })),
  masses: cfg.masses.map(m => (m.ref === oldName ? { ...m, ref: newName } : m)),
  forces: cfg.forces.map(f => (f.ref_name === oldName ? { ...f, ref_name: newName } : f)),
})

const cascadeDeleteByName = (
  cfg: FlaschenzugConfig,
  name: string,
): Pick<FlaschenzugConfig, 'ropes' | 'masses' | 'forces'> => ({
  ropes: cfg.ropes.map(r => ({
    ...r,
    path: r.path.filter(seg => seg.name !== name),
  })),
  masses: name ? cfg.masses.filter(m => m.ref !== name) : cfg.masses,
  forces: name ? cfg.forces.filter(f => f.ref_name !== name) : cfg.forces,
})

export const updatePulley = (
  cfg: FlaschenzugConfig,
  id: string,
  updates: Partial<PulleyConfig>,
): FlaschenzugConfig => {
  const oldPulley = cfg.pulleys.find(p => p.id === id)
  if (!oldPulley) return cfg
  const pulleys = cfg.pulleys.map(p => (p.id === id ? { ...p, ...updates } : p))

  if (updates.name !== undefined && oldPulley.name !== updates.name) {
    return {
      ...cfg,
      pulleys,
      ...cascadeRename(cfg, oldPulley.name, updates.name),
    }
  }

  return { ...cfg, pulleys }
}

export const removePulley = (cfg: FlaschenzugConfig, id: string): FlaschenzugConfig => {
  const pulley = cfg.pulleys.find(x => x.id === id)
  if (!pulley) return cfg
  return {
    ...cfg,
    pulleys: cfg.pulleys.filter(x => x.id !== id),
    ...cascadeDeleteByName(cfg, pulley.name),
  }
}

export const updateAnchor = (
  cfg: FlaschenzugConfig,
  id: string,
  updates: Partial<AnchorConfig>,
): FlaschenzugConfig => {
  const oldAnchor = cfg.anchors.find(a => a.id === id)
  if (!oldAnchor) return cfg
  const anchors = cfg.anchors.map(a => (a.id === id ? { ...a, ...updates } : a))

  if (updates.name !== undefined && oldAnchor.name !== updates.name) {
    return {
      ...cfg,
      anchors,
      ...cascadeRename(cfg, oldAnchor.name, updates.name),
    }
  }

  return { ...cfg, anchors }
}

export const removeAnchor = (cfg: FlaschenzugConfig, id: string): FlaschenzugConfig => {
  const anchor = cfg.anchors.find(x => x.id === id)
  if (!anchor) return cfg
  return {
    ...cfg,
    anchors: cfg.anchors.filter(x => x.id !== id),
    ...cascadeDeleteByName(cfg, anchor.name),
  }
}

export const updateRopeSegmentSide = (
  cfg: FlaschenzugConfig,
  ropeId: string,
  segmentIdx: number,
  side: RopeSegmentConfig['side'],
): FlaschenzugConfig => ({
  ...cfg,
  ropes: cfg.ropes.map(r =>
    r.id === ropeId
      ? {
          ...r,
          path: r.path.map((seg, idx) => (idx === segmentIdx ? { ...seg, side } : seg)),
        }
      : r,
  ),
})

/**
 * Kippt die Umlaufrichtung eines Seilsegments um.
 * Da `none` im Backend wie `cw` behandelt wird, kippt `none` auf `ccw`.
 */
export const toggleRopeSegmentSide = (
  cfg: FlaschenzugConfig,
  ropeId: string,
  segmentIdx: number,
): FlaschenzugConfig => {
  const rope = cfg.ropes.find(r => r.id === ropeId)
  const segment = rope?.path[segmentIdx]
  if (!segment) return cfg
  const nextSide: RopeSegmentConfig['side'] = segment.side === 'ccw' ? 'cw' : 'ccw'
  return updateRopeSegmentSide(cfg, ropeId, segmentIdx, nextSide)
}

export const removeRopeSegment = (
  cfg: FlaschenzugConfig,
  ropeId: string,
  segmentIdx: number,
): FlaschenzugConfig => ({
  ...cfg,
  ropes: cfg.ropes.map(r =>
    r.id === ropeId
      ? {
          ...r,
          path: r.path.filter((_, idx) => idx !== segmentIdx),
        }
      : r,
  ),
})

export const updateRope = (
  cfg: FlaschenzugConfig,
  ropeId: string,
  updates: Partial<RopeConfig>,
): FlaschenzugConfig => ({
  ...cfg,
  ropes: cfg.ropes.map(r => (r.id === ropeId ? { ...r, ...updates } : r)),
})

export const removeRope = (cfg: FlaschenzugConfig, ropeId: string): FlaschenzugConfig => ({
  ...cfg,
  ropes: cfg.ropes.filter(r => r.id !== ropeId),
})

export const updateMass = (
  cfg: FlaschenzugConfig,
  id: string,
  updates: Partial<MassConfig>,
): FlaschenzugConfig => {
  const targetIsAnchor =
    updates.ref !== undefined && cfg.anchors.some(a => a.name === updates.ref)
  const normalizedUpdates: Partial<MassConfig> = targetIsAnchor
    ? { ...updates, relation: 'Mitte' }
    : updates
  return {
    ...cfg,
    masses: cfg.masses.map(m => (m.id === id ? { ...m, ...normalizedUpdates } : m)),
  }
}

export const removeMass = (cfg: FlaschenzugConfig, id: string): FlaschenzugConfig => ({
  ...cfg,
  masses: cfg.masses.filter(m => m.id !== id),
})

export const updateManualMount = (
  cfg: FlaschenzugConfig,
  id: string,
  updates: Partial<ManualMountConfig>,
): FlaschenzugConfig => ({
  ...cfg,
  manual_mounts: cfg.manual_mounts.map(hm => (hm.id === id ? { ...hm, ...updates } : hm)),
})

export const removeManualMount = (cfg: FlaschenzugConfig, id: string): FlaschenzugConfig => ({
  ...cfg,
  manual_mounts: cfg.manual_mounts.filter(hm => hm.id !== id),
})
