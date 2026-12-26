// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Config } from './typesKoord'

export const DEFAULT_CONFIG: Config = {
  xmin: 0.0, xmax: 7.25, ymin: 0.0, ymax: 4.25,
  label_show: true,
  axis_label_pos_mode: 'axis_end',
  xlabel: '\\large $x$', xlabel_pos: '0.99,0.05', xlabel_background: false, xlabel_background_sep: 1.5,
  xlabel_anchor: 'south east', xlabel_xshift: 0, xlabel_yshift: 3, xlabel_custom_style: '',
  ylabel: '\\large $y$', ylabel_pos: '0.02,0.97', ylabel_background: false, ylabel_background_sep: 1.5, ylabel_rot: false,
  ylabel_anchor: 'north west', ylabel_xshift: 3, ylabel_yshift: 0, ylabel_custom_style: '',
  majorticklabels: true, ticks_show: true, tick_mode: 'Automatisch',
  xticklist: '', yticklist: '',
  x_tick_pos_manuell: '', x_tick_label_manuell: '',
  y_tick_pos_manuell: '', y_tick_label_manuell: '',
  scale_x: 1.0, scale_y: 1.0,
  xtickformat: 'font=\\normalsize', ytickformat: 'font=\\normalsize',
  xtickfrac: false, ytickfrac: false,
  mult_x: 1.0, mult_y: 1.0,
  prec_x: 0, prec_y: 0,
  minor_x: 1, minor_y: 1,
  sep_x: false, sep_y: false,
  label_suffix_x: '', label_suffix_y: '',
  xlog: false, ylog: false,
  grid_show: true,
  grid_major_color: 'gray!50', grid_major_width: 0.6, grid_major_extras: '',
  grid_minor_color: 'gray!50', grid_minor_width: 0.6, grid_minor_extras: '',
  axis_width: 1.25, axis_color: 'black', axis_extras: '',
  tick_width: 1.0, tick_color: 'black', tick_extras: '',
  width_cm: 12.0, samples: 500,
  plots: [], csv_plots: [], nodes: [], points: [], parametric_plots: [],
  manual_code: '',
  pakete_laden: true, command_laden: true, font_family: 'Lato',
}

export const FILL_PATTERNS = ['none', 'north east lines', 'north west lines', 'dots', 'crosshatch', 'grid', 'vertical lines', 'horizontal lines']

export const AXIS_LABEL_POS_MODES = ['axis_description', 'axis_end', 'custom'] as const

export const ALLOWED_AXIS_LABEL_ANCHORS = [
  'center', 'north', 'south', 'east', 'west',
  'north east', 'north west', 'south east', 'south west',
  'above', 'below', 'left', 'right',
  'above left', 'above right', 'below left', 'below right',
] as const

export const AXIS_LABEL_ANCHOR_OPTIONS: { value: string; label: string }[] = [
  { value: 'west', label: 'west (links verankert)' },
  { value: 'east', label: 'east (rechts verankert)' },
  { value: 'south', label: 'south (unten verankert)' },
  { value: 'north', label: 'north (oben verankert)' },
  { value: 'north east', label: 'north east (oben rechts)' },
  { value: 'north west', label: 'north west (oben links)' },
  { value: 'south east', label: 'south east (unten rechts)' },
  { value: 'south west', label: 'south west (unten links)' },
  { value: 'center', label: 'center (zentriert)' },
  { value: 'right', label: 'right (+ Abstand)' },
  { value: 'left', label: 'left (+ Abstand)' },
  { value: 'above', label: 'above (+ Abstand)' },
  { value: 'below', label: 'below (+ Abstand)' },
  { value: 'above right', label: 'above right (+ Abstand)' },
  { value: 'above left', label: 'above left (+ Abstand)' },
  { value: 'below right', label: 'below right (+ Abstand)' },
  { value: 'below left', label: 'below left (+ Abstand)' },
]
