import type { Graph } from '../../types'
import { adjacencyFromEdges, isAdjacencyPlanar } from './isPlanar'
import { toSimpleUndirected, type SimpleEdge, type SimpleEdgeInfo } from './simpleGraph'

export type KuratowskiType = 'K5' | 'K3,3'

export interface KuratowskiResult {
  type: KuratowskiType
  /** Ids das arestas originais que formam o subgrafo minimal. */
  edgeIds: string[]
  edges: SimpleEdge[]
  vertices: string[]
  /** Os 5 (K5) ou 6 (K3,3) vértices de ramificação. */
  branchVertices: string[]
}

/**
 * Eventos da extração, usados pela animação:
 * - trial: uma aresta foi testada (removida ou devolvida);
 * - result: subgrafo minimal encontrado.
 */
export type KuratowskiEvent =
  | {
      type: 'trial'
      edgeId: string
      removed: boolean
      remainingEdgeIds: string[]
    }
  | { type: 'result'; result: KuratowskiResult }

function removeEdge(edges: SimpleEdgeInfo[], key: string): SimpleEdgeInfo[] {
  return edges.filter((edge) => edge.key !== key)
}

function toAdjacency(vertices: string[], edges: SimpleEdgeInfo[]) {
  return adjacencyFromEdges(
    vertices,
    edges.map((edge) => [edge.source, edge.target] as SimpleEdge),
  )
}

/**
 * Extração de um subgrafo de Kuratowski para grafos NÃO planares.
 *
 * Estratégia gulosa: percorre as arestas em ordem estável e tenta removê-las.
 * Se o grafo continua não planar, a remoção é definitiva; caso contrário, a
 * aresta é devolvida. Como a planaridade é monotônica por subgrafos, o resultado
 * é um subgrafo minimal (remover qualquer aresta restante o torna planar) e,
 * pelo teorema de Kuratowski, é uma subdivisão de K5 ou de K3,3.
 *
 * Complexidade: O(m · custo do teste de planaridade). Cada teste roda em
 * O(m · (n + m)) no pior caso do DMP, então o total é O(m² · (n + m)).
 * Para grafos pequenos (o caso de uso da interface) isso é adequado.
 */
export function findKuratowskiSubgraph(
  graph: Graph,
  onEvent?: (event: KuratowskiEvent) => void,
): KuratowskiResult | null {
  const simple = toSimpleUndirected(graph)
  if (isAdjacencyPlanar(simple.adj)) return null

  const originalIdOf = (edge: SimpleEdgeInfo): string =>
    simple.edgeIdByKey.get(edge.key) ?? edge.originalEdgeId

  const vertices = simple.nodeIds
  let remaining = [...simple.edges]

  for (const edge of simple.edges) {
    const candidate = removeEdge(remaining, edge.key)
    const removed = !isAdjacencyPlanar(toAdjacency(vertices, candidate))
    if (removed) {
      remaining = candidate
    }
    onEvent?.({
      type: 'trial',
      edgeId: originalIdOf(edge),
      removed,
      remainingEdgeIds: remaining.map(originalIdOf),
    })
  }

  const finalAdj = toAdjacency(vertices, remaining)
  const degreeOf = (vertex: string): number => finalAdj.get(vertex)?.size ?? 0
  const activeVertices = vertices.filter((vertex) => degreeOf(vertex) > 0)
  const branchVertices = activeVertices.filter((vertex) => degreeOf(vertex) >= 3)

  const edgeIds = remaining.map(originalIdOf)

  const type: KuratowskiType =
    branchVertices.length === 5 && branchVertices.every((vertex) => degreeOf(vertex) === 4)
      ? 'K5'
      : 'K3,3'

  const result: KuratowskiResult = {
    type,
    edgeIds,
    edges: remaining.map((edge) => [edge.source, edge.target] as SimpleEdge),
    vertices: activeVertices,
    branchVertices: branchVertices.sort(),
  }
  onEvent?.({ type: 'result', result })
  return result
}
