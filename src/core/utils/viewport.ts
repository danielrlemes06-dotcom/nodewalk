import type { GraphNode } from '../types'

/**
 * Transformação de visão do canvas: o conteúdo do grafo é desenhado como
 * `x * scale + tx`, `y * scale + ty` no espaço do SVG.
 */
export interface Viewport {
  scale: number
  tx: number
  ty: number
}

export interface ViewportPoint {
  x: number
  y: number
}

export interface ViewportSize {
  width: number
  height: number
}

export interface GraphBounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export const MIN_VIEWPORT_SCALE = 0.25
export const MAX_VIEWPORT_SCALE = 4
export const DEFAULT_VIEWPORT: Viewport = { scale: 1, tx: 0, ty: 0 }

/** Limita a escala ao intervalo permitido (0,25x a 4x). */
export function clampViewportScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1
  return Math.min(MAX_VIEWPORT_SCALE, Math.max(MIN_VIEWPORT_SCALE, scale))
}

function safeScale(viewport: Viewport): number {
  return Number.isFinite(viewport.scale) && viewport.scale > 0 ? viewport.scale : 1
}

/** Converte um ponto em coordenadas do SVG para coordenadas do grafo. */
export function screenToGraphPoint(point: ViewportPoint, viewport: Viewport): ViewportPoint {
  const scale = safeScale(viewport)
  return {
    x: (point.x - viewport.tx) / scale,
    y: (point.y - viewport.ty) / scale,
  }
}

/** Converte um ponto do grafo para coordenadas do SVG. */
export function graphToScreenPoint(point: ViewportPoint, viewport: Viewport): ViewportPoint {
  const scale = safeScale(viewport)
  return {
    x: point.x * scale + viewport.tx,
    y: point.y * scale + viewport.ty,
  }
}

/** Move a visão em unidades do SVG (tela), preservando a escala. */
export function panViewport(viewport: Viewport, dx: number, dy: number): Viewport {
  return { ...viewport, tx: viewport.tx + dx, ty: viewport.ty + dy }
}

/**
 * Aplica zoom mantendo fixo o ponto `anchor` (em coordenadas do SVG).
 * O fator é multiplicativo: 2 dobra a escala, 0,5 reduz pela metade.
 */
export function zoomViewportAt(
  viewport: Viewport,
  anchor: ViewportPoint,
  factor: number,
): Viewport {
  const currentScale = safeScale(viewport)
  const nextScale = clampViewportScale(currentScale * factor)
  if (nextScale === currentScale) return viewport

  const ratio = nextScale / currentScale
  return {
    scale: nextScale,
    tx: anchor.x - (anchor.x - viewport.tx) * ratio,
    ty: anchor.y - (anchor.y - viewport.ty) * ratio,
  }
}

/** Calcula o retângulo que contém todos os nós, com margem opcional. */
export function getNodesBounds(
  nodes: readonly GraphNode[],
  padding = 0,
): GraphBounds | null {
  if (nodes.length === 0) return null

  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  for (const node of nodes) {
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) continue
    minX = Math.min(minX, node.x)
    minY = Math.min(minY, node.y)
    maxX = Math.max(maxX, node.x)
    maxY = Math.max(maxY, node.y)
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null

  const safePadding = Math.max(0, padding)
  return {
    minX: minX - safePadding,
    minY: minY - safePadding,
    maxX: maxX + safePadding,
    maxY: maxY + safePadding,
  }
}

/**
 * Gera a visão que centraliza e encaixa os limites do grafo dentro do tamanho
 * disponível (em unidades do SVG), respeitando os limites de zoom.
 */
export function fitViewportToBounds(
  bounds: GraphBounds,
  size: ViewportSize,
  padding = 24,
): Viewport {
  const safePadding = Math.max(0, padding)
  const width = Math.max(1, bounds.maxX - bounds.minX + safePadding * 2)
  const height = Math.max(1, bounds.maxY - bounds.minY + safePadding * 2)
  const availableWidth = Math.max(1, size.width)
  const availableHeight = Math.max(1, size.height)
  const scale = clampViewportScale(
    Math.min(availableWidth / width, availableHeight / height),
  )

  const centerX = (bounds.minX + bounds.maxX) / 2
  const centerY = (bounds.minY + bounds.maxY) / 2

  return {
    scale,
    tx: availableWidth / 2 - centerX * scale,
    ty: availableHeight / 2 - centerY * scale,
  }
}
