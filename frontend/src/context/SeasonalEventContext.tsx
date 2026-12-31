// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 C. Meyer

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'

export type SeasonalEventId = 'newyear'

export interface SeasonalEventDefinition {
  id: SeasonalEventId
  label: string
  description: string
  /** Prüft, ob das Event am übergebenen Datum aktiv ist */
  isActiveOn: (date: Date) => boolean
}

export const SEASONAL_EVENTS: SeasonalEventDefinition[] = [
  {
    id: 'newyear',
    label: 'Silvester',
    description: 'Buntes Feuerwerk-Overlay rund um den Jahreswechsel (30.12. – 02.01.).',
    isActiveOn: (date: Date) => {
      const month = date.getMonth() + 1 // 1–12
      const day = date.getDate() // 1–31
      return (month === 12 && day >= 30) || (month === 1 && day <= 2)
    },
  },
  // Hier können weitere Events ergänzt werden, z. B.:
  // - 'christmas' (Weihnachten)
  // - 'winter' (Winter / Schnee)
  // - 'easter' (Ostern)
]

export const getActiveSeasonalEvent = (date: Date = new Date()): SeasonalEventDefinition | null => {
  return SEASONAL_EVENTS.find(event => event.isActiveOn(date)) ?? null
}

const STORAGE_KEY = 'generator_seasonal_events_enabled'

interface SeasonalEventContextType {
  /** Ob saisonale Events in den Einstellungen aktiviert sind */
  enabled: boolean
  setEnabled: (enabled: boolean) => void
  /** Das aktuell laut Datum aktive Event (unabhängig vom Toggle) */
  activeEvent: SeasonalEventDefinition | null
  /** Das tatsächlich anzuzeigende Event (null wenn deaktiviert oder keines aktiv) */
  effectiveEvent: SeasonalEventDefinition | null
}

const SeasonalEventContext = createContext<SeasonalEventContextType | undefined>(undefined)

const readInitialEnabled = (): boolean => {
  if (typeof window === 'undefined') return true
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved !== null) {
      return JSON.parse(saved) === true
    }
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return true
  }
}

export const SeasonalEventProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [enabled, setEnabledState] = useState<boolean>(readInitialEnabled)

  const setEnabled = useCallback((value: boolean) => {
    setEnabledState(value)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch (e) {
      console.warn('Failed to save seasonal event preference to localStorage', e)
    }
  }, [])

  const activeEvent = useMemo(() => getActiveSeasonalEvent(new Date()), [])
  const effectiveEvent = enabled ? activeEvent : null

  return (
    <SeasonalEventContext.Provider
      value={{
        enabled,
        setEnabled,
        activeEvent,
        effectiveEvent,
      }}
    >
      {children}
    </SeasonalEventContext.Provider>
  )
}

export const useSeasonalEvent = () => {
  const context = useContext(SeasonalEventContext)
  if (!context) {
    throw new Error('useSeasonalEvent must be used within a SeasonalEventProvider')
  }
  return context
}
