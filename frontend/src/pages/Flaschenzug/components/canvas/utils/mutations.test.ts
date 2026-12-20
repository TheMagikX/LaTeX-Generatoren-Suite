// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../../../constantsFlasche'
import type { FlaschenzugConfig } from '../../../typesFlasche'
import {
  removeAnchor,
  removeManualMount,
  removeMass,
  removePulley,
  toggleRopeSegmentSide,
  updateAnchor,
  updateManualMount,
  updateMass,
  updatePulley,
} from './mutations'

const createFixture = (): FlaschenzugConfig => ({
  ...DEFAULT_CONFIG,
  pulleys: [
    {
      id: 'p1',
      name: 'R1',
      x: 0,
      y: 2,
      radius: 0.5,
      label: '',
      label_pos: 'above right',
      mount: 'Keine',
      mount_angle: 90,
      mount_length: 0.5,
    },
  ],
  anchors: [
    { id: 'a1', name: 'A1', x: 0, y: 4, label: '', shape: 'Kreis', size: 2 },
  ],
  ropes: [
    {
      id: 'r1',
      name: 'Seil 1',
      style: 'plain',
      color: 'black',
      width: 1,
      path: [
        { name: 'A1', side: 'none' },
        { name: 'R1', side: 'cw' },
      ],
    },
  ],
  masses: [
    { id: 'm1', ref: 'R1', name: 'M1', length: 1, width: 0.8, height: 0.6, label: '', relation: 'Links' },
  ],
  forces: [
    { id: 'f1', ref_type: 'pulley', ref_name: 'R1', magnitude: 1, angle: -90, label: 'F', color: 'red' },
    { id: 'f2', ref_type: 'anchor', ref_name: 'A1', magnitude: 1, angle: 90, label: 'FA', color: 'blue' },
  ],
  manual_mounts: [
    { id: 'hm1', x1: 0, y1: 0, x2: 1, y2: 0, type: 'Einseitig' },
  ],
})

describe('canvas mutations', () => {
  it('aktualisiert Referenzen kaskadierend beim Umbenennen von Rolle und Anker', () => {
    const initial = createFixture()
    const renamedPulley = updatePulley(initial, 'p1', { name: 'R_neu' })

    expect(renamedPulley.pulleys[0].name).toBe('R_neu')
    expect(renamedPulley.ropes[0].path[1].name).toBe('R_neu')
    expect(renamedPulley.masses[0].ref).toBe('R_neu')
    expect(renamedPulley.forces[0].ref_name).toBe('R_neu')
    // Ursprung blieb unverändert
    expect(initial.pulleys[0].name).toBe('R1')

    const renamedAnchor = updateAnchor(renamedPulley, 'a1', { name: 'A_neu' })
    expect(renamedAnchor.anchors[0].name).toBe('A_neu')
    expect(renamedAnchor.ropes[0].path[0].name).toBe('A_neu')
    expect(renamedAnchor.forces[1].ref_name).toBe('A_neu')
  })

  it('entfernt abhängige Pfade, Massen und Kräfte beim Löschen von Rolle und Anker', () => {
    const initial = createFixture()
    const afterPulley = removePulley(initial, 'p1')
    expect(afterPulley.pulleys).toHaveLength(0)
    expect(afterPulley.ropes[0].path.map(s => s.name)).toEqual(['A1'])
    expect(afterPulley.masses).toHaveLength(0)
    expect(afterPulley.forces.map(f => f.id)).toEqual(['f2'])

    const afterAnchor = removeAnchor(afterPulley, 'a1')
    expect(afterAnchor.anchors).toHaveLength(0)
    expect(afterAnchor.ropes[0].path).toHaveLength(0)
    expect(afterAnchor.forces).toHaveLength(0)
  })

  it('kippt Segment-Richtungen konsistent zwischen cw und ccw (none -> ccw)', () => {
    const initial = createFixture()
    const step1 = toggleRopeSegmentSide(initial, 'r1', 1)
    expect(step1.ropes[0].path[1].side).toBe('ccw')

    const step2 = toggleRopeSegmentSide(step1, 'r1', 1)
    expect(step2.ropes[0].path[1].side).toBe('cw')

    const fromNone = toggleRopeSegmentSide(initial, 'r1', 0)
    expect(fromNone.ropes[0].path[0].side).toBe('ccw')
  })

  it('setzt relation auf Mitte beim Umhängen einer Masse an einen Anker und verwaltet manuelle Halterungen', () => {
    const initial = createFixture()
    const moved = updateMass(initial, 'm1', { ref: 'A1' })
    expect(moved.masses[0].ref).toBe('A1')
    expect(moved.masses[0].relation).toBe('Mitte')

    const withoutMass = removeMass(moved, 'm1')
    expect(withoutMass.masses).toHaveLength(0)

    const updatedMount = updateManualMount(initial, 'hm1', { type: 'Zweiseitig' })
    expect(updatedMount.manual_mounts[0].type).toBe('Zweiseitig')
    expect(removeManualMount(updatedMount, 'hm1').manual_mounts).toHaveLength(0)
  })
})
