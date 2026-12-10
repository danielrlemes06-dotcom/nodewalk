import type { Graph, GraphEdge, GraphNode, NewGraphEdge, NewGraphNode } from '../types'

/**
 * Gera um id simples e suficientemente único para nós/arestas.
 * Usa randomUUID quando disponível e cai em um fallback baseado em random.
 */
function createId(prefix: 'node' | 'edge'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}

/**
 * Cria um grafo vazio.
 * Por padrão o grafo é não-direcionado e não-ponderado.
 */
export function createEmptyGraph(options?: { directed?: boolean; weighted?: boolean }): Graph {
  return {
    nodes: [],
    edges: [],
    directed: options?.directed ?? false,
    weighted: options?.weighted ?? false,
  }
}

/**
 * Adiciona um nó ao grafo e retorna um NOVO grafo (não muta o original).
 * Se um id for informado e já existir, o grafo original é retornado sem alterações.
 */
export function addNode(graph: Graph, node: NewGraphNode & { id?: string }): Graph {
  const id = node.id ?? createId('node')
  if (graph.nodes.some((existing) => existing.id === id)) {
    return graph
  }

  const newNode: GraphNode = {
    id,
    x: node.x,
    y: node.y,
    label: node.label,
  }

  return {
    ...graph,
    nodes: [...graph.nodes, newNode],
  }
}

/**
 * Adiciona uma aresta ao grafo e retorna um NOVO grafo (não muta o original).
 * A aresta só é adicionada se os nós de origem e destino existirem.
 * Se um id for informado e já existir, o grafo original é retornado sem alterações.
 */
export function addEdge(graph: Graph, edge: NewGraphEdge & { id?: string }): Graph {
  const hasSource = graph.nodes.some((node) => node.id === edge.source)
  const hasTarget = graph.nodes.some((node) => node.id === edge.target)
  if (!hasSource || !hasTarget) {
    return graph
  }

  const id = edge.id ?? createId('edge')
  if (graph.edges.some((existing) => existing.id === id)) {
    return graph
  }

  const newEdge: GraphEdge = {
    id,
    source: edge.source,
    target: edge.target,
    ...(edge.weight !== undefined ? { weight: edge.weight } : {}),
  }

  return {
    ...graph,
    edges: [...graph.edges, newEdge],
  }
}

/**
 * Remove um nó do grafo e retorna um NOVO grafo (não muta o original).
 * Também remove todas as arestas conectadas ao nó removido.
 */
export function removeNode(graph: Graph, nodeId: string): Graph {
  const nodeExists = graph.nodes.some((node) => node.id === nodeId)
  if (!nodeExists) {
    return graph
  }

  return {
    ...graph,
    nodes: graph.nodes.filter((node) => node.id !== nodeId),
    edges: graph.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
  }
}

/**
 * Remove uma aresta do grafo e retorna um NOVO grafo (não muta o original).
 */
export function removeEdge(graph: Graph, edgeId: string): Graph {
  const edgeExists = graph.edges.some((edge) => edge.id === edgeId)
  if (!edgeExists) {
    return graph
  }

  return {
    ...graph,
    edges: graph.edges.filter((edge) => edge.id !== edgeId),
  }
}

/**
 * Representa um vizinho alcançável a partir de um nó.
 * - node: o nó vizinho.
 * - edge: a aresta que conecta o nó atual ao vizinho.
 */
export interface Neighbor {
  node: GraphNode
  edge: GraphEdge
}

/**
 * Retorna os vizinhos de um nó.
 * Respeita a direção do grafo:
 * - grafo direcionado: considera apenas arestas que saem do nó (source === nodeId).
 * - grafo não-direcionado: considera arestas em ambos os sentidos.
 *
 * Se o nó não existir, retorna uma lista vazia.
 */
export function getNeighbors(graph: Graph, nodeId: string): Neighbor[] {
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]))
  if (!nodeById.has(nodeId)) {
    return []
  }

  const neighbors: Neighbor[] = []

  for (const edge of graph.edges) {
    if (edge.source === nodeId) {
      const neighborNode = nodeById.get(edge.target)
      if (neighborNode) {
        neighbors.push({ node: neighborNode, edge })
      }
      continue
    }

    // Em grafos não-direcionados, uma aresta também pode ser percorrida no sentido inverso.
    if (!graph.directed && edge.target === nodeId) {
      const neighborNode = nodeById.get(edge.source)
      if (neighborNode) {
        neighbors.push({ node: neighborNode, edge })
      }
    }
  }

  return neighbors
}
