// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { resolveTikzColor, tikzColorToHex } from './tikzColor'

describe('resolveTikzColor', () => {
  it('returns fallback for empty or unknown values', () => {
    expect(resolveTikzColor(undefined)).toBe('#64748b')
    expect(resolveTikzColor('', '#000')).toBe('#000')
    expect(resolveTikzColor('notacolor', '#123')).toBe('#123')
  })

  it('passes through CSS colors and prefixes bare hex', () => {
    expect(resolveTikzColor('#abc')).toBe('#abc')
    expect(resolveTikzColor('rgb(1, 2, 3)')).toBe('rgb(1, 2, 3)')
    expect(resolveTikzColor('F1C40F')).toBe('#F1C40F')
    expect(resolveTikzColor('0af')).toBe('#0af')
  })

  it('parses TikZ {rgb,255:...} definitions', () => {
    expect(resolveTikzColor('{rgb,255:red,230; green,126; blue,34}')).toBe('rgb(230, 126, 34)')
    expect(resolveTikzColor('rgb,255:red,300;green,-5;blue,12.6')).toBe('rgb(255, 0, 13)')
  })

  it('resolves named colors and xcolor mixes', () => {
    expect(resolveTikzColor('blue')).toBe('rgb(0, 0, 255)')
    expect(resolveTikzColor('red!10')).toBe('rgb(255, 230, 230)')
    expect(resolveTikzColor('teal!80!black')).toBe('rgb(0, 102, 102)')
  })
})

describe('tikzColorToHex', () => {
  it('normalizes hex, bare hex, rgb, and xcolor expressions to #rrggbb', () => {
    expect(tikzColorToHex('#0af')).toBe('#00aaff')
    expect(tikzColorToHex('F1C40F')).toBe('#f1c40f')
    expect(tikzColorToHex('{rgb,255:red,230; green,126; blue,34}')).toBe('#e67e22')
    expect(tikzColorToHex('blue')).toBe('#0000ff')
    expect(tikzColorToHex('unknown', '#1e293b')).toBe('#1e293b')
  })
})
