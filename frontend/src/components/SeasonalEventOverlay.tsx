// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 C. Meyer

import { useSeasonalEvent } from '../context/SeasonalEventContext'
import { NewYearOverlay } from './NewYearOverlay'

export const SeasonalEventOverlay = () => {
  const { effectiveEvent } = useSeasonalEvent()

  if (!effectiveEvent) {
    return null
  }

  switch (effectiveEvent.id) {
    case 'newyear':
      return <NewYearOverlay />
    default:
      return null
  }
}
