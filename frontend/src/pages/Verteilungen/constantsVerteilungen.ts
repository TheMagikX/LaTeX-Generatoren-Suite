// SPDX-License-Identifier: AGPL-3.0-or-later

import { deepMergeConfig } from '../../utils/deepMergeConfig'
import type { VerteilungenConfig } from './typesVerteilungen'

export const DEFAULT_CONFIG: VerteilungenConfig = {
  font_family: 'Lato',
  distribution_type: 'binomial',
  output_mode: 'solution',
  binomial: {
    n: 20,
    p: 0.4,
  },
  normal: {
    mu: 0,
    sigma: 1,
  },
  normal_overlay: {
    enabled: false,
    color: '#ef4444',
    line_width: 'very thick',
    line_style: 'solid',
    samples: 200,
  },
  highlight: {
    mode: 'interval',
    a: 6,
    b: 10,
    sigma_k: 1,
    continuity_correction: false,
    show_normal_overlay_area: false,
    color: '#2563eb',
    fill_opacity: 55,
    fill_pattern: 'solid',
    show_boundary_lines: false,
    show_probability_label: true,
    probability_decimals: 4,
    probability_as_percent: false,
    show_alpha_label: false,
    alpha_label_text: '',
    alpha_label_pos: 'above',
  },
  annotations: {
    show_bar_values: false,
    bar_value_decimals: 3,
    bar_value_min_threshold: 0.005,
    show_mu_line: false,
    show_sigma_lines: false,
    sigma_lines_count: 2,
    show_legend: false,
    legend_pos: 'north east',
  },
  task_visibility: {
    hide_highlight: true,
    hide_values: true,
    hide_critical_labels: true,
    hide_mu_sigma: false,
  },
  x_axis: {
    min: null,
    max: null,
    step: null,
    label: '',
    show_grid: true,
    grid_style: 'major',
    tick_mode: 'Automatisch',
    tick_list: '',
    majorticklabels: true,
    ticks_show: true,
  },
  y_axis: {
    min: null,
    max: null,
    step: null,
    label: '',
    show_grid: true,
    grid_style: 'major',
    tick_mode: 'Automatisch',
    tick_list: '',
    majorticklabels: true,
    ticks_show: true,
  },
  style: {
    bar_color: '#2563eb',
    bar_fill_opacity: 20,
    bar_width_ratio: 1.0,
    curve_color: '#2563eb',
    curve_line_width: 'very thick',
    curve_line_style: 'solid',
    curve_samples: 200,
    width_cm: 13.0,
    height_cm: 7.5,
    font_size: 'normalsize',
  },
  title_opts: {
    show: false,
    text: '',
    color: '#1e293b',
    font_size: '\\large',
    font_weight: 'bold',
    align: 'center',
    custom_style: '',
  },
}

export function normalizeVerteilungenConfig(raw: unknown): VerteilungenConfig {
  return deepMergeConfig(DEFAULT_CONFIG, raw)
}
