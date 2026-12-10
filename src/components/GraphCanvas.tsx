import { useCallback, useEffect, useRef, useState } from 'react'
import type { Graph, GraphEdge, GraphNode } from '../core/types'
import { screenToSvgPoint } from '../core/utils'
import type { EditorMode, SvgPoint } from '../hooks/useGraphEditor'

interface GraphCanvasProps {
  graph: Graph
  mode: EditorMode
  selectedNodeId: string | null
  selectedEdgeId: string | null
  draggingNodeId: string | null
  pendingEdgeSourceId: string | null
  pendingEdgePointer: SvgPoint | null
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

  // Fallback manual (função pura) caso getScreenCTM não esteja disponível.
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

function getParallelEdgeInfo(
  graph: Graph,
  edge: GraphEdge,
): { offsetIndex: number; pairCount: number } {
  if (edge.source === edge.target) return { offsetIndex: 0, pairCount: 1 }
  // "Família" = mesmo par de nós (ignora direção) para detectar curvas necessárias.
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

  // Laço (self-loop): pequeno arco acima do nó.
  if (edge.source === edge.target) {
    const r = NODE_RADIUS
    const x = source.x
    const y = source.y - r
    const c1x = x - 38
    const c1y = y - 55
    const c2x = x + 38
    const c2y = y - 55
    return {
      d: `M ${x} ${y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x} ${y}`,
      labelX: x,
      labelY: y - 52,
    }
  }

  const dx = target.x - source.x
  const dy = target.y - source.y
  const { x: ux, y: uy, len } = normalize(dx, dy)
  const nx = -uy
  const ny = ux

  const { offsetIndex, pairCount } = getParallelEdgeInfo(graph, edge)
  // Curva leve quando há arestas opostas no mesmo par.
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
  // Ponto de controle para curva quadrática.
  const cpx = midX + nx * curveMagnitude * 0.2
  const cpy = midY + ny * curveMagnitude * 0.2
  // Aproximação do ponto médio da quadrática (t=0.5) para posicionar o peso.
  const labelX = 0.25 * startX + 0.5 * cpx + 0.25 * endX
  const labelY = 0.25 * startY + 0.5 * cpy + 0.25 * endY

  // Para curvas, encurtamos um pouco o fim usando a tangente aproximada.
  const endTangentX = endX - cpx
  const endTangentY = endY - cpy
  const endTan = normalize(endTangentX, endTangentY)
  const adjustedEndX = endX - endTan.x * (graph.directed ? 2 : 0)
  const adjustedEndY = endY - endTan.y * (graph.directed ? 2 : 0)

  // Evita curva "invertida" quando os nós estão muito próximos.
  const safeEndX = len < NODE_RADIUS * 2.5 ? endX : adjustedEndX
  const safeEndY = len < NODE_RADIUS * 2.5 ? endY : adjustedEndY

  return {
    d: `M ${startX} ${startY} Q ${cpx} ${cpy}, ${safeEndX} ${safeEndY}`,
    labelX,
    labelY,
  }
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
  // Mantém o ponteiro capturado para não perder o arraste ao sair do círculo.
  const activePointerIdRef = useRef<number | null>(null)
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null)
  const [editingWeightValue, setEditingWeightValue] = useState('')

  // Atalhos locais do canvas: Delete remove seleção; Esc cancela edição/aresta pendente.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return

      if (event.key === 'Escape') {
        if (editingEdgeId) {
          setEditingEdgeId(null)
          return
        }
        if (pendingEdgeSourceId) {
          onCancelPendingEdge()
        }
        return
      }

      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      onDeleteSelected()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [editingEdgeId, onCancelPendingEdge, onDeleteSelected, pendingEdgeSourceId])

  const getSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current
    if (!svg) return null
    return clientPointToSvg(svg, clientX, clientY)
  }, [])

  const handleSvgPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    // Clique em área vazia do SVG.
    if (event.target !== event.currentTarget) return
    const point = getSvgPoint(event.clientX, event.clientY)
    if (!point) return

    if (mode === 'node') {
      onCreateNode(point.x, point.y)
      return
    }

    if (mode === 'edge' && pendingEdgeSourceId) {
      onCancelPendingEdge()
      return
    }

    // Nos outros modos, clicar no vazio limpa a seleção.
    onSelectNode(null)
    onSelectEdge(null)
  }

  const handleNodePointerDown = (event: React.PointerEvent<SVGGElement>, nodeId: string) => {
    event.stopPropagation()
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

    if (mode === 'edge' && pendingEdgeSourceId) {
      onUpdatePendingEdgePointer(point)
    }

    if (activePointerIdRef.current !== event.pointerId || !draggingNodeId) return
    onMoveDragNode(point.x, point.y)
  }

  const finishPointerInteraction = (event: React.PointerEvent<SVGSVGElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return
    activePointerIdRef.current = null
    onStopDragNode()
  }

  const commitEdgeWeight = () => {
    if (!editingEdgeId) return
    const trimmed = editingWeightValue.trim()
    if (trimmed === '') {
      setEditingEdgeId(null)
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) {
      // Valor inválido: cancela e mantém o peso anterior.
      setEditingEdgeId(null)
      return
    }
    onSetEdgeWeight(editingEdgeId, parsed)
    setEditingEdgeId(null)
  }

  const pendingSourceNode = pendingEdgeSourceId
    ? getNodeById(graph, pendingEdgeSourceId)
    : undefined

  return (
    <svg
      ref={svgRef}
      className="h-full w-full touch-none select-none bg-slate-950"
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
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
        </pattern>
        <marker
          id="arrowhead"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
        </marker>
        <marker
          id="arrowhead-selected"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#22d3ee" />
        </marker>
      </defs>

      {/* Fundo com grade sutil para dar noção de espaço. */}
      <rect x="0" y="0" width="1200" height="800" fill="url(#grid)" />

      {/* Camada de arestas. */}
      <g aria-label="Arestas">
        {graph.edges.map((edge) => {
          const geometry = getEdgeGeometry(graph, edge)
          if (!geometry) return null
          const isSelected = edge.id === selectedEdgeId
          const stroke = isSelected ? '#22d3ee' : '#64748b'
          const marker = graph.directed
            ? isSelected
              ? 'url(#arrowhead-selected)'
              : 'url(#arrowhead)'
            : undefined

          return (
            <g key={edge.id}>
              {/* Linha invisível mais grossa para facilitar clique/seleção. */}
              <path
                d={geometry.d}
                fill="none"
                stroke="transparent"
                strokeWidth={14}
                onPointerDown={(event) => {
                  event.stopPropagation()
                  onSelectEdge(edge.id)
                }}
                className="cursor-pointer"
              />
              <path
                d={geometry.d}
                fill="none"
                stroke={stroke}
                strokeWidth={isSelected ? 2.8 : 2}
                strokeLinecap="round"
                markerEnd={marker}
                className="transition-[stroke,stroke-width] duration-150"
                style={{ pointerEvents: 'none' }}
              />

              {graph.weighted && (
                <g>
                  <rect
                    x={geometry.labelX - 14}
                    y={geometry.labelY - 10}
                    width={28}
                    height={20}
                    rx={6}
                    fill="#020617"
                    fillOpacity={0.9}
                    stroke={isSelected ? '#22d3ee' : '#334155'}
                    strokeWidth={1}
                    onDoubleClick={(event) => {
                      event.stopPropagation()
                      setEditingEdgeId(edge.id)
                      setEditingWeightValue(String(edge.weight ?? 1))
                    }}
                    onPointerDown={(event) => {
                      event.stopPropagation()
                      onSelectEdge(edge.id)
                    }}
                    className="cursor-text"
                  />
                  <text
                    x={geometry.labelX}
                    y={geometry.labelY + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-slate-200 text-[11px] font-medium"
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  >
                    {edge.weight ?? 1}
                  </text>
                </g>
              )}
            </g>
          )
        })}

        {/* Linha provisória ao criar aresta (segue o mouse). */}
        {mode === 'edge' && pendingSourceNode && pendingEdgePointer && (
          <line
            x1={pendingSourceNode.x}
            y1={pendingSourceNode.y}
            x2={pendingEdgePointer.x}
            y2={pendingEdgePointer.y}
            stroke="#22d3ee"
            strokeWidth={2}
            strokeDasharray="6 6"
            strokeLinecap="round"
            style={{ pointerEvents: 'none' }}
          />
        )}
      </g>

      {/* Camada de nós. */}
      <g aria-label="Nós">
        {graph.nodes.map((node) => {
          const isSelected = node.id === selectedNodeId
          const isDragging = node.id === draggingNodeId
          const isPendingSource = node.id === pendingEdgeSourceId
          return (
            <g
              key={node.id}
              transform={`translate(${node.x} ${node.y})`}
              onPointerDown={(event) => handleNodePointerDown(event, node.id)}
              className={
                mode === 'edge' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
              }
            >
              <circle
                r={NODE_RADIUS}
                fill={isSelected || isPendingSource ? '#164e63' : '#0f172a'}
                stroke={isSelected || isPendingSource ? '#22d3ee' : '#94a3b8'}
                strokeWidth={isSelected || isPendingSource ? 3 : 2}
                className="transition-[fill,stroke,stroke-width] duration-150"
              />
              {(isSelected || isDragging || isPendingSource) && (
                <circle
                  r={NODE_RADIUS + 5}
                  fill="none"
                  stroke={isDragging ? '#67e8f9' : '#22d3ee'}
                  strokeOpacity={0.35}
                  strokeWidth={2}
                />
              )}
              <text
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-slate-100 text-[14px] font-semibold"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {node.label}
              </text>
            </g>
          )
        })}
      </g>

      {/* Editor inline de peso (foreignObject para usar input HTML). */}
      {graph.weighted &&
        editingEdgeId &&
        (() => {
          const edge = graph.edges.find((item) => item.id === editingEdgeId)
          if (!edge) return null
          const geometry = getEdgeGeometry(graph, edge)
          if (!geometry) return null
          const width = 64
          const height = 28
          return (
            <foreignObject
              x={geometry.labelX - width / 2}
              y={geometry.labelY - height / 2}
              width={width}
              height={height}
            >
              <div className="flex h-full w-full items-center">
                <input
                  autoFocus
                  value={editingWeightValue}
                  onChange={(event) => {
                    // Aceita apenas números (inclui negativo/decimal durante digitação).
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
  )
}
