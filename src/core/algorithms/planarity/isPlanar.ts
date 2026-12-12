import type { Graph } from '../../types'
import { biconnectedComponents, type Adjacency, type BiconnectedBlock } from './blocks'
import { isBlockPlanar, type DmpEvent } from './dmp'
import { evaluateQuickChecks } from './quickChecks'
import { toSimpleUndirected, type SimpleEdge, type SimpleUndirectedGraph } from './simpleGraph'

/** Como a planaridade de um bloco foi decidida. */
export type BlockDecision = 'trivial' | 'euler' | 'bipartite' | 'dmp'

export interface BlockAnalysis {
  block: BiconnectedBlock
  planar: boolean
  decision: BlockDecision
  reason: string
  /** Eventos do DMP (vazio quando o bloco foi decidido por verificação rápida). */
  dmpEvents: DmpEvent[]
}

export interface PlanarityAnalysis {
  planar: boolean
  reason: string
  simple: SimpleUndirectedGraph
  blocks: BiconnectedBlock[]
  articulationPoints: string[]
  blockAnalyses: BlockAnalysis[]
  /** Índice do primeiro bloco não planar, quando houver. */
  failedBlockIndex?: number
}

/** Constrói a lista de adjacência de um bloco biconexo. */
export function blockAdjacency(block: BiconnectedBlock): Adjacency {
  const adj: Adjacency = new Map()
  for (const vertex of block.vertices) adj.set(vertex, new Set())
  for (const [a, b] of block.edges) {
    adj.get(a)?.add(b)
    adj.get(b)?.add(a)
  }
  return adj
}

/** Constrói a lista de adjacência a partir de arestas simples e vértices. */
export function adjacencyFromEdges(vertices: string[], edges: SimpleEdge[]): Adjacency {
  const adj: Adjacency = new Map()
  for (const vertex of vertices) adj.set(vertex, new Set())
  for (const [a, b] of edges) {
    if (!adj.has(a)) adj.set(a, new Set())
    if (!adj.has(b)) adj.set(b, new Set())
    adj.get(a)?.add(b)
    adj.get(b)?.add(a)
  }
  return adj
}

/**
 * Analisa um bloco: verificações rápidas primeiro e, se inconclusivo, DMP.
 * `captureEvents` evita acumular eventos quando o resultado é descartado
 * (usado pelo teste de Kuratowski, que roda o teste várias vezes).
 */
function analyzeBlock(block: BiconnectedBlock, captureEvents: boolean): BlockAnalysis {
  const adj = blockAdjacency(block)
  const quick = evaluateQuickChecks(adj)

  if (quick.verdict === 'planar') {
    return { block, planar: true, decision: 'trivial', reason: quick.reason, dmpEvents: [] }
  }

  if (quick.verdict === 'nonplanar') {
    return {
      block,
      planar: false,
      decision: quick.kind === 'bipartite' ? 'bipartite' : 'euler',
      reason: quick.reason,
      dmpEvents: [],
    }
  }

  const dmpEvents: DmpEvent[] = []
  const planar = captureEvents
    ? isBlockPlanar(adj, (event) => dmpEvents.push(event))
    : isBlockPlanar(adj)
  const failure = dmpEvents.find((event) => event.type === 'failure')

  return {
    block,
    planar,
    decision: 'dmp',
    reason:
      failure && failure.type === 'failure'
        ? failure.reason
        : planar
          ? 'O bloco foi embutido completamente pelo DMP.'
          : 'O DMP não conseguiu embutir o bloco.',
    dmpEvents,
  }
}

function analyzeBlocks(blocks: BiconnectedBlock[], captureEvents: boolean): BlockAnalysis[] {
  return blocks.map((block) => analyzeBlock(block, captureEvents))
}

/**
 * Testa planaridade diretamente de uma lista de adjacência simples, sem passar
 * pela conversão de `Graph`. Reaproveitado pelo teste de Kuratowski, que remove
 * arestas repetidamente.
 */
export function isAdjacencyPlanar(adj: Adjacency): boolean {
  const { blocks } = biconnectedComponents(adj)
  return analyzeBlocks(blocks, false).every((analysis) => analysis.planar)
}

/**
 * Analisa a planaridade de um grafo:
 * 1. simplifica (ignora direção, laços e arestas paralelas);
 * 2. divide em blocos biconexos (um grafo é planar sse todos os blocos são);
 * 3. aplica as verificações rápidas em cada bloco;
 * 4. quando inconclusivo, executa o DMP no bloco.
 */
export function analyzePlanarity(graph: Graph): PlanarityAnalysis {
  const simple = toSimpleUndirected(graph)
  const { blocks, articulationPoints } = biconnectedComponents(simple.adj)
  const blockAnalyses = analyzeBlocks(blocks, true)
  const failedBlockIndex = blockAnalyses.findIndex((analysis) => !analysis.planar)
  const planar = failedBlockIndex === -1

  return {
    planar,
    reason: planar
      ? blocks.length === 0
        ? 'O grafo não possui arestas: é planar.'
        : 'Todos os blocos biconexos são planares.'
      : (blockAnalyses[failedBlockIndex]?.reason ?? 'Bloco não planar.'),
    simple,
    blocks,
    articulationPoints,
    blockAnalyses,
    failedBlockIndex: failedBlockIndex === -1 ? undefined : failedBlockIndex,
  }
}

/** Retorna `true` se o grafo é planar. */
export function isPlanar(graph: Graph): boolean {
  return analyzePlanarity(graph).planar
}
