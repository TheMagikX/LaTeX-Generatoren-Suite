// SPDX-License-Identifier: AGPL-3.0-or-later

import { Hash, Palette, Settings2, ArrowLeftRight } from 'lucide-react'

export const getBruchTabs = () => [
  { id: 'bruch', label: 'Bruch & Ansicht', icon: <Hash size={16} /> },
  { id: 'erweitern', label: 'Erweitern & Kürzen', icon: <ArrowLeftRight size={16} /> },
  { id: 'stil', label: 'Stil', icon: <Palette size={16} /> },
  { id: 'presets', label: 'Presets', icon: <Settings2 size={16} /> },
]

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a))
  let y = Math.abs(Math.trunc(b))
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

export function getBruchSummary(zaehler: number, nenner: number) {
  const safeN = Math.max(1, nenner)
  const g = zaehler === 0 ? safeN : gcd(zaehler, safeN)
  const reducedZ = zaehler / g
  const reducedN = safeN / g
  const value = zaehler / safeN
  const whole = Math.floor(zaehler / safeN)
  const remainder = zaehler % safeN

  const isProper = zaehler < safeN
  const isWhole = zaehler > 0 && remainder === 0
  const isImproper = zaehler > safeN
  const canReduce = zaehler > 0 && g > 1

  const decimalStr = value.toLocaleString('de-DE', {
    maximumFractionDigits: 3,
  })
  const percentStr = (value * 100).toLocaleString('de-DE', {
    maximumFractionDigits: 1,
  })

  return {
    g,
    reducedZ,
    reducedN,
    whole,
    remainder,
    isProper,
    isWhole,
    isImproper,
    canReduce,
    decimalStr,
    percentStr,
  }
}

export const FILL_PATTERN_OPTIONS = [
  { value: 'solid', label: 'Vollton (Standard)' },
  { value: 'north east lines', label: 'Schraffur ↗' },
  { value: 'north west lines', label: 'Schraffur ↖' },
  { value: 'grid', label: 'Gitter' },
  { value: 'crosshatch', label: 'Kreuzschraffur' },
  { value: 'dots', label: 'Punkte' },
] as const

export function clampInt(raw: string, fallback: number, min: number, max: number): number {
  const parsed = parseInt(raw, 10)
  if (Number.isNaN(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}
