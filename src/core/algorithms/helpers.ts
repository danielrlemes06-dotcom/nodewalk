import type {
  AlgorithmStep,
  EdgeQueueStepEntry,
  EdgeVisualState,
  Graph,
  GraphEdge,
  GraphNode,
  NodeVisualState,
  TreeEdgeSummary,
} from '../types'
import { UnionFind } from '../utils'
import type { Neighbor } from '../utils'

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

/** Junta rótulos de nós na ordem informada (para mensagens de ordem/caminho). */
export function labelsOf(
  graphNodes: Array<{ id: string; label: string }>,
  nodeIds: string[],
  separator = ', ',
): string {
  return nodeIds.map((nodeId) => labelOf(graphNodes, nodeId)).join(separator)
}

/** Peso efetivo de uma aresta (1 quando o grafo/aresta não define peso). */
export function edgeWeight(edge: GraphEdge): number {
  return edge.weight ?? 1
}

/** Rótulo curto de uma aresta no formato "A–B". */
export function edgeLabel(
  graphNodes: Array<{ id: string; label: string }>,
  edge: GraphEdge,
): string {
  return `${labelOf(graphNodes, edge.source)}–${labelOf(graphNodes, edge.target)}`
}

/** Formata distância/peso para exibição (infinito vira "∞"). */
export function formatDistance(value: number): string {
  return Number.isFinite(value) ? String(value) : '∞'
}

/** Ordena vizinhos por id do nó, de forma estável e determinística. */
export function sortNeighbors(neighbors: Neighbor[]): Neighbor[] {
  return [...neighbors].sort((a, b) => a.node.id.localeCompare(b.node.id))
}

/** Ordena vizinhos por id do nó e, em arestas paralelas, por id da aresta. */
export function sortNeighborsByNodeAndEdge(neighbors: Neighbor[]): Neighbor[] {
  return [...neighbors].sort((a, b) => {
    const byNode = a.node.id.localeCompare(b.node.id)
    return byNode !== 0 ? byNode : a.edge.id.localeCompare(b.edge.id)
  })
}

/** Converte uma aresta no item de fila exibido pelo StepPanel. */
export function toEdgeQueueEntry(
  graphNodes: GraphNode[],
  edge: GraphEdge,
): EdgeQueueStepEntry {
  return {
    edgeId: edge.id,
    source: edge.source,
    target: edge.target,
    weight: edgeWeight(edge),
    sourceLabel: labelOf(graphNodes, edge.source),
    targetLabel: labelOf(graphNodes, edge.target),
  }
}

/** Converte uma aresta no resumo final da árvore geradora. */
export function toTreeEdgeSummary(
  graphNodes: GraphNode[],
  edge: GraphEdge,
): TreeEdgeSummary {
  return {
    edgeId: edge.id,
    source: edge.source,
    target: edge.target,
    weight: edgeWeight(edge),
    sourceLabel: labelOf(graphNodes, edge.source),
    targetLabel: labelOf(graphNodes, edge.target),
  }
}

/** Conta componentes conexas do grafo (ignorando a direção das arestas). */
export function countConnectedComponents(graph: Graph): number {
  const unionFind = new UnionFind(graph.nodes.map((node) => node.id))
  for (const edge of graph.edges) {
    unionFind.union(edge.source, edge.target)
  }
  return unionFind.componentCount
}
