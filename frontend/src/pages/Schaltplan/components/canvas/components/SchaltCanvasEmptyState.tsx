// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'
import { Zap } from 'lucide-react'
import { EXAMPLE_CIRCUITS } from '../../../constantsSchalt'

interface SchaltCanvasEmptyStateProps {
  onLoadExample: (name: string) => void
}

export const SchaltCanvasEmptyState: React.FC<SchaltCanvasEmptyStateProps> = ({ onLoadExample }) => (
  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
    <div className="pointer-events-auto max-w-sm rounded-xl border border-line/80 bg-panel/90 px-5 py-4 text-center shadow-lg backdrop-blur-sm">
      <p className="text-sm font-semibold text-ink">
        Auf das Raster klicken oder mit einer Vorlage starten
      </p>
      <p className="mt-1 text-xs text-muted">
        Erzeuge Knoten direkt im Canvas oder lade einen fertigen Beispiel-Schaltkreis.
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {Object.keys(EXAMPLE_CIRCUITS).map(name => (
          <button
            key={name}
            type="button"
            onClick={() => onLoadExample(name)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
          >
            <Zap size={12} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </div>
  </div>
)
