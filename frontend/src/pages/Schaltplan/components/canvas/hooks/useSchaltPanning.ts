// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import {
  type CanvasBounds,
  type CanvasPoint,
  type PanStartState,
  calculatePanOffset,
} from '../../../utilsSchaltCanvas'

export function useSchaltPanning() {
  const [panOffset, setPanOffset] = useState<CanvasPoint>({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<PanStartState | null>(null)

  const startPan = (clientX: number, clientY: number) => {
    setIsPanning(true)
    setPanStart({
      clientX,
      clientY,
      initialPan: { ...panOffset },
    })
  }

  const updatePan = (clientX: number, clientY: number, bounds: CanvasBounds) => {
    if (!isPanning || !panStart) return
    setPanOffset(calculatePanOffset(clientX, clientY, panStart, bounds))
  }

  const stopPan = () => {
    setIsPanning(false)
    setPanStart(null)
  }

  const resetPan = () => {
    setPanOffset({ x: 0, y: 0 })
  }

  return {
    panOffset,
    isPanning,
    hasPanOffset: panOffset.x !== 0 || panOffset.y !== 0,
    startPan,
    updatePan,
    stopPan,
    resetPan,
  }
}
