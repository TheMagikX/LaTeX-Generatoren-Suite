// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import type { FreeTableConfig } from './typesTabelle'
import {
  addColumn,
  addRow,
  buildAllValueGapKeys,
  detectDelimiter,
  moveColumn,
  moveRow,
  parseTablePaste,
  removeColumn,
  removeRow,
  setRowHeight,
  toggleGapKey,
} from './utilsTabelle'

const makeSampleTable = (): FreeTableConfig => ({
  rows: [
    ['A', 'B', 'C'],
    ['1', '2', '3'],
    ['4', '5', '6'],
  ],
  columns: [
    { align: 'l', col_type: 'text' },
    { align: 'c', col_type: 'math' },
    { align: 'r', col_type: 'text' },
  ],
  header_row: true,
  header_col: false,
  gap_cells: ['1:1', '2:2'],
})

describe('parseTablePaste', () => {
  it('detects tab-separated Excel data', () => {
    const raw = 'Name\tWert\tEinheit\nMasse\t5\tkg'
    expect(detectDelimiter(raw)).toBe('\t')
    const { rows, delimiter } = parseTablePaste(raw)
    expect(delimiter).toBe('\t')
    expect(rows).toEqual([
      ['Name', 'Wert', 'Einheit'],
      ['Masse', '5', 'kg'],
    ])
  })

  it('parses semicolon CSV with German decimal commas', () => {
    const raw = 'x;f(x)\n-1,5;2,25\n0;0'
    const { rows, delimiter } = parseTablePaste(raw)
    expect(delimiter).toBe(';')
    expect(rows).toEqual([
      ['x', 'f(x)'],
      ['-1,5', '2,25'],
      ['0', '0'],
    ])
  })

  it('parses quoted comma CSV and pads ragged rows', () => {
    const raw = '"A, B",C\n1\n2,3,4'
    const { rows, delimiter } = parseTablePaste(raw)
    expect(delimiter).toBe(',')
    expect(rows).toEqual([
      ['A, B', 'C', ''],
      ['1', '', ''],
      ['2', '3', '4'],
    ])
  })

  it('returns empty rows for blank input', () => {
    expect(parseTablePaste('   \n\n  ').rows).toEqual([])
  })
})

describe('grid and gap_cells helpers', () => {
  it('toggles gap keys and builds all value gap keys respecting headers', () => {
    expect(toggleGapKey(['1:1'], 1, 2)).toEqual(['1:1', '1:2'])
    expect(toggleGapKey(['1:1', '1:2'], 1, 1)).toEqual(['1:2'])
    expect(buildAllValueGapKeys(3, 3, true, true)).toEqual(['1:1', '1:2', '2:1', '2:2'])
  })

  it('adds and removes rows while shifting gap keys', () => {
    const added = addRow(makeSampleTable())
    expect(added.rows).toHaveLength(4)
    expect(added.rows[3]).toEqual(['', '', ''])

    const removed = removeRow(makeSampleTable(), 1)
    expect(removed.rows).toEqual([
      ['A', 'B', 'C'],
      ['4', '5', '6'],
    ])
    expect(removed.gap_cells).toEqual(['1:2'])
  })

  it('moves rows and swaps gap keys and row heights accordingly', () => {
    const withHeights = setRowHeight(setRowHeight(makeSampleTable(), 1, 1.5), 2, 2.5)
    const moved = moveRow(withHeights, 1, 1)
    expect(moved.rows[1]).toEqual(['4', '5', '6'])
    expect(moved.rows[2]).toEqual(['1', '2', '3'])
    expect(moved.row_heights_cm).toEqual([null, 2.5, 1.5])
    expect(new Set(moved.gap_cells)).toEqual(new Set(['2:1', '1:2']))

    const removed = removeRow(withHeights, 1)
    expect(removed.row_heights_cm).toEqual([null, 2.5])
  })

  it('adds, removes, and moves columns while preserving column config and gaps', () => {
    const added = addColumn(makeSampleTable())
    expect(added.columns).toHaveLength(4)
    expect(added.rows[0]).toHaveLength(4)

    const removed = removeColumn(makeSampleTable(), 1)
    expect(removed.rows[0]).toEqual(['A', 'C'])
    expect(removed.gap_cells).toEqual(['2:1'])

    const moved = moveColumn(makeSampleTable(), 1, 1)
    expect(moved.rows[0]).toEqual(['A', 'C', 'B'])
    expect(moved.columns[2].col_type).toBe('math')
    expect(new Set(moved.gap_cells)).toEqual(new Set(['1:2', '2:1']))
  })
})
