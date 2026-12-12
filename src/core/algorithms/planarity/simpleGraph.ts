import type { Graph } from '../../types'

/** Aresta simples não direcionada, com extremos em ordem canônica (menor id primeiro). */
export type SimpleEdge = readonly [string, string]

/** Aresta simples que representa uma ou mais arestas originais. */
export interface SimpleEdgeInfo {
  key: string
  source: string
  target: string
  /** Id da aresta original escolhida como representante. */
  originalEdgeId: string
}

export interface SimpleUndirectedGraph {
  /** Lista de adjacência simples (sem laços nem arestas paralelas). */
  adj: Map<string, Set<string>>
  edges: SimpleEdgeInfo[]
  /** Mapa chave canônica da aresta simples -> id da aresta original representante. */
  edgeIdByKey: Map<string, string>
  edgeByKey: Map<string, SimpleEdgeInfo>
  nodeIds: string[]
  /** Ids de arestas originais removidas por serem laços. */
  loopsIgnored: string[]
  /** Ids de arestas originais removidas por serem paralelas a uma já vista. */
  parallelIgnored: string[]
  originalEdgeCount: number
}

/**
 * Chave canônica de uma aresta não direcionada.
 * Usa um separador que não aparece em ids gerados pela aplicação.
 */
export function simpleEdgeKey(a: string, b: string): string {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`
}

/** Cria uma aresta com extremos em ordem canônica. */
export function makeSimpleEdge(a: string, b: string): SimpleEdge {
  return a < b ? [a, b] : [b, a]
}

/** Reconstrói uma aresta a partir da chave canônica. */
export function simpleEdgeFromKey(key: string): SimpleEdge {
  const [a, b] = key.split('\u0000')
  if (a === undefined || b === undefined) {
    return [key, key]
  }
  return makeSimpleEdge(a, b)
}

/** Lista as arestas simples de uma lista de adjacência, em ordem determinística. */
export function edgesOfAdjacency(adj: Map<string, Set<string>>): SimpleEdge[] {
  const edges: SimpleEdge[] = []
  for (const u of [...adj.keys()].sort()) {
    const neighbors = adj.get(u)
    if (!neighbors) continue
    for (const v of [...neighbors].sort()) {
      if (u < v) edges.push([u, v])
    }
  }
  return edges
}

/**
 * Converte um grafo da aplicação em um grafo simples não direcionado:
 * - ignora a direção das arestas;
 * - remove laços (source === target);
 * - mantém apenas uma aresta por par não ordenado (a primeira encontrada).
 *
 * O mapeamento `edgeIdByKey` permite destacar no canvas a aresta original
 * correspondente a cada aresta simples.
 */
export function toSimpleUndirected(graph: Graph): SimpleUndirectedGraph {
  const nodeIds = [...graph.nodes.map((node) => node.id)].sort()
  const nodeSet = new Set(nodeIds)
  const adj = new Map<string, Set<string>>()
  for (const id of nodeIds) adj.set(id, new Set<string>())

  const edges: SimpleEdgeInfo[] = []
  const edgeIdByKey = new Map<string, string>()
  const edgeByKey = new Map<string, SimpleEdgeInfo>()
  const loopsIgnored: string[] = []
  const parallelIgnored: string[] = []

  for (const edge of graph.edges) {
    if (edge.source === edge.target) {
      loopsIgnored.push(edge.id)
      continue
    }
    if (!nodeSet.has(edge.source) || !nodeSet.has(edge.target)) continue

    const key = simpleEdgeKey(edge.source, edge.target)
    if (edgeIdByKey.has(key)) {
      parallelIgnored.push(edge.id)
      continue
    }

    const source = edge.source < edge.target ? edge.source : edge.target
    const target = edge.source < edge.target ? edge.target : edge.source
    const info: SimpleEdgeInfo = { key, source, target, originalEdgeId: edge.id }
    edges.push(info)
    edgeIdByKey.set(key, edge.id)
    edgeByKey.set(key, info)
    adj.get(source)?.add(target)
    adj.get(target)?.add(source)
  }

  // Ordena os vizinhos para iterações determinísticas em todos os algoritmos.
  for (const id of nodeIds) {
    const neighbors = adj.get(id)
    if (!neighbors) continue
    adj.set(id, new Set([...neighbors].sort()))
  }

  edges.sort((a, b) => a.key.localeCompare(b.key))

  return {
    adj,
    edges,
    edgeIdByKey,
    edgeByKey,
    nodeIds,
    loopsIgnored,
    parallelIgnored,
    originalEdgeCount: graph.edges.length,
  }
}
