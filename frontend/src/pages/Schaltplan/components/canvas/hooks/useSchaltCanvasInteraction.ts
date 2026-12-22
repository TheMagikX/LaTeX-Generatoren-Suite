// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useMemo, useState } from 'react'
import type { CircuitComponent, CircuitNode, SchaltplanConfig } from '../../../typesSchalt'
import {
  type NodeHit,
  type SchaltCanvasMode,
  buildComponentContextTitle,
  clampContextMenuPosition,
  createSchaltNodeAt,
  findSchaltNodeHit,
  getNodeMap,
  getPendingStatusLabel,
  getSchaltCanvasBounds,
  getSchaltGridLines,
  getSchaltPointerCanvasPoint,
  schaltCanvasToWorld,
} from '../../../utilsSchaltCanvas'
import type { ContextMenuState } from '../types'
import { useSchaltCanvasActions } from './useSchaltCanvasActions'
import { useSchaltPanning } from './useSchaltPanning'

interface UseSchaltCanvasInteractionOptions {
  config: SchaltplanConfig
  setConfig: React.Dispatch<React.SetStateAction<SchaltplanConfig>>
}

export function useSchaltCanvasInteraction({ config, setConfig }: UseSchaltCanvasInteractionOptions) {
  const [mode, setMode] = useState<SchaltCanvasMode>('component')
  const [componentType, setComponentType] = useState('Draht (Verbindung)')
  const [componentLabel, setComponentLabel] = useState('')
  const [componentValue, setComponentValue] = useState('')
  const [pendingNode, setPendingNode] = useState<NodeHit | null>(null)
  const [dragging, setDragging] = useState<NodeHit | null>(null)
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)

  const panning = useSchaltPanning()

  const isEmpty = config.nodes.length === 0 && config.components.length === 0
  const [wasEmpty, setWasEmpty] = useState(isEmpty)
  if (isEmpty && !wasEmpty) {
    setWasEmpty(true)
    panning.resetPan()
    setPendingNode(null)
    setContextMenu(null)
  } else if (!isEmpty && wasEmpty) {
    setWasEmpty(false)
  }

  const actions = useSchaltCanvasActions({
    setConfig,
    onNodeRemoved: nodeName => {
      setPendingNode(prev => (prev?.name === nodeName ? null : prev))
      setDragging(prev => (prev?.name === nodeName ? null : prev))
      setContextMenu(null)
    },
    onNodeRenamed: (oldName, newName) => {
      setPendingNode(prev => (prev?.name === oldName ? { ...prev, name: newName } : prev))
      setDragging(prev => (prev?.name === oldName ? { ...prev, name: newName } : prev))
      setContextMenu(prev =>
        prev && prev.type === 'node' && prev.targetId === oldName
          ? { ...prev, targetId: newName, title: `Knoten ${newName}` }
          : prev,
      )
    },
    onComponentRemoved: () => {
      setContextMenu(null)
    },
  })

  const bounds = useMemo(() => getSchaltCanvasBounds(config, panning.panOffset), [config, panning.panOffset])
  const grid = useMemo(() => getSchaltGridLines(bounds), [bounds])
  const nodeMap = useMemo(() => getNodeMap(config.nodes), [config.nodes])

  const getCanvasPoint = (event: React.PointerEvent<SVGSVGElement>) =>
    getSchaltPointerCanvasPoint(event.clientX, event.clientY, event.currentTarget)

  const getWorldPoint = (event: React.PointerEvent<SVGSVGElement>) =>
    schaltCanvasToWorld(getCanvasPoint(event), bounds)

  const handleComponentTarget = (target: NodeHit) => {
    const draft = { type: componentType, label: componentLabel, value: componentValue }
    if (componentType === 'Masse (Ground)') {
      actions.createComponent(target.name, '', draft)
      setPendingNode(null)
      return
    }

    if (!pendingNode) {
      setPendingNode(target)
      return
    }

    actions.createComponent(pendingNode.name, target.name, draft)
    setPendingNode(null)
  }

  const handleModeChange = (nextMode: SchaltCanvasMode) => {
    setMode(nextMode)
    setPendingNode(null)
    setContextMenu(null)
  }

  const handleComponentTypeChange = (nextType: string) => {
    setComponentType(nextType)
    setPendingNode(null)
  }

  const clearPendingNode = () => setPendingNode(null)

  const handleNodePointerDown = (event: React.PointerEvent, node: CircuitNode) => {
    if (event.button !== 0) return
    event.stopPropagation()
    setContextMenu(null)

    const hit = { id: node.id, name: node.name }

    if (mode === 'move') {
      setDragging(hit)
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }

    if (mode === 'component') {
      handleComponentTarget(hit)
    }
  }

  const handleCanvasPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    setContextMenu(null)
    const canvasPoint = getCanvasPoint(event)
    const hit = findSchaltNodeHit(config, canvasPoint, bounds)

    if (mode === 'move') {
      if (hit) {
        setDragging(hit)
        event.currentTarget.setPointerCapture(event.pointerId)
      } else {
        panning.startPan(event.clientX, event.clientY)
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      return
    }

    if (mode === 'node') {
      if (hit) return
      const worldPoint = getWorldPoint(event)
      setConfig(prev => ({ ...prev, nodes: [...prev.nodes, createSchaltNodeAt(prev, worldPoint)] }))
      return
    }

    if (mode === 'component') {
      let target = hit
      if (!target) {
        const worldPoint = getWorldPoint(event)
        const newNode = createSchaltNodeAt(config, worldPoint)
        setConfig(prev => ({ ...prev, nodes: [...prev.nodes, newNode] }))
        target = { id: newNode.id, name: newNode.name }
      }
      handleComponentTarget(target)
      return
    }
  }

  const handleCanvasPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (dragging) {
      const point = getWorldPoint(event)
      setConfig(prev => ({
        ...prev,
        nodes: prev.nodes.map(node => (node.id === dragging.id ? { ...node, x: point.x, y: point.y } : node)),
      }))
      return
    }

    if (panning.isPanning) {
      panning.updatePan(event.clientX, event.clientY, bounds)
    }
  }

  const handleCanvasPointerUp = () => {
    setDragging(null)
    panning.stopPan()
  }

  const handleComponentContextMenu = (event: React.MouseEvent, component: CircuitComponent) => {
    event.preventDefault()
    event.stopPropagation()
    const svg = event.currentTarget.closest('svg')
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const { x, y } = clampContextMenuPosition(event.clientX - rect.left, event.clientY - rect.top, 220, 210)

    setContextMenu({
      type: 'component',
      targetId: component.id,
      title: buildComponentContextTitle(component),
      x,
      y,
    })
  }

  const handleNodeContextMenu = (event: React.MouseEvent, nodeName: string) => {
    event.preventDefault()
    event.stopPropagation()
    const svg = event.currentTarget.closest('svg')
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const { x, y } = clampContextMenuPosition(event.clientX - rect.left, event.clientY - rect.top, 180, 100)

    setContextMenu({
      type: 'node',
      targetId: nodeName,
      title: `Knoten ${nodeName}`,
      x,
      y,
    })
  }

  const handleCanvasContextMenu = (event: React.MouseEvent<SVGSVGElement>) => {
    event.preventDefault()
    const canvasPoint = getSchaltPointerCanvasPoint(event.clientX, event.clientY, event.currentTarget)
    const hitNode = findSchaltNodeHit(config, canvasPoint, bounds)
    if (hitNode) {
      const rect = event.currentTarget.getBoundingClientRect()
      const { x, y } = clampContextMenuPosition(event.clientX - rect.left, event.clientY - rect.top, 180, 100)
      setContextMenu({
        type: 'node',
        targetId: hitNode.name,
        title: `Knoten ${hitNode.name}`,
        x,
        y,
      })
      return
    }

    setContextMenu(null)
  }

  const pendingLabel = getPendingStatusLabel(pendingNode, componentType)

  return {
    mode,
    componentType,
    componentLabel,
    componentValue,
    pendingNode,
    dragging,
    contextMenu,
    isPanning: panning.isPanning,
    hasPanOffset: panning.hasPanOffset,
    resetPan: panning.resetPan,
    bounds,
    grid,
    nodeMap,
    pendingLabel,
    handleModeChange,
    handleComponentTypeChange,
    setComponentLabel,
    setComponentValue,
    clearPendingNode,
    handleNodePointerDown,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleComponentContextMenu,
    handleNodeContextMenu,
    handleCanvasContextMenu,
    ...actions,
  }
}
