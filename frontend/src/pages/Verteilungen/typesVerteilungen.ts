// SPDX-License-Identifier: AGPL-3.0-or-later

import type { TitleConfig } from '../Statistik/typesStatistik'

export type DistributionType = 'binomial' | 'normal'
export type OutputMode = 'solution' | 'task'
export type HighlightMode =
  | 'none'
  | 'interval'
  | 'left_tail'
  | 'right_tail'
  | 'two_sided_outer'
  | 'sigma_band'
  | 'single_value'
export type FillPattern = 'solid' | 'north east lines' | 'north west lines' | 'dots'
export type LegendPos = 'north east' | 'north west' | 'south east' | 'south west'

export interface BinomialParams {
  n: number
  p: number
}

export interface NormalParams {
  mu: number
  sigma: number
}

export interface NormalOverlayOptions {
  enabled: boolean
  color: string
  line_width: string
  line_style: string
  samples: number
}

export interface HighlightConfig {
  mode: HighlightMode
  a: number
  b: number
  sigma_k: number
  continuity_correction: boolean
  show_normal_overlay_area: boolean
  color: string
  fill_opacity: number
  fill_pattern: FillPattern
  show_boundary_lines: boolean
  show_probability_label: boolean
  probability_decimals: number
  probability_as_percent: boolean
  show_alpha_label: boolean
  alpha_label_text: string
  alpha_label_pos: 'above' | 'below'
}

export interface AnnotationConfig {
  show_bar_values: boolean
  bar_value_decimals: number
  bar_value_min_threshold: number
  show_mu_line: boolean
  show_sigma_lines: boolean
  sigma_lines_count: number
  show_legend: boolean
  legend_pos: LegendPos
}

export interface TaskVisibilityConfig {
  hide_highlight: boolean
  hide_values: boolean
  hide_critical_labels: boolean
  hide_mu_sigma: boolean
}

export interface VerteilungenAxisConfig {
  min: number | null
  max: number | null
  step: number | null
  label: string
  show_label: boolean
  show_grid: boolean
  grid_style: 'kaestchen' | 'major'
  tick_mode: 'Automatisch' | 'Manuell'
  tick_list: string
  majorticklabels: boolean
  ticks_show: boolean
}

export interface VerteilungenStyleConfig {
  bar_color: string
  bar_fill_opacity: number
  bar_width_ratio: number
  curve_color: string
  curve_line_width: string
  curve_line_style: string
  curve_samples: number
  width_cm: number
  height_cm: number
  font_size: string
}

export interface VerteilungenConfig {
  pakete_laden?: boolean
  command_laden?: boolean
  font_family: string
  distribution_type: DistributionType
  output_mode: OutputMode
  binomial: BinomialParams
  normal: NormalParams
  normal_overlay: NormalOverlayOptions
  highlight: HighlightConfig
  annotations: AnnotationConfig
  task_visibility: TaskVisibilityConfig
  x_axis: VerteilungenAxisConfig
  y_axis: VerteilungenAxisConfig
  style: VerteilungenStyleConfig
  title_opts: TitleConfig
}

export interface VerteilungenWarning {
  code: string
  severity: 'info' | 'warning'
  message: string
}

export interface VerteilungenMetrics {
  distribution_type: DistributionType
  mu: number
  variance: number
  sigma: number
  laplace_ok?: boolean | null
  exact_probability?: number | null
  normal_probability?: number | null
  continuity_correction_applied: boolean
  effective_bounds_label: string
  effective_x_min: number
  effective_x_max: number
  effective_y_max: number
  bars_grouped: boolean
  bar_group_size: number
  warnings: VerteilungenWarning[]
}

export type { TitleConfig }
export type VerteilungenSetter = <K extends keyof VerteilungenConfig>(
  key: K,
  value: VerteilungenConfig[K]
) => void
export type VerteilungenAxisUpdater = <
  A extends 'x_axis' | 'y_axis',
  K extends keyof VerteilungenAxisConfig,
>(
  axisKey: A,
  field: K,
  value: VerteilungenAxisConfig[K]
) => void
