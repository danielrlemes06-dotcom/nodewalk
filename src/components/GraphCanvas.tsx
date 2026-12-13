import { useCallback, useEffect, useRef, useState } from 'react'
import type { AlgorithmStep, Graph, GraphEdge, GraphNode } from '../core/types'
import { screenToSvgPoint } from '../core/utils'
import type { EditorMode, SvgPoint } from '../hooks/useGraphEditor'
import { parseSets, setColorAt } from './setPalette'

type NodeState = NonNullable<AlgorithmStep['nodeStates'][string]>
type EdgeState = NonNullable<AlgorithmStep['edgeStates'][string]>

interface GraphCanvasProps {
  graph: Graph
  mode: EditorMode
  selectedNodeId: string | null
  selectedEdgeId: string | null
  draggingNodeId: string | null
  pendingEdgeSourceId: string | null
  pendingEdgePointer: SvgPoint | null
  /** Quando presente, o canvas renderiza no modo visualização do algoritmo (somente leitura). */
  activeStep: AlgorithmStep | null
  readOnly: boolean
  /** Nó inicial selecionado para execução de algoritmo (destaque visual). */
  startNodeId?: string | null
  /** Nó destino opcional (destaque visual diferente do inicial). */
  targetNodeId?: string | null
  onSelectNode: (nodeId: string | null) => void
  onSelectEdge: (edgeId: string | null) => void
  onCreateNode: (x: number, y: number) => void
  onStartDragNode: (nodeId: string, pointerX: number, pointerY: number) => void
  onMoveDragNode: (pointerX: number, pointerY: number) => void
  onStopDragNode: () => void
  onDeleteSelected: () => void
  onNodeClickInEdgeMode: (nodeId: string) => void
  onUpdatePendingEdgePointer: (point: SvgPoint | null) => void
  onCancelPendingEdge: () => void
  onSetEdgeWeight: (edgeId: string, weight: number) => void
}

const NODE_RADIUS = 24

const NODE_PALETTE: Record<NodeState, { fill: string; stroke: string; label: string }> = {
  default: { fill: 'var(--node-default-fill)', stroke: 'var(--node-default-stroke)', label: 'Padrão' },
  queued: { fill: 'var(--node-queued-fill)', stroke: 'var(--node-queued-stroke)', label: 'Na fila/pilha' },
  active: { fill: 'var(--node-active-fill)', stroke: 'var(--node-active-stroke)', label: 'Ativo' },
  visited: { fill: 'var(--node-visited-fill)', stroke: 'var(--node-visited-stroke)', label: 'Visitado' },
  done: { fill: 'var(--node-done-fill)', stroke: 'var(--node-done-stroke)', label: 'Concluído' },
}

const EDGE_PALETTE: Record<EdgeState, { stroke: string; label: string }> = {
  default: { stroke: 'var(--edge-default)', label: 'Padrão' },
  queued: { stroke: 'var(--edge-queued)', label: 'Na fila' },
  active: { stroke: 'var(--edge-active)', label: 'Ativa' },
  selected: { stroke: 'var(--edge-selected)', label: 'Selecionada' },
  rejected: { stroke: 'var(--edge-rejected)', label: 'Rejeitada' },
  path: { stroke: 'var(--edge-path)', label: 'Caminho/árvore' },
}

/** Converte coordenadas de tela (clientX/clientY) para coordenadas do SVG. */
function clientPointToSvg(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const ctm = svg.getScreenCTM()
  if (ctm) {
    const point = svg.createSVGPoint()
    point.x = clientX
    point.y = clientY
    const transformed = point.matrixTransform(ctm.inverse())
    return { x: transformed.x, y: transformed.y }
  }

  const rect = svg.getBoundingClientRect()
  const viewBox = svg.viewBox.baseVal
  return screenToSvgPoint(
    clientX,
    clientY,
    { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    {
      x: viewBox?.x || 0,
      y: viewBox?.y || 0,
      width: viewBox?.width || rect.width || 1,
      height: viewBox?.height || rect.height || 1,
    },
  )
}

function getNodeById(graph: Graph, nodeId: string): GraphNode | undefined {
  return graph.nodes.find((node) => node.id === nodeId)
}

function normalize(dx: number, dy: number): { x: number; y: number; len: number } {
  const len = Math.hypot(dx, dy) || 1
  return { x: dx / len, y: dy / len, len }
}

function getParallelEdgeInfo(graph: Graph, edge: GraphEdge): { offsetIndex: number; pairCount: number } {
  if (edge.source === edge.target) return { offsetIndex: 0, pairCount: 1 }
  const family = graph.edges.filter((candidate) => {
    if (candidate.source === candidate.target) return false
    return (
      (candidate.source === edge.source && candidate.target === edge.target) ||
      (candidate.source === edge.target && candidate.target === edge.source)
    )
  })
  if (family.length <= 1) return { offsetIndex: 0, pairCount: family.length || 1 }
  const sorted = [...family].sort((a, b) => {
    const ka = `${a.source}->${a.target}#${a.id}`
    const kb = `${b.source}->${b.target}#${b.id}`
    return ka.localeCompare(kb)
  })
  const index = sorted.findIndex((item) => item.id === edge.id)
  return { offsetIndex: index === -1 ? 0 : index, pairCount: sorted.length }
}

function getEdgeGeometry(
  graph: Graph,
  edge: GraphEdge,
): { d: string; labelX: number; labelY: number } | null {
  const source = getNodeById(graph, edge.source)
  const target = getNodeById(graph, edge.target)
  if (!source || !target) return null

  if (edge.source === edge.target) {
    const r = NODE_RADIUS
    const x = source.x
    const y = source.y - r
    const c1x = x - 38
    const c1y = y - 55
    const c2x = x + 38
    const c2y = y - 55
    return { d: `M ${x} ${y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x} ${y}`, labelX: x, labelY: y - 52 }
  }

  const dx = target.x - source.x
  const dy = target.y - source.y
  const { x: ux, y: uy, len } = normalize(dx, dy)
  const nx = -uy
  const ny = ux

  const { offsetIndex, pairCount } = getParallelEdgeInfo(graph, edge)
  const curveMagnitude = pairCount > 1 ? (offsetIndex === 0 ? -26 : 26) : 0

  const startX = source.x + ux * NODE_RADIUS
  const startY = source.y + uy * NODE_RADIUS
  const endMargin = graph.directed ? NODE_RADIUS + 9 : NODE_RADIUS
  const endX = target.x - ux * endMargin
  const endY = target.y - uy * endMargin

  if (Math.abs(curveMagnitude) < 0.001) {
    return {
      d: `M ${startX} ${startY} L ${endX} ${endY}`,
      labelX: (startX + endX) / 2 + nx * 10,
      labelY: (startY + endY) / 2 + ny * 10,
    }
  }

  const midX = (source.x + target.x) / 2 + nx * curveMagnitude
  const midY = (source.y + target.y) / 2 + ny * curveMagnitude
  const cpx = midX + nx * curveMagnitude * 0.2
  const cpy = midY + ny * curveMagnitude * 0.2
  const labelX = 0.25 * startX + 0.5 * cpx + 0.25 * endX
  const labelY = 0.25 * startY + 0.5 * cpy + 0.25 * endY

  const endTangentX = endX - cpx
  const endTangentY = endY - cpy
  const endTan = normalize(endTangentX, endTangentY)
  const adjustedEndX = endX - endTan.x * (graph.directed ? 2 : 0)
  const adjustedEndY = endY - endTan.y * (graph.directed ? 2 : 0)
  const safeEndX = len < NODE_RADIUS * 2.5 ? endX : adjustedEndX
  const safeEndY = len < NODE_RADIUS * 2.5 ? endY : adjustedEndY

  return { d: `M ${startX} ${startY} Q ${cpx} ${cpy}, ${safeEndX} ${safeEndY}`, labelX, labelY }
}

function getExtraStringList(extra: Record<string, unknown> | undefined, key: string): string[] {
  const raw = extra?.[key]
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is string => typeof item === 'string')
}

function getExtraEdgeColors(
  extra: Record<string, unknown> | undefined,
): Record<string, string> | null {
  const raw = extra?.edgeColors
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const colors: Record<string, string> = {}
  for (const [edgeId, color] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof color === 'string') colors[edgeId] = color
  }
  return Object.keys(colors).length > 0 ? colors : null
}

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  const tag = element?.tagName?.toLowerCase()
  return tag === 'input' || tag === 'textarea' || Boolean(element?.isContentEditable)
}

export function GraphCanvas({
  graph,
  mode,
  selectedNodeId,
  selectedEdgeId,
  draggingNodeId,
  pendingEdgeSourceId,
  pendingEdgePointer,
  activeStep,
  readOnly,
  startNodeId = null,
  targetNodeId = null,
  onSelectNode,
  onSelectEdge,
  onCreateNode,
  onStartDragNode,
  onMoveDragNode,
  onStopDragNode,
  onDeleteSelected,
  onNodeClickInEdgeMode,
  onUpdatePendingEdgePointer,
  onCancelPendingEdge,
  onSetEdgeWeight,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const activePointerIdRef = useRef<number | null>(null)
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null)
  const [editingWeightValue, setEditingWeightValue] = useState('')
  // Evita exibir editor de peso caso o canvas entre em modo somente leitura.
  const effectiveEditingEdgeId = readOnly ? null : editingEdgeId

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return

      if (event.key === 'Escape') {
        if (effectiveEditingEdgeId) {
          setEditingEdgeId(null)
          return
        }
        if (pendingEdgeSourceId) {
          onCancelPendingEdge()
        }
        return
      }

      if (readOnly) return
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      onDeleteSelected()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [effectiveEditingEdgeId, onCancelPendingEdge, onDeleteSelected, pendingEdgeSourceId, readOnly])

  // Se entrar em modo somente leitura, cancela captura de ponteiro ativa.
  useEffect(() => {
    if (!readOnly) return
    activePointerIdRef.current = null
  }, [readOnly])

  const getSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current
    if (!svg) return null
    return clientPointToSvg(svg, clientX, clientY)
  }, [])

  const handleSvgPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.target !== event.currentTarget) return
    const point = getSvgPoint(event.clientX, event.clientY)
    if (!point) return

    if (readOnly) {
      onSelectNode(null)
      onSelectEdge(null)
      return
    }

    if (mode === 'node') {
      onCreateNode(point.x, point.y)
      return
    }

    if (mode === 'edge' && pendingEdgeSourceId) {
      onCancelPendingEdge()
      return
    }

    onSelectNode(null)
    onSelectEdge(null)
  }

  const handleNodePointerDown = (event: React.PointerEvent<SVGGElement>, nodeId: string) => {
    event.stopPropagation()
    if (readOnly) return

    const point = getSvgPoint(event.clientX, event.clientY)
    if (!point) return

    if (mode === 'edge') {
      onNodeClickInEdgeMode(nodeId)
      onUpdatePendingEdgePointer(point)
      return
    }

    onSelectNode(nodeId)
    onStartDragNode(nodeId, point.x, point.y)
    activePointerIdRef.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const point = getSvgPoint(event.clientX, event.clientY)
    if (!point) return

    if (!readOnly && mode === 'edge' && pendingEdgeSourceId) {
      onUpdatePendingEdgePointer(point)
    }

    if (activePointerIdRef.current !== event.pointerId || !draggingNodeId || readOnly) return
    onMoveDragNode(point.x, point.y)
  }

  const finishPointerInteraction = (event: React.PointerEvent<SVGSVGElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return
    activePointerIdRef.current = null
    onStopDragNode()
  }

  const commitEdgeWeight = () => {
    if (!effectiveEditingEdgeId) return
    const trimmed = editingWeightValue.trim()
    if (trimmed === '') {
      setEditingEdgeId(null)
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) {
      setEditingEdgeId(null)
      return
    }
    onSetEdgeWeight(effectiveEditingEdgeId, parsed)
    setEditingEdgeId(null)
  }

  const pendingSourceNode = pendingEdgeSourceId ? getNodeById(graph, pendingEdgeSourceId) : undefined
  const showStepColors = activeStep !== null
  const distances = activeStep?.structures?.distances
  const updatedNodeId =
    typeof activeStep?.structures?.extra?.updatedNodeId === 'string'
      ? activeStep.structures.extra.updatedNodeId
      : null
  const sets = parseSets(activeStep?.structures?.extra)
  const setsLabel =
    typeof activeStep?.structures?.extra?.setsLabel === 'string'
      ? activeStep.structures.extra.setsLabel
      : 'conjuntos do Union-Find'
  const customEdgeColors = getExtraEdgeColors(activeStep?.structures?.extra)
  const branchVertices = new Set(
    getExtraStringList(activeStep?.structures?.extra, 'branchVertices'),
  )
  const setColorByNode = new Map<string, string>()
  if (sets) {
    sets.forEach((group, index) => {
      const color = setColorAt(index)
      for (const nodeId of group) setColorByNode.set(nodeId, color)
    })
  }

  return (
    <div className="relative h-full w-full">
      <svg
        ref={svgRef}
        className="h-full w-full touch-none select-none"
        style={{ backgroundColor: 'var(--canvas-bg)' }}
        viewBox="0 0 1200 800"
        role="img"
        aria-label="Editor de grafo"
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerInteraction}
        onPointerCancel={finishPointerInteraction}
        onPointerLeave={finishPointerInteraction}
      >
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              style={{ stroke: 'var(--grid-line)' }}
              strokeWidth="1"
            />
          </pattern>
          <marker id="arrowhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--arrowhead-default)' }} />
          </marker>
          <marker id="arrowhead-selected" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--arrowhead-selected)' }} />
          </marker>
          <marker id="arrowhead-queued" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--arrowhead-queued)' }} />
          </marker>
          <marker id="arrowhead-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--arrowhead-active)' }} />
          </marker>
          <marker id="arrowhead-path" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--arrowhead-path)' }} />
          </marker>
          <marker id="arrowhead-edge-selected" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--arrowhead-edge-selected)' }} />
          </marker>
          <marker id="arrowhead-rejected" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--arrowhead-rejected)' }} />
          </marker>
        </defs>

        <rect x="0" y="0" width="1200" height="800" fill="url(#grid)" />

        <g aria-label="Arestas">
          {graph.edges.map((edge) => {
            const geometry = getEdgeGeometry(graph, edge)
            if (!geometry) return null
            const isSelected = edge.id === selectedEdgeId
            const stepEdgeState: EdgeState = (activeStep?.edgeStates[edge.id] as EdgeState | undefined) ?? 'default'

            let stroke = isSelected ? 'var(--focus-ring)' : 'var(--edge-default)'
            let markerEnd: string | undefined = graph.directed
              ? isSelected
                ? 'url(#arrowhead-selected)'
                : 'url(#arrowhead)'
              : undefined

            if (showStepColors) {
              stroke = EDGE_PALETTE[stepEdgeState].stroke
              if (graph.directed) {
                const markerByState: Record<EdgeState, string> = {
                  default: 'url(#arrowhead)',
                  queued: 'url(#arrowhead-queued)',
                  active: 'url(#arrowhead-active)',
                  selected: 'url(#arrowhead-edge-selected)',
                  rejected: 'url(#arrowhead-rejected)',
                  path: 'url(#arrowhead-path)',
                }
                markerEnd = markerByState[stepEdgeState]
              }
            }

            const customColor = showStepColors ? customEdgeColors?.[edge.id] : undefined
            if (customColor) stroke = customColor

            const isRejected = showStepColors && stepEdgeState === 'rejected'

            return (
              <g key={edge.id}>
                <path
                  d={geometry.d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  onPointerDown={(event) => {
                    if (readOnly) return
                    event.stopPropagation()
                    onSelectEdge(edge.id)
                  }}
                  className={readOnly ? undefined : 'cursor-pointer'}
                />
                <path
                  d={geometry.d}
                  fill="none"
                  strokeWidth={
                    showStepColors && stepEdgeState === 'path'
                      ? 4
                      : isSelected || (showStepColors && stepEdgeState !== 'default')
                        ? 2.8
                        : 2
                  }
                  strokeLinecap="round"
                  strokeDasharray={isRejected ? '6 5' : undefined}
                  markerEnd={markerEnd}
                  style={{ pointerEvents: 'none', stroke, transition: 'stroke 220ms ease, stroke-width 220ms ease, opacity 220ms ease', opacity: isRejected ? 0.75 : 1 }}
                />

                {graph.weighted && (
                  <g>
                    <rect
                      x={geometry.labelX - 14}
                      y={geometry.labelY - 10}
                      width={28}
                      height={20}
                      rx={6}
                      fillOpacity={0.9}
                      strokeWidth={1}
                      style={{
                        fill: 'var(--weight-box-fill)',
                        stroke:
                          isSelected && !showStepColors
                            ? 'var(--focus-ring)'
                            : 'var(--weight-box-stroke)',
                      }}
                      onDoubleClick={(event) => {
                        if (readOnly) return
                        event.stopPropagation()
                        setEditingEdgeId(edge.id)
                        setEditingWeightValue(String(edge.weight ?? 1))
                      }}
                      onPointerDown={(event) => {
                        if (readOnly) return
                        event.stopPropagation()
                        onSelectEdge(edge.id)
                      }}
                      className={readOnly ? undefined : 'cursor-text'}
                    />
                    <text
                      x={geometry.labelX}
                      y={geometry.labelY + 0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="text-[11px] font-medium"
                      style={{ pointerEvents: 'none', userSelect: 'none', fill: 'var(--node-label)' }}
                    >
                      {edge.weight ?? 1}
                    </text>
                  </g>
                )}
              </g>
            )
          })}

          {!readOnly && mode === 'edge' && pendingSourceNode && pendingEdgePointer && (
            <line
              x1={pendingSourceNode.x}
              y1={pendingSourceNode.y}
              x2={pendingEdgePointer.x}
              y2={pendingEdgePointer.y}
              strokeWidth={2}
              strokeDasharray="6 6"
              strokeLinecap="round"
              style={{ pointerEvents: 'none', stroke: 'var(--focus-ring)' }}
            />
          )}
        </g>

        <g aria-label="Nós">
          {graph.nodes.map((node) => {
            const isSelected = node.id === selectedNodeId
            const isDragging = node.id === draggingNodeId
            const isPendingSource = node.id === pendingEdgeSourceId
            const isStartNode = node.id === startNodeId
            const isTargetNode = node.id === targetNodeId
            const stepNodeState: NodeState = (activeStep?.nodeStates[node.id] as NodeState | undefined) ?? 'default'

            const distance = distances?.[node.id]
            const hasDistance =
              distances !== undefined && Object.prototype.hasOwnProperty.call(distances, node.id)
            const distanceText =
              hasDistance && distance !== undefined && Number.isFinite(distance)
                ? String(distance)
                : '∞'
            const isDistanceUpdated = updatedNodeId === node.id
            const badgeWidth = Math.max(30, distanceText.length * 8 + 14)

            const setColor = setColorByNode.get(node.id)
            const palette = setColor
              ? { fill: `${setColor}26`, stroke: setColor }
              : showStepColors
                ? NODE_PALETTE[stepNodeState]
                : {
                    fill:
                      isSelected || isPendingSource
                        ? 'var(--node-selected-fill)'
                        : isTargetNode
                          ? 'var(--target-fill)'
                          : isStartNode
                            ? 'var(--start-fill)'
                            : 'var(--node-default-fill)',
                    stroke:
                      isSelected || isPendingSource
                        ? 'var(--node-selected-stroke)'
                        : isTargetNode
                          ? 'var(--target-stroke)'
                          : isStartNode
                            ? 'var(--start-stroke)'
                            : 'var(--node-default-stroke)',
                  }

            const strokeWidth =
              showStepColors && stepNodeState === 'active'
                ? 3
                : isSelected ||
                    isPendingSource ||
                    isTargetNode ||
                    setColor !== undefined ||
                    (!showStepColors && isStartNode)
                  ? 3
                  : 2

            return (
              <g
                key={node.id}
                transform={`translate(${node.x} ${node.y})`}
                onPointerDown={(event) => handleNodePointerDown(event, node.id)}
                className={
                  readOnly
                    ? 'cursor-default'
                    : mode === 'edge'
                      ? 'cursor-crosshair'
                      : 'cursor-grab active:cursor-grabbing'
                }
              >
                <circle
                  r={NODE_RADIUS}
                  strokeWidth={strokeWidth}
                  style={{
                    fill: palette.fill,
                    stroke: palette.stroke,
                    transition: 'fill 220ms ease, stroke 220ms ease, stroke-width 220ms ease',
                  }}
                />
                {(isSelected || isDragging || isPendingSource || (showStepColors && stepNodeState === 'active') || (!showStepColors && isStartNode)) && (
                  <circle
                    r={NODE_RADIUS + 5}
                    fill="none"
                    strokeOpacity={0.35}
                    strokeWidth={2}
                    style={{
                      stroke: showStepColors
                        ? palette.stroke
                        : isDragging
                          ? 'var(--focus-ring)'
                          : isStartNode
                            ? 'var(--start-stroke)'
                            : 'var(--node-selected-stroke)',
                      transition: 'stroke 220ms ease',
                    }}
                  />
                )}
                {isTargetNode && (
                  <circle
                    r={NODE_RADIUS + 9}
                    fill="none"
                    strokeOpacity={0.9}
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    style={{ stroke: 'var(--target-stroke)', transition: 'stroke 220ms ease' }}
                  />
                )}
                {branchVertices.has(node.id) && (
                  <circle
                    r={NODE_RADIUS + 9}
                    fill="none"
                    strokeOpacity={0.9}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    style={{ stroke: 'var(--branch-stroke)', transition: 'stroke 220ms ease' }}
                  />
                )}
                {isStartNode && (
                  <text
                    y={-NODE_RADIUS - 34}
                    textAnchor="middle"
                    className="text-[10px] font-semibold"
                    style={{ pointerEvents: 'none', userSelect: 'none', fill: 'var(--start-stroke)' }}
                  >
                    início
                  </text>
                )}
                {isTargetNode && (
                  <text
                    y={NODE_RADIUS + 20}
                    textAnchor="middle"
                    className="text-[10px] font-semibold"
                    style={{ pointerEvents: 'none', userSelect: 'none', fill: 'var(--target-stroke)' }}
                  >
                    destino
                  </text>
                )}
                {branchVertices.has(node.id) && (
                  <text
                    y={NODE_RADIUS + 20}
                    textAnchor="middle"
                    className="text-[10px] font-semibold"
                    style={{ pointerEvents: 'none', userSelect: 'none', fill: 'var(--branch-stroke)' }}
                  >
                    ramificação
                  </text>
                )}
                {hasDistance && distance !== undefined && (
                  <g
                    key={`distance-${node.id}-${distanceText}`}
                    transform={`translate(0 ${-NODE_RADIUS - 16})`}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  >
                    <rect
                      x={-badgeWidth / 2}
                      y={-10}
                      width={badgeWidth}
                      height={20}
                      rx={6}
                      strokeWidth={1.5}
                      className={isDistanceUpdated ? 'distance-flash' : undefined}
                      style={{
                        fill: Number.isFinite(distance)
                          ? 'var(--distance-box-fill)'
                          : 'var(--distance-box-pending)',
                        stroke: Number.isFinite(distance)
                          ? 'var(--distance-box-stroke)'
                          : 'var(--distance-box-muted)',
                      }}
                    />
                    <text
                      y={0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="text-[10px] font-semibold tabular-nums"
                      style={{
                        fill: isDistanceUpdated
                          ? 'var(--distance-text-flash)'
                          : Number.isFinite(distance)
                            ? 'var(--distance-text)'
                            : 'var(--distance-text-muted)',
                      }}
                    >
                      {distanceText}
                    </text>
                  </g>
                )}
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="text-[14px] font-semibold"
                  style={{ pointerEvents: 'none', userSelect: 'none', fill: 'var(--node-label)' }}
                >
                  {node.label}
                </text>
              </g>
            )
          })}
        </g>

        {graph.weighted &&
          effectiveEditingEdgeId &&
          (() => {
            const edge = graph.edges.find((item) => item.id === effectiveEditingEdgeId)
            if (!edge) return null
            const geometry = getEdgeGeometry(graph, edge)
            if (!geometry) return null
            const width = 64
            const height = 28
            return (
              <foreignObject x={geometry.labelX - width / 2} y={geometry.labelY - height / 2} width={width} height={height}>
                <div className="flex h-full w-full items-center">
                  <input
                    autoFocus
                    value={editingWeightValue}
                    onChange={(event) => {
                      const next = event.target.value
                      if (/^-?\d*(\.\d*)?$/.test(next)) {
                        setEditingWeightValue(next)
                      }
                    }}
                    onBlur={commitEdgeWeight}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        commitEdgeWeight()
                      }
                      if (event.key === 'Escape') {
                        event.preventDefault()
                        setEditingEdgeId(null)
                      }
                    }}
                    className="h-7 w-full rounded-md border border-cyan-400 bg-slate-950 px-1.5 text-center text-xs text-slate-100 outline-none ring-1 ring-cyan-500/40"
                  />
                </div>
              </foreignObject>
            )
          })()}
      </svg>

      {/* Legenda de cores */}
      <div className="pointer-events-none absolute right-3 top-3 rounded-md border border-[var(--border-default)] bg-[var(--surface-panel)] px-3 py-2 text-[10px] text-[var(--text-secondary)] backdrop-blur">
        <p className="mb-1 font-semibold text-[var(--text-muted)]">Legenda {showStepColors ? '(algoritmo)' : '(editor)'}</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {(Object.keys(NODE_PALETTE) as NodeState[]).map((key) => (
            <div key={key} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border" style={{ backgroundColor: NODE_PALETTE[key].fill, borderColor: NODE_PALETTE[key].stroke }} />
              <span>{NODE_PALETTE[key].label}</span>
            </div>
          ))}
        </div>
        {sets && (
          <p className="mt-2 border-t border-[var(--border-default)] pt-1.5 text-[10px] text-[var(--text-muted)]">
            Cores dos nós = {setsLabel}
          </p>
        )}
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-[var(--border-default)] pt-1.5">
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border"
              style={{ backgroundColor: 'var(--start-fill)', borderColor: 'var(--start-stroke)' }}
            />
            <span>Início</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border"
              style={{ backgroundColor: 'var(--target-fill)', borderColor: 'var(--target-stroke)' }}
            />
            <span>Destino</span>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-[var(--border-default)] pt-1.5">
          {(Object.keys(EDGE_PALETTE) as EdgeState[])
            .filter((k) => k !== 'default')
            .map((key) => (
              <div key={key} className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded" style={{ backgroundColor: EDGE_PALETTE[key].stroke }} />
                <span>{EDGE_PALETTE[key].label}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  )
}



