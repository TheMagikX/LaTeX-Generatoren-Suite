// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { COMP_CATEGORIES } from '../../../constantsSchalt'
import { getComponentStroke } from '../../../utilsSchaltCanvas'
import { SchaltSymbol } from '../../SchaltSymbol'

interface SchaltComponentPaletteProps {
  selectedType: string
  isComponentMode: boolean
  onSelectType: (typeName: string) => void
}

const MiniIcon: React.FC<{ typeName: string }> = ({ typeName }) => {
  const stroke = getComponentStroke(typeName)

  if (typeName === 'Draht (Verbindung)') {
    return (
      <svg viewBox="-26 -20 52 40" className="h-6 w-9" aria-hidden="true">
        <line x1="-20" y1="0" x2="20" y2="0" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }

  if (typeName === 'Masse (Ground)') {
    return (
      <svg viewBox="-26 -20 52 40" className="h-6 w-9" aria-hidden="true">
        <line x1="0" y1="-15" x2="0" y2="2" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        <line x1="-13" y1="2" x2="13" y2="2" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        <line x1="-8" y1="8" x2="8" y2="8" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="-4" y1="14" x2="4" y2="14" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  }

  return (
    <svg viewBox="-26 -20 52 40" className="h-6 w-9" aria-hidden="true">
      <line x1="-24" y1="0" x2="-10" y2="0" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <line x1="10" y1="0" x2="24" y2="0" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <SchaltSymbol
        typeName={typeName}
        mid={{ x: 0, y: 0 }}
        angle={0}
        stroke={stroke}
        surfaceFill="transparent"
        textFill="currentColor"
      />
    </svg>
  )
}

export const SchaltComponentPalette: React.FC<SchaltComponentPaletteProps> = ({
  selectedType,
  isComponentMode,
  onSelectType,
}) => (
  <div
    className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-lg border border-line bg-raised/50 p-2"
    role="toolbar"
    aria-label="Bauteil-Palette"
  >
    {COMP_CATEGORIES.map(category => (
      <div key={category.label} className="flex flex-col gap-1">
        <span className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-muted/80 leading-none">
          {category.label}
        </span>
        <div className="flex items-center gap-1">
          {category.types.map(typeName => {
            const active = isComponentMode && selectedType === typeName
            return (
              <button
                key={typeName}
                type="button"
                title={typeName}
                aria-label={typeName}
                aria-pressed={active}
                onClick={() => onSelectType(typeName)}
                className={`flex h-8 w-10 items-center justify-center rounded-md border transition-colors ${
                  active
                    ? 'border-primary bg-primary/15 text-ink ring-1 ring-primary/40'
                    : 'border-line/70 bg-panel text-ink hover:border-primary/50 hover:bg-overlay'
                }`}
              >
                <MiniIcon typeName={typeName} />
              </button>
            )
          })}
        </div>
      </div>
    ))}
  </div>
)
