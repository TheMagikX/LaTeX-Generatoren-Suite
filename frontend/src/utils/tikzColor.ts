// SPDX-License-Identifier: AGPL-3.0-or-later

const XCOLOR_BASE: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  blue: [0, 0, 255],
  cyan: [0, 174, 239],
  magenta: [236, 0, 140],
  yellow: [255, 242, 0],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  darkgray: [64, 64, 64],
  lightgray: [191, 191, 191],
  brown: [191, 128, 64],
  lime: [191, 255, 0],
  olive: [128, 128, 0],
  orange: [255, 128, 0],
  pink: [255, 191, 191],
  purple: [191, 0, 64],
  teal: [0, 128, 128],
  violet: [128, 0, 128],
}

const BARE_HEX_RE = /^[0-9a-fA-F]{6}$|^[0-9a-fA-F]{3}$/
const TIKZ_RGB255_RE = /\{?\s*rgb\s*,\s*255\s*:\s*red\s*,\s*(-?[0-9.]+)\s*;\s*green\s*,\s*(-?[0-9.]+)\s*;\s*blue\s*,\s*(-?[0-9.]+)\s*\}?/i

const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)))

/**
 * Resolves TikZ/xcolor expressions such as "yellow!90!black", "cyan!60",
 * "{rgb,255:red,230; green,126; blue,34}", bare hex ("F1C40F"),
 * or CSS hex/rgb strings into a valid CSS color string.
 */
export function resolveTikzColor(raw: string | undefined, fallback = '#64748b'): string {
  if (!raw) return fallback
  const trimmed = raw.trim()
  if (!trimmed) return fallback

  if (trimmed.startsWith('#') || trimmed.startsWith('rgb(') || trimmed.startsWith('rgba(')) {
    return trimmed
  }
  if (BARE_HEX_RE.test(trimmed)) {
    return `#${trimmed}`
  }

  const rgbMatch = TIKZ_RGB255_RE.exec(trimmed)
  if (rgbMatch) {
    const r = clampByte(parseFloat(rgbMatch[1]))
    const g = clampByte(parseFloat(rgbMatch[2]))
    const b = clampByte(parseFloat(rgbMatch[3]))
    return `rgb(${r}, ${g}, ${b})`
  }

  const parts = trimmed.split('!').map(p => p.trim())
  const baseRgb = XCOLOR_BASE[parts[0].toLowerCase()]
  if (!baseRgb) return fallback

  let [r, g, b] = baseRgb

  for (let i = 1; i < parts.length; i += 2) {
    const pct = parseFloat(parts[i])
    if (Number.isNaN(pct)) break
    const t = Math.max(0, Math.min(100, pct)) / 100
    const mixName = (parts[i + 1] ?? 'white').toLowerCase()
    const mixRgb = XCOLOR_BASE[mixName] ?? XCOLOR_BASE.white
    r = r * t + mixRgb[0] * (1 - t)
    g = g * t + mixRgb[1] * (1 - t)
    b = b * t + mixRgb[2] * (1 - t)
  }

  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
}

const toHex2 = (n: number) => clampByte(n).toString(16).padStart(2, '0')

/**
 * Resolves any supported TikZ/xcolor or hex expression into a strict 7-char `#rrggbb` string
 * suitable for HTML `<input type="color">`.
 */
export function tikzColorToHex(raw: string | undefined, fallback = '#64748b'): string {
  const css = resolveTikzColor(raw, fallback).trim()
  if (/^#[0-9a-fA-F]{6}$/.test(css)) return css.toLowerCase()
  const shortHex = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(css)
  if (shortHex) {
    return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`.toLowerCase()
  }
  const rgbFn = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i.exec(css)
  if (rgbFn) {
    return `#${toHex2(parseFloat(rgbFn[1]))}${toHex2(parseFloat(rgbFn[2]))}${toHex2(parseFloat(rgbFn[3]))}`
  }
  return /^#[0-9a-fA-F]{6}$/.test(fallback) ? fallback.toLowerCase() : '#64748b'
}
