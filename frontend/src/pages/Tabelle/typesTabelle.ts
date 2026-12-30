// SPDX-License-Identifier: AGPL-3.0-or-later

export type TabelleMode = 'free' | 'value_table'
export type TableStyle = 'booktabs' | 'grid' | 'zebra'
export type OutputMode = 'solution' | 'student'
export type GapStyle = 'empty' | 'line' | 'phantom'
export type ColumnAlign = 'l' | 'c' | 'r' | 'p'
export type ColumnType = 'text' | 'math'
export type ValueOrientation = 'horizontal' | 'vertical'
export type XMode = 'range' | 'list'

export interface ColumnConfig {
  align: ColumnAlign
  width_cm?: number | null
  col_type: ColumnType
}

export interface FreeTableConfig {
  rows: string[][]
  columns: ColumnConfig[]
  row_heights_cm?: (number | null)[]
  header_row: boolean
  header_col: boolean
  gap_cells: string[]
}

export interface FunctionSeries {
  label: string
  expression: string
}

export interface ValueTableConfig {
  functions: FunctionSeries[]
  orientation: ValueOrientation
  x_mode: XMode
  x_start: number
  x_end: number
  x_step: number
  x_values_text: string
  decimals: number
  trim_trailing_zeros: boolean
  x_label: string
  row_heights_cm?: (number | null)[]
  gap_cells: string[]
}

export interface TableStyleConfig {
  style: TableStyle
  array_stretch: number
  row_height_cm: number | null
  header_bg_color: string | null
  zebra_bg_color: string
  bold_header: boolean
  gap_style: GapStyle
  gap_line_width_em: number
  wrap_table_env: boolean
  caption: string
  label: string
}

export interface TabelleConfig {
  pakete_laden?: boolean
  command_laden?: boolean
  font_family?: string
  mode: TabelleMode
  output_mode: OutputMode
  free_table: FreeTableConfig
  value_table: ValueTableConfig
  style: TableStyleConfig
}

export interface ComputedTableData {
  rows: string[][]
  columns: ColumnConfig[]
  header_row: boolean
  header_col: boolean
  warnings: string[]
}

export interface TabelleResponse {
  latex: string
  snippet: string
  required_packages: string[]
  computed_table?: ComputedTableData | null
  warnings: string[]
}
