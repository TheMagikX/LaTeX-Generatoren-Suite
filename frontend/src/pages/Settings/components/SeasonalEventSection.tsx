// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 C. Meyer

import { Sparkles } from 'lucide-react'
import { useSeasonalEvent } from '../../../context/SeasonalEventContext'

export function SeasonalEventSection() {
  const { enabled, setEnabled, activeEvent } = useSeasonalEvent()

  return (
    <section className="pt-4 border-t border-line">
      <div className="flex items-center gap-2 mb-3.5">
        <Sparkles size={14} className="text-primary" />
        <h2 className="text-caption font-semibold">
          Saisonale Events
        </h2>
      </div>
      <div className="bg-panel border border-line rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-ink text-sm">Aktuelle Events & Overlays</span>
            {activeEvent ? (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                Aktiv: {activeEvent.label}
              </span>
            ) : (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-raised text-muted border border-line">
                Kein aktives Event
              </span>
            )}
          </div>
          <p className="text-xs text-muted leading-relaxed">
            {activeEvent
              ? activeEvent.description
              : 'Aktiviert dezente, saisonale Overlays zu passenden Anlässen (z. B. Silvester, Weihnachten, Ostern oder Winter).'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEnabled(!enabled)}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            enabled ? 'bg-primary' : 'bg-raised border-rim'
          }`}
          role="switch"
          aria-checked={enabled}
          title={enabled ? 'Saisonale Events deaktivieren' : 'Saisonale Events aktivieren'}
        >
          <span
            className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
              enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </section>
  )
}
