// SPDX-License-Identifier: AGPL-3.0-or-later

import type { FunctionSeries, TabelleConfig, TableStyle } from './typesTabelle'

export const TABLE_STYLE_OPTIONS: {
  id: TableStyle
  label: string
  description: string
}[] = [
  {
    id: 'booktabs',
    label: 'Booktabs',
    description: 'Modernes Schulbuch-Layout ohne vertikale Linien',
  },
  {
    id: 'grid',
    label: 'Gitter',
    description: 'Klassische Rahmenlinien für Zeilen und Spalten',
  },
  {
    id: 'zebra',
    label: 'Zebra',
    description: 'Dezente abwechselnde Zeilenfarben mit Außenlinien',
  },
]

export const HEADER_COLOR_PRESETS: { label: string; value: string | null }[] = [
  { label: 'Keine', value: null },
  { label: 'Schiefergrau', value: '#E2E8F0' },
  { label: 'Hellblau', value: '#DBEAFE' },
  { label: 'Mintgrün', value: '#D1FAE5' },
  { label: 'Bernstein', value: '#FEF3C7' },
]

export const ZEBRA_COLOR_PRESETS: { label: string; value: string }[] = [
  { label: 'Grau', value: '#F1F5F9' },
  { label: 'Blau', value: '#EFF6FF' },
  { label: 'Grün', value: '#ECFDF5' },
  { label: 'Warm', value: '#FFFBEB' },
]

export const EXAMPLE_FUNCTIONS: FunctionSeries[] = [
  { label: 'f(x)', expression: 'x^2' },
  { label: 'g(x)', expression: '2*x + 1' },
  { label: 'h(x)', expression: '1/x' },
  { label: 'k(x)', expression: 'sqrt(x)' },
  { label: 's(x)', expression: 'sin(x)' },
]

export const DEFAULT_CONFIG: TabelleConfig = {
  pakete_laden: true,
  command_laden: true,
  font_family: 'Lato',
  mode: 'free',
  output_mode: 'solution',
  free_table: {
    rows: [
      ['Größe', 'Formelzeichen', 'Einheit'],
      ['Strecke', 's', 'm'],
      ['Zeit', 't', 's'],
      ['Geschwindigkeit', 'v', 'm/s'],
    ],
    columns: [
      { align: 'l', col_type: 'text' },
      { align: 'c', col_type: 'math' },
      { align: 'c', col_type: 'text' },
    ],
    row_heights_cm: [],
    header_row: true,
    header_col: false,
    gap_cells: [],
  },
  value_table: {
    functions: [
      { label: 'f(x)', expression: 'x^2' },
      { label: 'g(x)', expression: '0.5*x - 1' },
    ],
    orientation: 'horizontal',
    x_mode: 'range',
    x_start: -3,
    x_end: 3,
    x_step: 1,
    x_values_text: '-3, -2, -1, 0, 1, 2, 3',
    decimals: 2,
    trim_trailing_zeros: true,
    x_label: 'x',
    row_heights_cm: [],
    gap_cells: [],
  },
  style: {
    style: 'booktabs',
    array_stretch: 1.3,
    row_height_cm: null,
    header_bg_color: null,
    zebra_bg_color: '#F1F5F9',
    bold_header: true,
    gap_style: 'line',
    gap_line_width_em: 2.5,
    wrap_table_env: false,
    caption: '',
    label: '',
  },
}

export function normalizeTabelleConfig(raw: unknown): TabelleConfig {
  const base = structuredClone(DEFAULT_CONFIG)
  if (!raw || typeof raw !== 'object') return base
  const obj = raw as Partial<TabelleConfig>

  return {
    ...base,
    ...obj,
    free_table: {
      ...base.free_table,
      ...(obj.free_table ?? {}),
      rows: Array.isArray(obj.free_table?.rows) && obj.free_table.rows.length > 0
        ? obj.free_table.rows.map(r => (Array.isArray(r) ? r.map(String) : []))
        : base.free_table.rows,
      columns: Array.isArray(obj.free_table?.columns)
        ? obj.free_table.columns
        : base.free_table.columns,
      row_heights_cm: Array.isArray(obj.free_table?.row_heights_cm)
        ? obj.free_table.row_heights_cm
        : [],
      gap_cells: Array.isArray(obj.free_table?.gap_cells)
        ? obj.free_table.gap_cells
        : [],
    },
    value_table: {
      ...base.value_table,
      ...(obj.value_table ?? {}),
      functions: Array.isArray(obj.value_table?.functions) && obj.value_table.functions.length > 0
        ? obj.value_table.functions
        : base.value_table.functions,
      row_heights_cm: Array.isArray(obj.value_table?.row_heights_cm)
        ? obj.value_table.row_heights_cm
        : [],
      gap_cells: Array.isArray(obj.value_table?.gap_cells)
        ? obj.value_table.gap_cells
        : [],
    },
    style: {
      ...base.style,
      ...(obj.style ?? {}),
    },
  }
}
