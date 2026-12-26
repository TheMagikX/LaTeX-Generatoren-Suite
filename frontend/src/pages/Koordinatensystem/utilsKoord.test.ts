// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it, beforeEach } from 'vitest'
import { DEFAULT_CONFIG } from './constantsKoord'
import { normalizeKoordConfig } from './utilsKoord'
import { renderHook } from '@testing-library/react'
import useGeneratorHistory from '../../hooks/useGeneratorHistory'
import type { Config } from './typesKoord'

describe('normalizeKoordConfig - axis label positioning', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('uses axis_end as DEFAULT_CONFIG for new diagrams', () => {
    expect(DEFAULT_CONFIG.axis_label_pos_mode).toBe('axis_end')
    expect(DEFAULT_CONFIG.xlabel_anchor).toBe('south east')
    expect(DEFAULT_CONFIG.xlabel_xshift).toBe(0)
    expect(DEFAULT_CONFIG.xlabel_yshift).toBe(3)
    expect(DEFAULT_CONFIG.ylabel_anchor).toBe('north west')
    expect(DEFAULT_CONFIG.ylabel_xshift).toBe(3)
    expect(DEFAULT_CONFIG.ylabel_yshift).toBe(0)
  })

  it('falls back to axis_description when loading a legacy preset without mode', () => {
    const legacy = {
      xmin: -2,
      xmax: 5,
      ymin: -1,
      ymax: 4,
      xlabel: '\\large $x$',
      ylabel: '\\large $y$',
    }
    const normalized = normalizeKoordConfig(legacy)
    expect(normalized.axis_label_pos_mode).toBe('axis_description')
  })

  it('falls back to axis_description for unknown or invalid mode values', () => {
    for (const badMode of ['legacy_unknown', '', null, 123, true]) {
      const normalized = normalizeKoordConfig({ axis_label_pos_mode: badMode })
      expect(normalized.axis_label_pos_mode).toBe('axis_description')
    }
  })

  it('preserves axis_end and custom modes when explicitly set', () => {
    expect(normalizeKoordConfig({ axis_label_pos_mode: 'axis_end' }).axis_label_pos_mode).toBe('axis_end')
    expect(normalizeKoordConfig({ axis_label_pos_mode: 'custom' }).axis_label_pos_mode).toBe('custom')
    expect(normalizeKoordConfig({ axis_label_pos_mode: 'axis_description' }).axis_label_pos_mode).toBe('axis_description')
  })

  it('normalizes anchors, shifts, decimal commas, background_sep, and custom styles safely', () => {
    const normalized = normalizeKoordConfig({
      axis_label_pos_mode: 'axis_end',
      xlabel_anchor: 'invalid_anchor',
      ylabel_anchor: 'EAST',
      xlabel_xshift: '1,5',
      xlabel_yshift: Number.NaN,
      ylabel_xshift: 1000,
      ylabel_yshift: true,
      xlabel_background_sep: null,
      ylabel_background_sep: '2,25',
      xlabel_custom_style: null,
      ylabel_custom_style: 42,
    })

    expect(normalized.xlabel_anchor).toBe('west')
    expect(normalized.ylabel_anchor).toBe('east')
    expect(normalized.xlabel_xshift).toBe(1.5)
    expect(normalized.xlabel_yshift).toBe(0)
    expect(normalized.ylabel_xshift).toBe(500)
    expect(normalized.ylabel_yshift).toBe(0)
    expect(normalized.xlabel_background_sep).toBe(1.5)
    expect(normalized.ylabel_background_sep).toBe(2.25)
    expect(normalized.xlabel_custom_style).toBe('')
    expect(normalized.ylabel_custom_style).toBe('')
  })

  it('synchronously normalizes legacy localStorage draft on initial render with empty undo stack', () => {
    localStorage.setItem(
      'ks-koordinatensystem',
      JSON.stringify({
        xmin: -3,
        xmax: 3,
        ymin: -2,
        ymax: 4,
        xlabel: '$x$',
        ylabel: '$y$',
      })
    )

    const { result } = renderHook(() =>
      useGeneratorHistory<Config>('ks-koordinatensystem', DEFAULT_CONFIG, {
        normalize: normalizeKoordConfig,
      })
    )

    const [config, , history] = result.current
    expect(config.axis_label_pos_mode).toBe('axis_description')
    expect(config.xmin).toBe(-3)
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(false)
  })
})
