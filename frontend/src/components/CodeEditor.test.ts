// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { EditorSelection, EditorState } from '@codemirror/state'
import { buildToggleCommentChanges, getCommentPrefix } from './CodeEditor'

function applyToggle(doc: string, selection: { anchor: number; head?: number }, language = 'latex'): string {
  const prefix = getCommentPrefix(language)
  const state = EditorState.create({
    doc,
    selection: EditorSelection.single(selection.anchor, selection.head ?? selection.anchor),
  })
  const changes = buildToggleCommentChanges(state, prefix)
  return state.update({ changes }).state.doc.toString()
}

describe('CodeEditor comment toggle', () => {
  it('selects comment prefix based on language', () => {
    expect(getCommentPrefix('latex')).toBe('%')
    expect(getCommentPrefix('python')).toBe('#')
    expect(getCommentPrefix('tikz')).toBe('%')
  })

  it('toggles a single LaTeX line at column 0 (even when indented)', () => {
    const original = '  \\draw (0,0) -- (1,1);'
    const commented = applyToggle(original, { anchor: 5 }, 'latex')
    expect(commented).toBe('%  \\draw (0,0) -- (1,1);')

    const uncommented = applyToggle(commented, { anchor: 5 }, 'latex')
    expect(uncommented).toBe(original)
  })

  it('toggles a single Python line with # at column 0', () => {
    const original = '    x = 42'
    const commented = applyToggle(original, { anchor: 4 }, 'python')
    expect(commented).toBe('#    x = 42')

    const uncommented = applyToggle(commented, { anchor: 4 }, 'python')
    expect(uncommented).toBe(original)
  })

  it('toggles multiple selected lines and skips blank lines inside selection', () => {
    const original = 'a\n\nb\nc'
    const commented = applyToggle(original, { anchor: 0, head: original.length }, 'latex')
    expect(commented).toBe('%a\n\n%b\n%c')

    const uncommented = applyToggle(commented, { anchor: 0, head: commented.length }, 'latex')
    expect(uncommented).toBe(original)
  })

  it('comments all non-empty lines when selection has mixed commented/uncommented lines', () => {
    const mixed = '%line1\nline2'
    const commented = applyToggle(mixed, { anchor: 0, head: mixed.length }, 'latex')
    expect(commented).toBe('%%line1\n%line2')

    const uncommented = applyToggle(commented, { anchor: 0, head: commented.length }, 'latex')
    expect(uncommented).toBe(mixed)
  })

  it('does not include the next line when selection ends at column 0', () => {
    const doc = 'line1\nline2'
    const result = applyToggle(doc, { anchor: 0, head: 6 }, 'latex')
    expect(result).toBe('%line1\nline2')
  })

  it('toggles a single empty line', () => {
    const commented = applyToggle('', { anchor: 0 }, 'latex')
    expect(commented).toBe('%')

    const uncommented = applyToggle(commented, { anchor: 0 }, 'latex')
    expect(uncommented).toBe('')
  })
})
