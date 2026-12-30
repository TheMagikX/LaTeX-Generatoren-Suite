// SPDX-License-Identifier: AGPL-3.0-or-later

import type { ColumnConfig, FreeTableConfig } from './typesTabelle'

export const gapKey = (row: number, col: number): string => `${row}:${col}`

export const parseGapKey = (key: string): [number, number] | null => {
  const match = /^(\d+):(\d+)$/.exec(key)
  if (!match) return null
  return [Number(match[1]), Number(match[2])]
}

export const toggleGapKey = (gapCells: string[], row: number, col: number): string[] => {
  const key = gapKey(row, col)
  return gapCells.includes(key)
    ? gapCells.filter(k => k !== key)
    : [...gapCells, key]
}

export const buildAllValueGapKeys = (
  rowCount: number,
  colCount: number,
  headerRow: boolean,
  headerCol: boolean
): string[] => {
  const keys: string[] = []
  for (let r = 0; r < rowCount; r++) {
    if (headerRow && r === 0) continue
    for (let c = 0; c < colCount; c++) {
      if (headerCol && c === 0) continue
      keys.push(gapKey(r, c))
    }
  }
  return keys
}

export const ensureColumnsMatchCount = (
  columns: ColumnConfig[],
  targetCount: number
): ColumnConfig[] => {
  const result = columns.slice(0, targetCount).map(c => ({ ...c }))
  while (result.length < targetCount) {
    result.push({ align: 'c', col_type: 'text' })
  }
  return result
}

export const ensureRowHeightsMatchCount = (
  heights: (number | null)[] | undefined,
  targetCount: number
): (number | null)[] => {
  const result = (heights ?? []).slice(0, targetCount)
  while (result.length < targetCount) result.push(null)
  return result
}

export const addRow = (table: FreeTableConfig): FreeTableConfig => {
  const colCount = Math.max(1, table.columns.length, table.rows[0]?.length ?? 1)
  const nextRows = [...table.rows, Array(colCount).fill('')]
  const row_heights_cm = table.row_heights_cm?.length
    ? ensureRowHeightsMatchCount(table.row_heights_cm, nextRows.length)
    : table.row_heights_cm
  return {
    ...table,
    rows: nextRows,
    columns: ensureColumnsMatchCount(table.columns, colCount),
    row_heights_cm,
  }
}

export const removeRow = (table: FreeTableConfig, rowIndex: number): FreeTableConfig => {
  if (table.rows.length <= 1) return table
  const rows = table.rows.filter((_, idx) => idx !== rowIndex)
  const row_heights_cm = table.row_heights_cm?.length
    ? ensureRowHeightsMatchCount(table.row_heights_cm, table.rows.length).filter(
        (_, idx) => idx !== rowIndex
      )
    : table.row_heights_cm
  const gap_cells = table.gap_cells
    .map(parseGapKey)
    .filter((pair): pair is [number, number] => pair !== null && pair[0] !== rowIndex)
    .map(([r, c]) => gapKey(r > rowIndex ? r - 1 : r, c))
  return { ...table, rows, row_heights_cm, gap_cells }
}

export const moveRow = (
  table: FreeTableConfig,
  rowIndex: number,
  direction: -1 | 1
): FreeTableConfig => {
  const target = rowIndex + direction
  if (target < 0 || target >= table.rows.length) return table
  const rows = table.rows.map(r => [...r])
  ;[rows[rowIndex], rows[target]] = [rows[target], rows[rowIndex]]
  let row_heights_cm = table.row_heights_cm
  if (row_heights_cm?.length) {
    const nextHeights = ensureRowHeightsMatchCount(row_heights_cm, table.rows.length)
    ;[nextHeights[rowIndex], nextHeights[target]] = [nextHeights[target], nextHeights[rowIndex]]
    row_heights_cm = nextHeights
  }
  const gap_cells = table.gap_cells
    .map(parseGapKey)
    .filter((pair): pair is [number, number] => pair !== null)
    .map(([r, c]) => {
      if (r === rowIndex) return gapKey(target, c)
      if (r === target) return gapKey(rowIndex, c)
      return gapKey(r, c)
    })
  return { ...table, rows, row_heights_cm, gap_cells }
}

export const setRowHeight = (
  table: FreeTableConfig,
  rowIndex: number,
  heightCm: number | null
): FreeTableConfig => {
  const row_heights_cm = ensureRowHeightsMatchCount(table.row_heights_cm, table.rows.length)
  row_heights_cm[rowIndex] = heightCm
  return { ...table, row_heights_cm }
}

export const addColumn = (table: FreeTableConfig): FreeTableConfig => {
  const rows = table.rows.map(r => [...r, ''])
  const columns: ColumnConfig[] = [...table.columns, { align: 'c', col_type: 'text' }]
  return { ...table, rows, columns }
}

export const removeColumn = (table: FreeTableConfig, colIndex: number): FreeTableConfig => {
  const colCount = Math.max(table.columns.length, table.rows[0]?.length ?? 0)
  if (colCount <= 1) return table
  const rows = table.rows.map(r => r.filter((_, idx) => idx !== colIndex))
  const columns = table.columns.filter((_, idx) => idx !== colIndex)
  const gap_cells = table.gap_cells
    .map(parseGapKey)
    .filter((pair): pair is [number, number] => pair !== null && pair[1] !== colIndex)
    .map(([r, c]) => gapKey(r, c > colIndex ? c - 1 : c))
  return { ...table, rows, columns, gap_cells }
}

export const moveColumn = (
  table: FreeTableConfig,
  colIndex: number,
  direction: -1 | 1
): FreeTableConfig => {
  const colCount = Math.max(table.columns.length, table.rows[0]?.length ?? 0)
  const target = colIndex + direction
  if (target < 0 || target >= colCount) return table
  const columns = ensureColumnsMatchCount(table.columns, colCount)
  ;[columns[colIndex], columns[target]] = [columns[target], columns[colIndex]]
  const rows = table.rows.map(row => {
    const next = [...row]
    while (next.length < colCount) next.push('')
    ;[next[colIndex], next[target]] = [next[target], next[colIndex]]
    return next
  })
  const gap_cells = table.gap_cells
    .map(parseGapKey)
    .filter((pair): pair is [number, number] => pair !== null)
    .map(([r, c]) => {
      if (c === colIndex) return gapKey(r, target)
      if (c === target) return gapKey(r, colIndex)
      return gapKey(r, c)
    })
  return { ...table, rows, columns, gap_cells }
}

export type DelimiterOption = 'auto' | '\t' | ';' | ','

export function detectDelimiter(text: string): '\t' | ';' | ',' {
  const firstLines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .slice(0, 5)
  const sample = firstLines.join('\n')
  const counts: Record<'\t' | ';' | ',', number> = {
    '\t': (sample.match(/\t/g) ?? []).length,
    ';': (sample.match(/;/g) ?? []).length,
    ',': (sample.match(/,/g) ?? []).length,
  }
  if (counts['\t'] > 0) return '\t'
  if (counts[';'] >= counts[','] && counts[';'] > 0) return ';'
  return ','
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

export function parseTablePaste(
  rawText: string,
  delimiterOption: DelimiterOption = 'auto'
): { rows: string[][]; delimiter: '\t' | ';' | ',' } {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const nonEmptyLines = normalized.split('\n').filter(line => line.trim().length > 0)
  const delimiter = delimiterOption === 'auto' ? detectDelimiter(normalized) : delimiterOption

  if (nonEmptyLines.length === 0) {
    return { rows: [], delimiter }
  }

  const parsed = nonEmptyLines.map(line => parseDelimitedLine(line, delimiter))
  const maxCols = parsed.reduce((max, row) => Math.max(max, row.length), 0)
  const rows = parsed.map(row => {
    const padded = [...row]
    while (padded.length < maxCols) padded.push('')
    return padded
  })
  return { rows, delimiter }
}
