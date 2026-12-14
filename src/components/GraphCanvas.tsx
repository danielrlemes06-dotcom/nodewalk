import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { AlgorithmStep, Graph, GraphEdge, GraphNode } from '../core/types'
import {
  DEFAULT_VIEWPORT,
  clampViewportScale,
  fitViewportToBounds,
  getNodesBounds,
  screenToGraphPoint,
  screenToSvgPoint,
  zoomViewportAt,
} from '../core/utils'
import type { Viewport, ViewportPoint } from '../core/utils'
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

export type PngExportResult = { ok: true } | { ok: false; error: string }

export interface GraphCanvasHandle {
  fitToGraph: () => void
  zoomIn: () => void
  zoomOut: () => void
  exportPng: () => Promise<PngExportResult>
}

const NODE_RADIUS = 24
const SVG_WIDTH = 1200
const SVG_HEIGHT = 800
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const PNG_FILENAME = 'nodewalk-grafo.png'
const ZOOM_STEP = 1.25
const PNG_MAX_SIDE = 1600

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

interface EdgeGeometry {
  d: string
  labelX: number
  labelY: number
}

/**
 * Pré-calcula, uma vez por render relevante, quantas arestas paralelas existem
 * para cada par de nós. Evita um filtro O(E) por aresta dentro do render.
 */
function buildParallelEdgeInfo(
  edges: readonly GraphEdge[],
): Map<string, { offsetIndex: number; pairCount: number }> {
  const groups = new Map<string, GraphEdge[]>()
  for (const edge of edges) {
    if (edge.source === edge.target) continue
    const key =
      edge.source < edge.target
        ? `${edge.source}\u0000${edge.target}`
        : `${edge.target}\u0000${edge.source}`
    const group = groups.get(key)
    if (group) group.push(edge)
    else groups.set(key, [edge])
  }

  const info = new Map<string, { offsetIndex: number; pairCount: number }>()
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => {
      const ka = `${a.source}->${a.target}#${a.id}`
      const kb = `${b.source}->${b.target}#${b.id}`
      return ka.localeCompare(kb)
    })
    sorted.forEach((edge, index) => {
      info.set(edge.id, { offsetIndex: index, pairCount: sorted.length })
    })
  }

  for (const edge of edges) {
    if (!info.has(edge.id)) info.set(edge.id, { offsetIndex: 0, pairCount: 1 })
  }
  return info
}

function getEdgeGeometry(
  graph: Graph,
  edge: GraphEdge,
  nodeById: Map<string, GraphNode>,
  parallelInfo: Map<string, { offsetIndex: number; pairCount: number }>,
): EdgeGeometry | null {
  const source = nodeById.get(edge.source)
  const target = nodeById.get(edge.target)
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

  const { offsetIndex, pairCount } = parallelInfo.get(edge.id) ?? { offsetIndex: 0, pairCount: 1 }
  // Com duas arestas, mantém o par -26/+26; com três ou mais, distribui
  // simetricamente e deixa a aresta central reta (evita sobreposição).
  const curveMagnitude =
    pairCount > 1
      ? pairCount === 2
        ? offsetIndex === 0
          ? -26
          : 26
        : (offsetIndex - (pairCount - 1) / 2) * 52
      : 0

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

function getCanvasBackgroundColor(): string {
  const value = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue('--canvas-bg')
    .trim()
  if (value) return value
  return document.documentElement.dataset.theme === 'light' ? '#f8fafc' : '#020617'
}

/**
 * Resolve variáveis CSS e fontes para dentro do SVG clonado.
 * Sem isso, o SVG serializado não teria acesso ao CSS da página ao virar PNG.
 */
function inlineSvgStylesForExport(source: SVGSVGElement, clone: SVGSVGElement): void {
  const sourceElements: Element[] = [source, ...Array.from(source.querySelectorAll('*'))]
  const cloneElements: Element[] = [clone, ...Array.from(clone.querySelectorAll('*'))]
  const colorProperties = ['fill', 'stroke', 'color', 'stop-color', 'flood-color'] as const

  sourceElements.forEach((sourceElement, index) => {
    const cloneElement = cloneElements[index] as SVGElement | undefined
    if (!cloneElement) return

    const inlineStyle = sourceElement.getAttribute('style')
    if (inlineStyle?.includes('var(')) {
      const computed = window.getComputedStyle(sourceElement)
      for (const property of colorProperties) {
        const value = computed.getPropertyValue(property)
        if (value && !value.includes('var(')) {
          cloneElement.style.setProperty(property, value)
        }
      }
    }

    if (sourceElement.tagName.toLowerCase() === 'text') {
      const computed = window.getComputedStyle(sourceElement)
      cloneElement.style.setProperty('font-size', computed.fontSize)
      cloneElement.style.setProperty('font-family', computed.fontFamily)
      cloneElement.style.setProperty('font-weight', computed.fontWeight)
      cloneElement.style.setProperty('letter-spacing', computed.letterSpacing)
    }
  })
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Falha ao carregar o SVG para exportação.'))
    image.src = url
  })
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export const GraphCanvas = forwardRef<GraphCanvasHandle, GraphCanvasProps>(function GraphCanvas(
  {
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
  },
  ref,
) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const activePointerIdRef = useRef<number | null>(null)
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null)
  const [editingWeightValue, setEditingWeightValue] = useState('')
  // Evita exibir editor de peso caso o canvas entre em modo somente leitura.
  const effectiveEditingEdgeId = readOnly ? null : editingEdgeId

  const [viewport, setViewport] = useState<Viewport>(DEFAULT_VIEWPORT)
  const viewportRef = useRef<Viewport>(DEFAULT_VIEWPORT)

  // Geometria das arestas é memoizada: avançar passos da animação não muda o
  // grafo e não deve refazer o cálculo de todas as arestas a cada render.
  const nodeById = useMemo(
    () => new Map(graph.nodes.map((node) => [node.id, node])),
    [graph.nodes],
  )
  const parallelEdgeInfo = useMemo(() => buildParallelEdgeInfo(graph.edges), [graph.edges])
  const edgeGeometries = useMemo(() => {
    const geometries = new Map<string, EdgeGeometry | null>()
    for (const edge of graph.edges) {
      geometries.set(edge.id, getEdgeGeometry(graph, edge, nodeById, parallelEdgeInfo))
    }
    return geometries
  }, [graph, nodeById, parallelEdgeInfo])
  const panRef = useRef<{
    pointerId: number
    start: ViewportPoint
    startViewport: Viewport
    moved: boolean
  } | null>(null)
  const pointerPointsRef = useRef<Map<number, ViewportPoint>>(new Map())
  const pinchRef = useRef<{
    pointerIds: [number, number]
    startDistance: number
    initialViewport: Viewport
    graphAnchor: ViewportPoint
  } | null>(null)

  useEffect(() => {
    viewportRef.current = viewport
  }, [viewport])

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

  // Zoom pela roda do mouse/trackpad, centrado no cursor.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      const anchor = clientPointToSvg(svg, event.clientX, event.clientY)
      // Normaliza os modos de delta (linhas/páginas) usados por alguns navegadores.
      const delta =
        event.deltaMode === 1
          ? event.deltaY * 16
          : event.deltaMode === 2
            ? event.deltaY * 400
            : event.deltaY
      const factor = Math.exp(-delta * 0.0015)
      setViewport((current) => zoomViewportAt(current, anchor, factor))
    }

    svg.addEventListener('wheel', handleWheel, { passive: false })
    return () => svg.removeEventListener('wheel', handleWheel)
  }, [])

  const getSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current
    if (!svg) return null
    return clientPointToSvg(svg, clientX, clientY)
  }, [])

  const getGraphPoint = useCallback((clientX: number, clientY: number) => {
    const svgPoint = getSvgPoint(clientX, clientY)
    if (!svgPoint) return null
    return screenToGraphPoint(svgPoint, viewportRef.current)
  }, [getSvgPoint])

  const startPinchIfNeeded = useCallback(
    (svg: SVGSVGElement) => {
      const entries = [...pointerPointsRef.current.entries()]
      if (entries.length !== 2) return
      const [first, second] = entries
      if (!first || !second) return

      const [firstId, firstPoint] = first
      const [secondId, secondPoint] = second
      const startDistance = Math.hypot(
        secondPoint.x - firstPoint.x,
        secondPoint.y - firstPoint.y,
      )
      if (startDistance < 1) return

      const midpoint = {
        x: (firstPoint.x + secondPoint.x) / 2,
        y: (firstPoint.y + secondPoint.y) / 2,
      }
      const midpointSvg = clientPointToSvg(svg, midpoint.x, midpoint.y)
      const initialViewport = viewportRef.current

      pinchRef.current = {
        pointerIds: [firstId, secondId],
        startDistance,
        initialViewport,
        graphAnchor: screenToGraphPoint(midpointSvg, initialViewport),
      }
      panRef.current = null
      activePointerIdRef.current = null
      onStopDragNode()
    },
    [onStopDragNode],
  )

  const handlePointerDownCapture = (event: ReactPointerEvent<SVGSVGElement>) => {
    pointerPointsRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointerPointsRef.current.size === 2) {
      startPinchIfNeeded(event.currentTarget)
    }
  }

  const handleSvgPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.target !== event.currentTarget) return
    if (pointerPointsRef.current.size > 1) return

    const svgPoint = getSvgPoint(event.clientX, event.clientY)
    if (!svgPoint) return

    // No modo Selecionar (e no modo visualização), o fundo arrasta a visão.
    if (readOnly || mode === 'select') {
      panRef.current = {
        pointerId: event.pointerId,
        start: svgPoint,
        startViewport: viewportRef.current,
        moved: false,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }

    const graphPoint = screenToGraphPoint(svgPoint, viewportRef.current)

    if (mode === 'node') {
      onCreateNode(graphPoint.x, graphPoint.y)
      return
    }

    if (mode === 'edge' && pendingEdgeSourceId) {
      onCancelPendingEdge()
      return
    }

    onSelectNode(null)
    onSelectEdge(null)
  }

  const handleNodePointerDown = (event: ReactPointerEvent<SVGGElement>, nodeId: string) => {
    event.stopPropagation()
    if (pointerPointsRef.current.size > 1) return
    if (readOnly) return

    const point = getGraphPoint(event.clientX, event.clientY)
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

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (pointerPointsRef.current.has(event.pointerId)) {
      pointerPointsRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }

    const pinch = pinchRef.current
    if (pinch) {
      const firstPoint = pointerPointsRef.current.get(pinch.pointerIds[0])
      const secondPoint = pointerPointsRef.current.get(pinch.pointerIds[1])
      const svg = svgRef.current
      if (firstPoint && secondPoint && svg) {
        const distance = Math.hypot(
          secondPoint.x - firstPoint.x,
          secondPoint.y - firstPoint.y,
        )
        const midpoint = {
          x: (firstPoint.x + secondPoint.x) / 2,
          y: (firstPoint.y + secondPoint.y) / 2,
        }
        const midpointSvg = clientPointToSvg(svg, midpoint.x, midpoint.y)
        const nextScale = clampViewportScale(
          pinch.initialViewport.scale * (distance / pinch.startDistance),
        )
        setViewport({
          scale: nextScale,
          tx: midpointSvg.x - pinch.graphAnchor.x * nextScale,
          ty: midpointSvg.y - pinch.graphAnchor.y * nextScale,
        })
        return
      }
    }

    const pan = panRef.current
    if (pan && pan.pointerId === event.pointerId) {
      const current = getSvgPoint(event.clientX, event.clientY)
      if (!current) return
      const dx = current.x - pan.start.x
      const dy = current.y - pan.start.y
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) pan.moved = true
      setViewport({
        ...pan.startViewport,
        tx: pan.startViewport.tx + dx,
        ty: pan.startViewport.ty + dy,
      })
      return
    }

    if (!readOnly && mode === 'edge' && pendingEdgeSourceId) {
      const graphPoint = getGraphPoint(event.clientX, event.clientY)
      if (graphPoint) onUpdatePendingEdgePointer(graphPoint)
    }

    if (activePointerIdRef.current !== event.pointerId || !draggingNodeId || readOnly) return
    const graphPoint = getGraphPoint(event.clientX, event.clientY)
    if (graphPoint) onMoveDragNode(graphPoint.x, graphPoint.y)
  }

  const finishPointerInteraction = (event: ReactPointerEvent<SVGSVGElement>) => {
    pointerPointsRef.current.delete(event.pointerId)

    const pinch = pinchRef.current
    if (
      pinch &&
      (pinch.pointerIds[0] === event.pointerId || pinch.pointerIds[1] === event.pointerId)
    ) {
      pinchRef.current = null
    }

    const pan = panRef.current
    if (pan && pan.pointerId === event.pointerId) {
      panRef.current = null
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
      if (!pan.moved && !readOnly) {
        onSelectNode(null)
        onSelectEdge(null)
      }
    }

    if (activePointerIdRef.current !== event.pointerId) return
    activePointerIdRef.current = null
    onStopDragNode()
  }

  const handlePointerLeave = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) return
    finishPointerInteraction(event)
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

  const zoomBy = useCallback((factor: number) => {
    setViewport((current) =>
      zoomViewportAt(current, { x: SVG_WIDTH / 2, y: SVG_HEIGHT / 2 }, factor),
    )
  }, [])

  const fitToGraph = useCallback(() => {
    const bounds = getNodesBounds(graph.nodes, NODE_RADIUS + 20)
    setViewport(
      bounds
        ? fitViewportToBounds(bounds, { width: SVG_WIDTH, height: SVG_HEIGHT }, 24)
        : DEFAULT_VIEWPORT,
    )
  }, [graph.nodes])

  const exportPng = useCallback(async (): Promise<PngExportResult> => {
    const svg = svgRef.current
    if (!svg) return { ok: false, error: 'O canvas ainda não está pronto para exportar.' }
    if (graph.nodes.length === 0) {
      return { ok: false, error: 'Adicione pelo menos um nó para exportar a imagem.' }
    }

    const bounds = getNodesBounds(graph.nodes, NODE_RADIUS + 80)
    if (!bounds) return { ok: false, error: 'Não foi possível calcular a área do grafo.' }

    const contentWidth = Math.max(1, bounds.maxX - bounds.minX)
    const contentHeight = Math.max(1, bounds.maxY - bounds.minY)
    // Escala uniforme (preserva a proporção) com limite de ampliação para grafos pequenos.
    const exportScale = Math.min(
      PNG_MAX_SIDE / contentWidth,
      PNG_MAX_SIDE / contentHeight,
      3,
    )
    const width = Math.max(1, Math.round(contentWidth * exportScale))
    const height = Math.max(1, Math.round(contentHeight * exportScale))

    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', SVG_NAMESPACE)
    clone.setAttribute('width', String(width))
    clone.setAttribute('height', String(height))
    clone.setAttribute(
      'viewBox',
      `${bounds.minX} ${bounds.minY} ${contentWidth} ${contentHeight}`,
    )

    inlineSvgStylesForExport(svg, clone)
    clone.style.backgroundColor = 'transparent'

    clone.querySelectorAll('[data-export-ignore]').forEach((element) => element.remove())
    clone.querySelector('[data-graph-content]')?.removeAttribute('transform')

    const background = document.createElementNS(SVG_NAMESPACE, 'rect')
    background.setAttribute('x', String(bounds.minX))
    background.setAttribute('y', String(bounds.minY))
    background.setAttribute('width', String(contentWidth))
    background.setAttribute('height', String(contentHeight))
    background.setAttribute('fill', getCanvasBackgroundColor())
    clone.insertBefore(background, clone.firstChild)

    const serialized = new XMLSerializer().serializeToString(clone)
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' })
    const svgUrl = URL.createObjectURL(svgBlob)

    try {
      const image = await loadImage(svgUrl)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas 2D indisponível.')
      context.drawImage(image, 0, 0, width, height)
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      )
      if (!pngBlob) throw new Error('Falha ao gerar PNG.')
      downloadBlob(pngBlob, PNG_FILENAME)
      return { ok: true }
    } catch {
      return { ok: false, error: 'Não foi possível gerar a imagem PNG. Tente novamente.' }
    } finally {
      URL.revokeObjectURL(svgUrl)
    }
  }, [graph.nodes])

  useImperativeHandle(
    ref,
    () => ({
      fitToGraph,
      zoomIn: () => zoomBy(ZOOM_STEP),
      zoomOut: () => zoomBy(1 / ZOOM_STEP),
      exportPng,
    }),
    [exportPng, fitToGraph, zoomBy],
  )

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

  const cursor = readOnly || mode === 'select' ? 'grab' : mode === 'node' ? 'crosshair' : 'default'

  return (
    <div className="relative h-full w-full overflow-hidden">
      <svg
        ref={svgRef}
        className="h-full w-full touch-none select-none"
        style={{ backgroundColor: 'var(--canvas-bg)', cursor }}
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        role="img"
        aria-label="Editor de grafo"
        onPointerDownCapture={handlePointerDownCapture}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerInteraction}
        onPointerCancel={finishPointerInteraction}
        onPointerLeave={handlePointerLeave}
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

        <g
          data-graph-content
          transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.scale})`}
        >
          <rect
            data-export-ignore
            x="0"
            y="0"
            width={SVG_WIDTH}
            height={SVG_HEIGHT}
            fill="url(#grid)"
            pointerEvents="none"
          />

          <g role="group" aria-label="Arestas">
            {graph.edges.map((edge) => {
              const geometry = edgeGeometries.get(edge.id) ?? null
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

          <g role="group" aria-label="Nós">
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
              const geometry = edgeGeometries.get(edge.id) ?? null
              if (!geometry) return null
              const width = 64
              const height = 28
              return (
                <foreignObject
                  data-export-ignore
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
        </g>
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

      {/* Controles de zoom */}
      <div className="absolute bottom-3 right-3 flex flex-col items-end gap-1.5">
        <div className="flex flex-col overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--surface-panel)] text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={() => zoomBy(ZOOM_STEP)}
            className="px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-[var(--surface-elevated)]"
            aria-label="Aproximar"
            title="Aproximar"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1 / ZOOM_STEP)}
            className="border-t border-[var(--border-default)] px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-[var(--surface-elevated)]"
            aria-label="Afastar"
            title="Afastar"
          >
            −
          </button>
        </div>
        <button
          type="button"
          onClick={fitToGraph}
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-panel)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)]"
          title="Ajustar a visão para caber todo o grafo"
        >
          Centralizar
        </button>
      </div>
    </div>
  )
})
