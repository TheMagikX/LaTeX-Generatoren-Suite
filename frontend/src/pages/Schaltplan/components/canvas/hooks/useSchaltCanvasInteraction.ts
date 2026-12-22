// SPDX-License-Identifier: AGPL-3.0-or-later

import React, { useEffect, useMemo, useState } from 'react'
import type { CircuitComponent, CircuitNode, SchaltplanConfig } from '../../../typesSchalt'
import {
  type CanvasBounds,
  type CanvasPoint,
  type NodeHit,
  type SchaltCanvasMode,
  buildComponentContextTitle,
  clampContextMenuPosition,
  createSchaltNodeAt,
  findSchaltNodeHit,
  getDefaultLabelForType,
  getNextComponentLabel,
  getNodeMap,
  getPendingStatusLabel,
  getSchaltCanvasBounds,
  getSchaltGridLines,
  getSchaltPointerCanvasPoint,
  schaltCanvasToWorld,
} from '../../../utilsSchaltCanvas'
import type { ContextMenuState, SelectedElement } from '../types'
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
  const [hoverWorldPoint, setHoverWorldPoint] = useState<CanvasPoint | null>(null)
  const [chainMode, setChainMode] = useState(false)
  const [selected, setSelected] = useState<SelectedElement | null>(null)
  const [spacePressed, setSpacePressed] = useState(false)
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [frozenBounds, setFrozenBounds] = useState<CanvasBounds | null>(null)

  const panning = useSchaltPanning()

  const isEmpty = config.nodes.length === 0 && config.components.length === 0
  const [wasEmpty, setWasEmpty] = useState(isEmpty)
  if (isEmpty && !wasEmpty) {
    setWasEmpty(true)
    panning.resetPan()
    setPendingNode(null)
    setSelected(null)
    setContextMenu(null)
  } else if (!isEmpty && wasEmpty) {
    setWasEmpty(false)
  }

  const actions = useSchaltCanvasActions({
    setConfig,
    onNodeRemoved: nodeName => {
      setPendingNode(prev => (prev?.name === nodeName ? null : prev))
      setDragging(prev => (prev?.name === nodeName ? null : prev))
      setSelected(prev => (prev?.type === 'node' && prev.name === nodeName ? null : prev))
      setContextMenu(null)
    },
    onNodeRenamed: (oldName, newName) => {
      setPendingNode(prev => (prev?.name === oldName ? { ...prev, name: newName } : prev))
      setDragging(prev => (prev?.name === oldName ? { ...prev, name: newName } : prev))
      setSelected(prev => (prev?.type === 'node' && prev.name === oldName ? { ...prev, name: newName } : prev))
      setContextMenu(prev =>
        prev && prev.type === 'node' && prev.targetId === oldName
          ? { ...prev, targetId: newName, title: `Knoten ${newName}` }
          : prev,
      )
    },
    onComponentRemoved: componentId => {
      setSelected(prev => (prev?.type === 'component' && prev.id === componentId ? null : prev))
      setContextMenu(null)
    },
  })

  const computedBounds = useMemo(() => getSchaltCanvasBounds(config, panning.panOffset), [config, panning.panOffset])
  const bounds = dragging && frozenBounds ? frozenBounds : computedBounds
  const grid = useMemo(() => getSchaltGridLines(bounds), [bounds])
  const nodeMap = useMemo(() => getNodeMap(config.nodes), [config.nodes])

  const getCanvasPoint = (event: React.PointerEvent<SVGSVGElement>) =>
    getSchaltPointerCanvasPoint(event.clientX, event.clientY, event.currentTarget)

  const getWorldPoint = (event: React.PointerEvent<SVGSVGElement>) =>
    schaltCanvasToWorld(getCanvasPoint(event), bounds)

  const handleComponentTarget = (target: NodeHit, shiftKey = false) => {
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

    if (pendingNode.name !== target.name) {
      actions.createComponent(pendingNode.name, target.name, draft)
      if (componentLabel.trim()) {
        setComponentLabel(prev => getNextComponentLabel(prev, config.components))
      }
    }

    if (chainMode || shiftKey) {
      setPendingNode(target)
    } else {
      setPendingNode(null)
    }
  }

  const handleModeChange = (nextMode: SchaltCanvasMode) => {
    setMode(nextMode)
    setPendingNode(null)
    setContextMenu(null)
    if (nextMode === 'move') setHoverWorldPoint(null)
  }

  const handleComponentTypeChange = (nextType: string) => {
    setMode('component')
    setComponentType(nextType)
    setComponentLabel(getDefaultLabelForType(nextType, config.components))
    setPendingNode(null)
    setContextMenu(null)
  }

  const isTypingTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false
    const tag = target.tagName.toLowerCase()
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.code === 'Space') {
        event.preventDefault()
        setSpacePressed(true)
        return
      }

      if (event.key === 'Escape') {
        setPendingNode(null)
        setContextMenu(null)
        setSelected(null)
        return
      }

      if (event.key === '1') {
        setMode('move')
        setPendingNode(null)
        setContextMenu(null)
        setHoverWorldPoint(null)
        return
      }

      if (event.key === '2') {
        setMode('node')
        setPendingNode(null)
        setContextMenu(null)
        return
      }

      if (event.key === '3') {
        setMode('component')
        setPendingNode(null)
        setContextMenu(null)
        return
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (!selected) return
        event.preventDefault()
        if (selected.type === 'node') {
          actions.removeNode(selected.name)
        } else {
          actions.removeComponent(selected.id)
        }
        return
      }

      if (event.key.toLowerCase() === 'r' && selected?.type === 'component') {
        const comp = config.components.find(c => c.id === selected.id)
        if (comp && comp.type_name !== 'Masse (Ground)') {
          event.preventDefault()
          actions.reverseComponent(comp.id)
        }
      }
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        setSpacePressed(false)
      }
    }

    const handleBlur = () => setSpacePressed(false)

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [actions, config.components, selected])

  const toggleChainMode = () => setChainMode(prev => !prev)

  const clearPendingNode = () => setPendingNode(null)

  const handleNodePointerDown = (event: React.PointerEvent, node: CircuitNode) => {
    if (event.button !== 0) return
    event.stopPropagation()
    setContextMenu(null)

    if (spacePressed) {
      panning.startPan(event.clientX, event.clientY)
      const svg = event.currentTarget.closest('svg')
      svg?.setPointerCapture(event.pointerId)
      return
    }

    const hit = { id: node.id, name: node.name }

    if (mode === 'move') {
      setSelected({ type: 'node', id: node.id, name: node.name })
      setFrozenBounds(bounds)
      setDragging(hit)
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }

    if (mode === 'component') {
      handleComponentTarget(hit, event.shiftKey)
    }
  }

  const handleComponentPointerDown = (event: React.PointerEvent, component: CircuitComponent) => {
    if (event.button !== 0) return
    event.stopPropagation()
    setContextMenu(null)

    if (spacePressed) {
      panning.startPan(event.clientX, event.clientY)
      const svg = event.currentTarget.closest('svg')
      svg?.setPointerCapture(event.pointerId)
      return
    }

    if (mode === 'move') {
      setSelected({ type: 'component', id: component.id })
    }
  }

  const handleCanvasPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    setContextMenu(null)

    if (spacePressed) {
      panning.startPan(event.clientX, event.clientY)
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }

    const canvasPoint = getCanvasPoint(event)
    const hit = findSchaltNodeHit(config, canvasPoint, bounds)

    if (mode === 'move') {
      if (hit) {
        setSelected({ type: 'node', id: hit.id, name: hit.name })
        setFrozenBounds(bounds)
        setDragging(hit)
        event.currentTarget.setPointerCapture(event.pointerId)
      } else {
        setSelected(null)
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
      handleComponentTarget(target, event.shiftKey)
      return
    }
  }

  const handleCanvasPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (dragging) {
      const activeBounds = frozenBounds ?? bounds
      const point = schaltCanvasToWorld(getCanvasPoint(event), activeBounds)
      setConfig(prev => ({
        ...prev,
        nodes: prev.nodes.map(node => (node.id === dragging.id ? { ...node, x: point.x, y: point.y } : node)),
      }))
      return
    }

    if (panning.isPanning) {
      panning.updatePan(event.clientX, event.clientY, bounds)
      return
    }

    if (mode === 'node' || mode === 'component') {
      const canvasPoint = getCanvasPoint(event)
      const hit = findSchaltNodeHit(config, canvasPoint, bounds)
      if (hit) {
        const hitNode = nodeMap.get(hit.name)
        setHoverWorldPoint(hitNode ? { x: hitNode.x, y: hitNode.y } : schaltCanvasToWorld(canvasPoint, bounds))
      } else {
        setHoverWorldPoint(schaltCanvasToWorld(canvasPoint, bounds))
      }
    }
  }

  const handleCanvasPointerUp = () => {
    setFrozenBounds(null)
    setDragging(null)
    panning.stopPan()
  }

  const handleCanvasPointerLeave = () => {
    setHoverWorldPoint(null)
    handleCanvasPointerUp()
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
    hoverWorldPoint,
    chainMode,
    selected,
    setSelected,
    spacePressed,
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
    toggleChainMode,
    setComponentLabel,
    setComponentValue,
    clearPendingNode,
    handleNodePointerDown,
    handleComponentPointerDown,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasPointerLeave,
    handleComponentContextMenu,
    handleNodeContextMenu,
    handleCanvasContextMenu,
    ...actions,
  }
}
