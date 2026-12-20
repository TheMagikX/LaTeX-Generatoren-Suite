// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AnchorConfig, FlaschenzugConfig, PulleyConfig, RopeConfig, RopeSegmentConfig } from '../../../typesFlasche'
import { genId } from '../../../utilsFlasche'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type CanvasEditorMode,
  type CanvasElementHit,
  type CanvasPoint,
  type RopeSideMode,
  canvasToWorld,
  canvasToWorldRaw,
  createAnchorAt,
  createPulleyAt,
  findCanvasElementHit,
  getCanvasBounds,
  getCanvasScale,
  getGridLines,
  getPointerCanvasPoint,
  inferRopeSide,
} from '../../../utilsFlascheCanvas'
import type { ContextMenuState, SelectedCanvasElement } from '../types'
import {
  removeAnchor,
  removeManualMount,
  removeMass,
  removePulley,
  removeRopeSegment,
  toggleRopeSegmentSide,
} from '../utils/mutations'

export interface CanvasInteractionOptions {
  cfg: FlaschenzugConfig
  setCfg: React.Dispatch<React.SetStateAction<FlaschenzugConfig>>
  svgRef: React.RefObject<SVGSVGElement | null>
}

export function useCanvasInteraction({ cfg, setCfg, svgRef }: CanvasInteractionOptions) {
  const [mode, setMode] = useState<CanvasEditorMode>('move')
  const [selectedRopeId, setSelectedRopeId] = useState<string>(cfg.ropes[0]?.id ?? '')
  const [ropeSide, setRopeSide] = useState<RopeSegmentConfig['side']>('cw')
  const [ropeSideMode, setRopeSideMode] = useState<RopeSideMode>('auto')
  const [dragging, setDragging] = useState<CanvasElementHit | null>(null)
  const [hoverWorldPoint, setHoverWorldPoint] = useState<CanvasPoint | null>(null)
  const [hoverTarget, setHoverTarget] = useState<CanvasElementHit | null>(null)
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [selectedElement, setSelectedElement] = useState<SelectedCanvasElement | null>(null)
  const [panOffset, setPanOffset] = useState<CanvasPoint>({ x: 0, y: 0 })
  const [zoomLevel, setZoomLevel] = useState<number>(1.0)
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<{ clientX: number; clientY: number; initialPan: CanvasPoint } | null>(null)
  const panMovedRef = useRef(false)

  const bounds = useMemo(() => getCanvasBounds(cfg, panOffset), [cfg, panOffset])
  const grid = useMemo(() => getGridLines(bounds, zoomLevel), [bounds, zoomLevel])
  const activeRope = cfg.ropes.find(r => r.id === selectedRopeId) ?? cfg.ropes[0]
  const canvasScale = useMemo(() => getCanvasScale(bounds, zoomLevel), [bounds, zoomLevel])

  const activeSelectedElement = useMemo<SelectedCanvasElement | null>(() => {
    if (!selectedElement) return null
    switch (selectedElement.kind) {
      case 'pulley':
        return cfg.pulleys.some(p => p.id === selectedElement.id) ? selectedElement : null
      case 'anchor':
        return cfg.anchors.some(a => a.id === selectedElement.id) ? selectedElement : null
      case 'mass':
        return cfg.masses.some(m => m.id === selectedElement.id) ? selectedElement : null
      case 'manual_mount':
        return cfg.manual_mounts.some(hm => hm.id === selectedElement.id) ? selectedElement : null
      case 'rope_segment': {
        const rope = cfg.ropes.find(r => r.id === selectedElement.ropeId)
        return rope && rope.path[selectedElement.segmentIndex] ? selectedElement : null
      }
    }
  }, [cfg, selectedElement])

  const clearSelection = useCallback(() => setSelectedElement(null), [])

  const deleteSelectedElement = useCallback(() => {
    if (!activeSelectedElement) return
    setCfg(c => {
      switch (activeSelectedElement.kind) {
        case 'pulley':
          return removePulley(c, activeSelectedElement.id)
        case 'anchor':
          return removeAnchor(c, activeSelectedElement.id)
        case 'mass':
          return removeMass(c, activeSelectedElement.id)
        case 'manual_mount':
          return removeManualMount(c, activeSelectedElement.id)
        case 'rope_segment':
          return removeRopeSegment(c, activeSelectedElement.ropeId, activeSelectedElement.segmentIndex)
      }
    })
    setSelectedElement(null)
  }, [activeSelectedElement, setCfg])

  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (activeSelectedElement) {
          e.preventDefault()
          deleteSelectedElement()
        }
        return
      }

      if (e.key === 'Escape') {
        if (contextMenu) {
          setContextMenu(null)
        } else if (activeSelectedElement) {
          setSelectedElement(null)
        } else if (mode !== 'move') {
          setMode('move')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeSelectedElement, contextMenu, deleteSelectedElement, mode])

  useEffect(() => {
    const svgEl = svgRef.current
    if (!svgEl) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()

      const pointerCanvas = getPointerCanvasPoint(e.clientX, e.clientY, svgEl)
      const cursorX = pointerCanvas.x
      const cursorY = pointerCanvas.y

      const zoomFactor = e.deltaY < 0 ? 1.15 : 1 / 1.15
      const nextZoom = Math.min(4.0, Math.max(0.4, zoomLevel * zoomFactor))
      if (Math.abs(nextZoom - zoomLevel) < 0.001) return

      const oldScale = getCanvasScale(bounds, zoomLevel)
      const newScale = getCanvasScale(bounds, nextZoom)

      const baseMidX = (bounds.minX + bounds.maxX) / 2
      const baseMidY = (bounds.minY + bounds.maxY) / 2

      const worldCursorX = baseMidX + (cursorX - CANVAS_WIDTH / 2) / oldScale
      const worldCursorY = baseMidY - (cursorY - CANVAS_HEIGHT / 2) / oldScale

      const newMidX = worldCursorX - (cursorX - CANVAS_WIDTH / 2) / newScale
      const newMidY = worldCursorY + (cursorY - CANVAS_HEIGHT / 2) / newScale

      const currentPanX = panOffset.x
      const currentPanY = panOffset.y
      const initialBaseMidX = baseMidX - currentPanX
      const initialBaseMidY = baseMidY - currentPanY

      setZoomLevel(nextZoom)
      setPanOffset({
        x: newMidX - initialBaseMidX,
        y: newMidY - initialBaseMidY,
      })
    }

    svgEl.addEventListener('wheel', handleWheel, { passive: false })
    return () => svgEl.removeEventListener('wheel', handleWheel)
  }, [bounds, panOffset, svgRef, zoomLevel])

  const getCanvasPoint = (event: React.PointerEvent<SVGSVGElement>) =>
    getPointerCanvasPoint(event.clientX, event.clientY, event.currentTarget)

  const getWorldPoint = (event: React.PointerEvent<SVGSVGElement>) =>
    canvasToWorld(getCanvasPoint(event), bounds, zoomLevel)

  const getWorldPointRaw = (event: React.PointerEvent<Element>) =>
    canvasToWorldRaw(
      getPointerCanvasPoint(event.clientX, event.clientY, event.currentTarget),
      bounds,
      zoomLevel,
    )

  const resolveRopeSideForHit = (
    c: FlaschenzugConfig,
    existingRope: RopeConfig | undefined,
    hit: CanvasElementHit,
    clickWorldPoint?: CanvasPoint,
  ): RopeSegmentConfig['side'] => {
    if (hit.kind !== 'pulley') return 'none'
    if (ropeSideMode !== 'auto') return ropeSideMode
    const targetPulley = c.pulleys.find(p => p.name === hit.name)
    if (!targetPulley || !clickWorldPoint) {
      return ropeSide === 'ccw' ? 'ccw' : 'cw'
    }
    const lastName = existingRope?.path[existingRope.path.length - 1]?.name
    const prevPulley = lastName ? c.pulleys.find(p => p.name === lastName) : undefined
    const prevAnchor = lastName && !prevPulley ? c.anchors.find(a => a.name === lastName) : undefined
    const prevPoint = prevPulley ?? prevAnchor ?? null
    return inferRopeSide(prevPoint, targetPulley, clickWorldPoint, ropeSide)
  }

  const appendRopePoint = (hit: CanvasElementHit, clickWorldPoint?: CanvasPoint) => {
    if (hit.kind !== 'pulley' && hit.kind !== 'anchor') return
    setCfg(c => {
      const existingRopeId = c.ropes.some(r => r.id === selectedRopeId)
        ? selectedRopeId
        : c.ropes[0]?.id

      if (!existingRopeId) {
        const side = resolveRopeSideForHit(c, undefined, hit, clickWorldPoint)
        const newRope: RopeConfig = {
          id: genId(),
          name: 'Seil 1',
          path: [{ name: hit.name, side }],
          style: 'plain',
          color: 'black',
          width: 1.0,
        }
        setSelectedRopeId(newRope.id)
        return { ...c, ropes: [...c.ropes, newRope] }
      }

      const existingRope = c.ropes.find(r => r.id === existingRopeId)
      const side = resolveRopeSideForHit(c, existingRope, hit, clickWorldPoint)
      return {
        ...c,
        ropes: c.ropes.map(rope => rope.id === existingRopeId
          ? {
            ...rope,
            path: [...rope.path, { name: hit.name, side }],
          }
          : rope),
      }
    })
  }

  const clearActiveRopePath = () => {
    if (!activeRope) return
    setCfg(c => ({
      ...c,
      ropes: c.ropes.map(rope => rope.id === activeRope.id ? { ...rope, path: [] } : rope),
    }))
  }

  const toggleActiveRopeSegmentSide = (segmentIdx: number) => {
    if (!activeRope) return
    setCfg(c => toggleRopeSegmentSide(c, activeRope.id, segmentIdx))
  }

  const removeActiveRopeSegment = (segmentIdx: number) => {
    if (!activeRope) return
    setCfg(c => removeRopeSegment(c, activeRope.id, segmentIdx))
  }

  const removeLastActiveRopePoint = () => {
    if (!activeRope || activeRope.path.length === 0) return
    const lastIdx = activeRope.path.length - 1
    setCfg(c => removeRopeSegment(c, activeRope.id, lastIdx))
  }

  const handleRopeArcClick = (ropeId: string, segmentIdx: number) => {
    setSelectedRopeId(ropeId)
    setCfg(c => toggleRopeSegmentSide(c, ropeId, segmentIdx))
  }

  const addRope = () => {
    setCfg(c => {
      const rope: RopeConfig = {
        id: genId(),
        name: `Seil ${c.ropes.length + 1}`,
        path: [],
        style: 'plain',
        color: 'black',
        width: 1.0,
      }
      setSelectedRopeId(rope.id)
      return { ...c, ropes: [...c.ropes, rope] }
    })
  }

  const resetView = () => {
    setPanOffset({ x: 0, y: 0 })
    setZoomLevel(1.0)
  }

  const handleCanvasPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    setContextMenu(null)
    const canvasPoint = getCanvasPoint(event)
    const hit = findCanvasElementHit(cfg, canvasPoint, bounds, zoomLevel)

    if (mode === 'move') {
      if (hit) {
        if (hit.kind === 'pulley' || hit.kind === 'anchor' || hit.kind === 'mass') {
          setSelectedElement({ kind: hit.kind, id: hit.id })
        }
        if (hit.kind === 'pulley' || hit.kind === 'anchor') {
          setDragging(hit)
          event.currentTarget.setPointerCapture(event.pointerId)
        }
      } else {
        setIsPanning(true)
        panMovedRef.current = false
        setPanStart({
          clientX: event.clientX,
          clientY: event.clientY,
          initialPan: { ...panOffset },
        })
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      return
    }

    if (mode === 'rope') {
      if (hit) appendRopePoint(hit, getWorldPointRaw(event))
      return
    }

    if (mode === 'pulley') {
      if (hit) return
      const point = getWorldPoint(event)
      const newPulley = createPulleyAt(cfg, point)
      setCfg(c => ({ ...c, pulleys: [...c.pulleys, newPulley] }))
      setSelectedElement({ kind: 'pulley', id: newPulley.id })
      return
    }

    if (mode === 'anchor') {
      if (hit) return
      const point = getWorldPoint(event)
      const newAnchor = createAnchorAt(cfg, point)
      setCfg(c => ({ ...c, anchors: [...c.anchors, newAnchor] }))
      setSelectedElement({ kind: 'anchor', id: newAnchor.id })
      return
    }
  }

  const handleElementPointerDown = (
    event: React.PointerEvent<SVGElement>,
    hit: CanvasElementHit,
  ) => {
    if (event.button !== 0) return
    event.stopPropagation()
    setContextMenu(null)

    if (mode === 'move') {
      if (hit.kind === 'pulley' || hit.kind === 'anchor' || hit.kind === 'mass') {
        setSelectedElement({ kind: hit.kind, id: hit.id })
      }
      if (hit.kind === 'pulley' || hit.kind === 'anchor') {
        setDragging(hit)
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      return
    }

    if (mode === 'rope') {
      appendRopePoint(hit, getWorldPointRaw(event))
      return
    }
  }

  const handleManualMountPointerDown = (
    event: React.PointerEvent<SVGElement>,
    mountId: string,
  ) => {
    if (event.button !== 0) return
    event.stopPropagation()
    setContextMenu(null)
    if (mode === 'move') {
      setSelectedElement({ kind: 'manual_mount', id: mountId })
    }
  }

  const handleRopeSegmentClick = (ropeId: string, segmentIndex: number) => {
    setSelectedRopeId(ropeId)
    setSelectedElement({ kind: 'rope_segment', ropeId, segmentIndex })
  }

  const handleCanvasPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (dragging) {
      const point = getWorldPoint(event)
      setCfg(c => ({
        ...c,
        pulleys: dragging.kind === 'pulley'
          ? c.pulleys.map(p => p.id === dragging.id ? { ...p, x: point.x, y: point.y } : p)
          : c.pulleys,
        anchors: dragging.kind === 'anchor'
          ? c.anchors.map(a => a.id === dragging.id ? { ...a, x: point.x, y: point.y } : a)
          : c.anchors,
      }))
      return
    }

    if (isPanning && panStart) {
      const scale = getCanvasScale(bounds, zoomLevel)
      const dxPixels = event.clientX - panStart.clientX
      const dyPixels = event.clientY - panStart.clientY

      if (Math.hypot(dxPixels, dyPixels) > 4) {
        panMovedRef.current = true
      }

      const dxWorld = dxPixels / scale
      const dyWorld = dyPixels / scale

      setPanOffset({
        x: panStart.initialPan.x - dxWorld,
        y: panStart.initialPan.y + dyWorld,
      })
    }
    if (mode === 'rope') {
      const canvasPoint = getCanvasPoint(event)
      setHoverWorldPoint(canvasToWorldRaw(canvasPoint, bounds, zoomLevel))
      const hit = findCanvasElementHit(cfg, canvasPoint, bounds, zoomLevel)
      setHoverTarget(hit && (hit.kind === 'pulley' || hit.kind === 'anchor') ? hit : null)
    } else if (hoverWorldPoint !== null || hoverTarget !== null) {
      setHoverWorldPoint(null)
      setHoverTarget(null)
    }
  }

  const handleCanvasPointerUp = () => {
    if (isPanning && !panMovedRef.current) {
      setSelectedElement(null)
    }
    setDragging(null)
    setIsPanning(false)
    setPanStart(null)
    panMovedRef.current = false
  }

  const handleCanvasPointerLeave = () => {
    handleCanvasPointerUp()
    setHoverWorldPoint(null)
    setHoverTarget(null)
  }

  const handleCanvasContextMenu = (event: React.MouseEvent<SVGSVGElement>) => {
    event.preventDefault()
    const target = event.target as Element
    if (!target.closest('[data-editor-element="true"]')) {
      setContextMenu(null)
    }
  }

  const getContextMenuCoords = (event: React.MouseEvent, menuWidth = 230, menuHeight = 320) => {
    const container = event.currentTarget.closest('.relative') as HTMLElement | null
    const rect = container ? container.getBoundingClientRect() : { left: 0, top: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT }
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    return {
      x: Math.max(10, Math.min(x, (rect.width || CANVAS_WIDTH) - menuWidth - 10)),
      y: Math.max(10, Math.min(y, (rect.height || CANVAS_HEIGHT) - menuHeight - 10)),
    }
  }

  const handlePulleyContextMenu = (event: React.MouseEvent, pulley: PulleyConfig) => {
    event.preventDefault()
    event.stopPropagation()
    setSelectedElement({ kind: 'pulley', id: pulley.id })
    const coords = getContextMenuCoords(event, 240, 360)
    setContextMenu({
      type: 'pulley',
      targetId: pulley.id,
      title: `Rolle: ${pulley.name}`,
      x: coords.x,
      y: coords.y,
    })
  }

  const handleAnchorContextMenu = (event: React.MouseEvent, anchor: AnchorConfig) => {
    event.preventDefault()
    event.stopPropagation()
    setSelectedElement({ kind: 'anchor', id: anchor.id })
    const coords = getContextMenuCoords(event, 230, 290)
    setContextMenu({
      type: 'anchor',
      targetId: anchor.id,
      title: `Punkt: ${anchor.name}`,
      x: coords.x,
      y: coords.y,
    })
  }

  const handleRopeSegmentContextMenu = (event: React.MouseEvent, rope: RopeConfig, segmentIdx: number) => {
    event.preventDefault()
    event.stopPropagation()
    setSelectedRopeId(rope.id)
    setSelectedElement({ kind: 'rope_segment', ropeId: rope.id, segmentIndex: segmentIdx })
    const coords = getContextMenuCoords(event, 240, 340)
    setContextMenu({
      type: 'rope_segment',
      targetId: rope.id,
      segmentIndex: segmentIdx,
      title: `Seil: ${rope.name} (Segment ${segmentIdx + 1})`,
      x: coords.x,
      y: coords.y,
    })
  }

  const closeContextMenu = () => setContextMenu(null)

  return {
    mode,
    setMode,
    zoomLevel,
    setZoomLevel,
    panOffset,
    setPanOffset,
    isPanning,
    dragging,
    resetView,
    selectedRopeId,
    setSelectedRopeId,
    activeRope,
    ropeSide,
    setRopeSide,
    ropeSideMode,
    setRopeSideMode,
    hoverWorldPoint,
    hoverTarget,
    addRope,
    clearActiveRopePath,
    toggleActiveRopeSegmentSide,
    removeActiveRopeSegment,
    removeLastActiveRopePoint,
    handleRopeArcClick,
    bounds,
    grid,
    canvasScale,
    contextMenu,
    setContextMenu,
    closeContextMenu,
    selectedElement: activeSelectedElement,
    setSelectedElement,
    clearSelection,
    deleteSelectedElement,
    handleCanvasPointerDown,
    handleElementPointerDown,
    handleManualMountPointerDown,
    handleRopeSegmentClick,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasPointerLeave,
    handleCanvasContextMenu,
    handlePulleyContextMenu,
    handleAnchorContextMenu,
    handleRopeSegmentContextMenu,
  }
}

export type UseCanvasInteractionResult = ReturnType<typeof useCanvasInteraction>
