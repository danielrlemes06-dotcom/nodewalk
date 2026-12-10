/**
 * Funções puras de apoio ao editor (labels, histórico, geometria de tela->SVG).
 * Mantidas separadas para facilitar testes unitários.
 */

import type { Graph, GraphNode } from '../types'

export type EditorMode = 'select' | 'node' | 'edge'

/** Converte um índice (0-based) em label: A..Z, A1..Z1, A2... */
export function indexToLabel(index: number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const safeIndex = Math.max(0, Math.floor(index))
  const letter = letters[safeIndex % letters.length] ?? 'A'
  const cycle = Math.floor(safeIndex / letters.length)
  return cycle === 0 ? letter : `${letter}${cycle}`
}

/** Retorna o próximo label automático disponível (sem colisão com labels existentes). */
export function getNextNodeLabel(nodes: GraphNode[]): string {
  const used = new Set(nodes.map((node) => node.label))
  let index = 0
  let label = indexToLabel(index)
  while (used.has(label)) {
    index += 1
    label = indexToLabel(index)
  }
  return label
}

/**
 * Normaliza arestas ao alternar de direcionado para não-direcionado.
 * Remove duplicatas opostas no mesmo par de nós, mantendo a primeira ocorrência.
 */
export function normalizeEdgesForUndirected(graph: Graph): Graph {
  const seenPairs = new Set<string>()
  const edges: Graph['edges'] = []
  for (const edge of graph.edges) {
    const pairKey = [edge.source, edge.target].sort().join('::')
    if (seenPairs.has(pairKey)) continue
    seenPairs.add(pairKey)
    edges.push(edge)
  }
  if (edges.length === graph.edges.length) return graph
  return { ...graph, edges }
}

/** Estado de histórico para desfazer/refazer. */
export interface HistoryState<T> {
  past: T[]
  present: T
  future: T[]
}

export const HISTORY_LIMIT = 100

export function createHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [] }
}

/** Aplica uma nova versão e registra um passo no histórico (descarta o futuro). */
export function commitHistory<T>(
  history: HistoryState<T>,
  nextPresent: T,
  limit = HISTORY_LIMIT,
): HistoryState<T> {
  if (Object.is(history.present, nextPresent)) return history
  const past = [...history.past, history.present]
  const trimmedPast = past.length > limit ? past.slice(past.length - limit) : past
  return { past: trimmedPast, present: nextPresent, future: [] }
}

/** Desfaz um passo, se existir. */
export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history
  const previous = history.past[history.past.length - 1] as T
  const past = history.past.slice(0, -1)
  return { past, present: previous, future: [history.present, ...history.future] }
}

/** Refaz um passo, se existir. */
export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history
  const next = history.future[0] as T
  const future = history.future.slice(1)
  return { past: [...history.past, history.present], present: next, future }
}

/** Retângulo em coordenadas de tela. */
export interface ScreenRect {
  left: number
  top: number
  width: number
  height: number
}

/** ViewBox do SVG. */
export interface SvgViewBox {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Converte um ponto da tela para o sistema de coordenadas do SVG.
 * Função pura: recebe os dados geométricos necessários (sem acessar DOM).
 * Útil como fallback quando CTM não está disponível.
 */
export function screenToSvgPoint(
  clientX: number,
  clientY: number,
  rect: ScreenRect,
  viewBox: SvgViewBox,
): { x: number; y: number } {
  const safeWidth = rect.width || 1
  const safeHeight = rect.height || 1
  return {
    x: viewBox.x + ((clientX - rect.left) / safeWidth) * viewBox.width,
    y: viewBox.y + ((clientY - rect.top) / safeHeight) * viewBox.height,
  }
}
