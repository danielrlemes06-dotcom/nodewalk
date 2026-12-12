import type { AlgorithmStep, EdgeVisualState, NodeVisualState } from '../types'

/** Clona o mapa de estados de nós (snapshot imutável por passo). */
export function cloneNodeStates(states: Record<string, NodeVisualState>): Record<string, NodeVisualState> {
  return { ...states }
}

/** Clona o mapa de estados de arestas (snapshot imutável por passo). */
export function cloneEdgeStates(states: Record<string, EdgeVisualState>): Record<string, EdgeVisualState> {
  return { ...states }
}

/** Cria o estado visual inicial (tudo "default") para nós e arestas. */
export function buildBaseStates(nodeIds: string[], edgeIds: string[]): {
  nodeStates: Record<string, NodeVisualState>
  edgeStates: Record<string, EdgeVisualState>
} {
  const nodeStates: Record<string, NodeVisualState> = {}
  const edgeStates: Record<string, EdgeVisualState> = {}
  for (const id of nodeIds) nodeStates[id] = 'default'
  for (const id of edgeIds) edgeStates[id] = 'default'
  return { nodeStates, edgeStates }
}

/** Monta um passo de animação com snapshots completos de nós/arestas. */
export function snapshotStep(
  type: AlgorithmStep['type'],
  nodeStates: Record<string, NodeVisualState>,
  edgeStates: Record<string, EdgeVisualState>,
  message: string,
  line: number,
  structures?: AlgorithmStep['structures'],
): AlgorithmStep {
  return {
    type,
    nodeStates: cloneNodeStates(nodeStates),
    edgeStates: cloneEdgeStates(edgeStates),
    message,
    line,
    ...(structures ? { structures } : {}),
  }
}

/** Resolve o rótulo exibível de um nó (fallback para o id). */
export function labelOf(graphNodes: Array<{ id: string; label: string }>, nodeId: string): string {
  return graphNodes.find((node) => node.id === nodeId)?.label ?? nodeId
}
