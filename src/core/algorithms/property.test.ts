import { describe, expect, it } from 'vitest'
import type { AlgorithmStep, Graph, GraphEdge } from '../types'
import { validateSteps } from '../utils/validateSteps'
import { bfsAlgorithm } from './bfs'
import { dfsAlgorithm } from './dfs'
import { dijkstraAlgorithm } from './dijkstra'
import { kruskalAlgorithm } from './kruskal'
import { isPlanar } from './planarity/isPlanar'
import { completeBipartite, completeGraph, petersenGraph, subdivide } from './planarity/graphFixtures'
import { findKuratowskiSubgraph } from './planarity/kuratowski'
import { planarityAlgorithm } from './planarity'
import { primAlgorithm } from './prim'

/**
 * PRNG determinístico (mulberry32). A mesma semente sempre produz a mesma
 * sequência, então as propriedades são reproduzíveis e não geram flakiness.
 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SEEDS = Array.from({ length: 24 }, (_, index) => 1000 + index)

function randomGraph(seed: number, weighted: boolean): Graph {
  const rand = mulberry32(seed)
  const nodeCount = 2 + Math.floor(rand() * 7)
  const edgeProbability = 0.15 + rand() * 0.65
  const nodes = Array.from({ length: nodeCount }, (_, index) => ({
    id: `n${index}`,
    label: `N${index}`,
    x: index * 40,
    y: (index % 3) * 40,
  }))
  const edges: GraphEdge[] = []
  for (let source = 0; source < nodeCount; source += 1) {
    for (let target = source + 1; target < nodeCount; target += 1) {
      if (rand() >= edgeProbability) continue
      edges.push({
        id: `e${source}-${target}`,
        source: `n${source}`,
        target: `n${target}`,
        ...(weighted ? { weight: Math.floor(rand() * 10) } : {}),
      })
    }
  }
  return { nodes, edges, directed: false, weighted }
}

function lastStep(steps: AlgorithmStep[]): AlgorithmStep {
  const step = steps[steps.length - 1]
  if (!step) throw new Error('o algoritmo não gerou passos')
  return step
}

function numberExtra(step: AlgorithmStep, key: string): number {
  const value = step.structures?.extra?.[key]
  if (typeof value !== 'number') throw new Error(`extra.${key} não é um número`)
  return value
}

function reachableFrom(graph: Graph, start: string): Set<string> {
  const adjacency = new Map<string, string[]>()
  for (const node of graph.nodes) adjacency.set(node.id, [])
  for (const edge of graph.edges) {
    adjacency.get(edge.source)?.push(edge.target)
    if (!graph.directed) adjacency.get(edge.target)?.push(edge.source)
  }

  const reached = new Set<string>([start])
  const pending = [start]
  while (pending.length > 0) {
    const current = pending.pop()
    if (current === undefined) continue
    for (const neighbor of adjacency.get(current) ?? []) {
      if (reached.has(neighbor)) continue
      reached.add(neighbor)
      pending.push(neighbor)
    }
  }
  return reached
}

function referenceHopDistances(graph: Graph, start: string): Map<string, number> {
  const adjacency = new Map<string, string[]>()
  for (const node of graph.nodes) adjacency.set(node.id, [])
  for (const edge of graph.edges) {
    adjacency.get(edge.source)?.push(edge.target)
    adjacency.get(edge.target)?.push(edge.source)
  }

  const distances = new Map<string, number>([[start, 0]])
  const queue = [start]
  while (queue.length > 0) {
    const current = queue.shift()
    if (current === undefined) continue
    const currentDistance = distances.get(current) ?? 0
    for (const neighbor of adjacency.get(current) ?? []) {
      if (distances.has(neighbor)) continue
      distances.set(neighbor, currentDistance + 1)
      queue.push(neighbor)
    }
  }
  return distances
}

/** Bellman-Ford de referência, usado apenas no teste. */
function bellmanFord(graph: Graph, start: string): Map<string, number> {
  const distances = new Map<string, number>(graph.nodes.map((node) => [node.id, Infinity]))
  distances.set(start, 0)

  const edges: Array<{ source: string; target: string; weight: number }> = []
  for (const edge of graph.edges) {
    const weight = edge.weight ?? 1
    edges.push({ source: edge.source, target: edge.target, weight })
    if (!graph.directed) edges.push({ source: edge.target, target: edge.source, weight })
  }

  for (let round = 0; round < graph.nodes.length - 1; round += 1) {
    for (const edge of edges) {
      const sourceDistance = distances.get(edge.source) ?? Infinity
      if (sourceDistance + edge.weight < (distances.get(edge.target) ?? Infinity)) {
        distances.set(edge.target, sourceDistance + edge.weight)
      }
    }
  }
  return distances
}

/** Kruskal de referência, usado apenas no teste. */
function referenceSpanningWeight(graph: Graph): number {
  const parent = new Map<string, string>(graph.nodes.map((node) => [node.id, node.id]))

  const find = (id: string): string => {
    let current = id
    for (;;) {
      const next = parent.get(current)
      if (next === undefined || next === current) break
      current = next
    }
    let node = id
    while (node !== current) {
      const next = parent.get(node)
      if (next === undefined) break
      parent.set(node, current)
      node = next
    }
    return current
  }

  const edges = [...graph.edges].sort((a, b) => {
    const byWeight = (a.weight ?? 1) - (b.weight ?? 1)
    return byWeight !== 0 ? byWeight : a.id.localeCompare(b.id)
  })

  let total = 0
  let selected = 0
  for (const edge of edges) {
    if (find(edge.source) === find(edge.target)) continue
    parent.set(find(edge.source), find(edge.target))
    total += edge.weight ?? 1
    selected += 1
  }
  return selected === graph.nodes.length - 1 ? total : Number.NaN
}

function stateIds(step: AlgorithmStep): Set<string> {
  return new Set(
    Object.entries(step.nodeStates)
      .filter(([, state]) => state !== 'default')
      .map(([id]) => id),
  )
}

function sameSet(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false
  for (const item of a) if (!b.has(item)) return false
  return true
}

describe('propriedades dos algoritmos de busca', () => {
  it('BFS e DFS visitam exatamente os nós alcançáveis', () => {
    const failures: string[] = []

    for (const seed of SEEDS) {
      const graph = randomGraph(seed, false)
      const start = 'n0'
      const reachable = reachableFrom(graph, start)
      const bfsFinal = lastStep(bfsAlgorithm.run(graph, { startNode: start }))
      const dfsFinal = lastStep(dfsAlgorithm.run(graph, { startNode: start }))

      if (!sameSet(stateIds(bfsFinal), reachable)) {
        failures.push(`seed ${seed}: BFS visitou ${[...stateIds(bfsFinal)]}, esperado ${[...reachable]}`)
      }
      if (!sameSet(stateIds(dfsFinal), reachable)) {
        failures.push(`seed ${seed}: DFS visitou ${[...stateIds(dfsFinal)]}, esperado ${[...reachable]}`)
      }
    }

    expect(failures).toEqual([])
  })

  it('os níveis da BFS coincidem com as distâncias em arestas de referência', () => {
    const failures: string[] = []

    for (const seed of SEEDS) {
      const graph = randomGraph(seed, false)
      const start = 'n0'
      const expected = referenceHopDistances(graph, start)
      const levels = lastStep(bfsAlgorithm.run(graph, { startNode: start })).structures?.extra?.levels

      if (!levels || typeof levels !== 'object' || Array.isArray(levels)) {
        failures.push(`seed ${seed}: níveis ausentes`)
        continue
      }
      for (const [nodeId, distance] of expected) {
        if ((levels as Record<string, unknown>)[nodeId] !== distance) {
          failures.push(`seed ${seed}: nível de ${nodeId} não é ${distance}`)
        }
      }
    }

    expect(failures).toEqual([])
  })

  it('DFS descobre cada nó antes de finalizá-lo, com tempos únicos', () => {
    const failures: string[] = []

    for (const seed of SEEDS) {
      const graph = randomGraph(seed, false)
      const final = lastStep(dfsAlgorithm.run(graph, { startNode: 'n0' }))
      const discovery = final.structures?.extra?.discovery
      const finish = final.structures?.extra?.finish
      if (!discovery || !finish || typeof discovery !== 'object' || typeof finish !== 'object') {
        failures.push(`seed ${seed}: tempos ausentes`)
        continue
      }

      const discoveryMap = discovery as Record<string, unknown>
      const finishMap = finish as Record<string, unknown>
      const times: number[] = []
      for (const nodeId of Object.keys(discoveryMap)) {
        const discovered = discoveryMap[nodeId]
        const finished = finishMap[nodeId]
        if (typeof discovered !== 'number' || typeof finished !== 'number') {
          failures.push(`seed ${seed}: tempo inválido para ${nodeId}`)
          continue
        }
        if (discovered >= finished) {
          failures.push(`seed ${seed}: ${nodeId} finalizado antes de ser descoberto`)
        }
        times.push(discovered, finished)
      }
      if (new Set(times).size !== times.length) {
        failures.push(`seed ${seed}: tempos de descoberta/término repetidos`)
      }
    }

    expect(failures).toEqual([])
  })
})

describe('propriedades do caminho mínimo', () => {
  it('Dijkstra concorda com Bellman-Ford em grafos com pesos não negativos', () => {
    const failures: string[] = []

    for (const seed of SEEDS) {
      const graph = randomGraph(seed, true)
      const start = 'n0'
      const expected = bellmanFord(graph, start)
      const distances = lastStep(dijkstraAlgorithm.run(graph, { startNode: start })).structures?.distances
      if (!distances) {
        failures.push(`seed ${seed}: distâncias ausentes`)
        continue
      }

      for (const [nodeId, distance] of expected) {
        if (distances[nodeId] !== distance) {
          failures.push(`seed ${seed}: distância de ${nodeId} = ${distances[nodeId]}, esperado ${distance}`)
        }
      }
    }

    expect(failures).toEqual([])
  })
})

describe('propriedades das árvores geradoras', () => {
  it('Prim e Kruskal têm o mesmo peso total em grafos conexos', () => {
    const failures: string[] = []

    for (const seed of SEEDS) {
      const graph = randomGraph(seed, true)
      const start = 'n0'
      if (reachableFrom(graph, start).size !== graph.nodes.length) continue

      const primFinal = lastStep(primAlgorithm.run(graph, { startNode: start }))
      const kruskalFinal = lastStep(kruskalAlgorithm.run(graph, {}))
      const primExtra = primFinal.structures?.extra
      const kruskalExtra = kruskalFinal.structures?.extra
      const primWeight = numberExtra(primFinal, 'totalWeight')
      const kruskalWeight = numberExtra(kruskalFinal, 'totalWeight')
      const reference = referenceSpanningWeight(graph)
      if (primExtra?.coveredAll !== true) {
        failures.push(`seed ${seed}: Prim não cobriu todos os nós`)
      }
      if (kruskalExtra?.complete !== true) {
        failures.push(`seed ${seed}: Kruskal não completou a árvore`)
      }
      if (primWeight !== kruskalWeight) {
        failures.push(`seed ${seed}: Prim=${primWeight}, Kruskal=${kruskalWeight}`)
      }
      if (primWeight !== reference) {
        failures.push(`seed ${seed}: Prim=${primWeight}, referência=${reference}`)
      }
      if (kruskalWeight !== reference) {
        failures.push(`seed ${seed}: Kruskal=${kruskalWeight}, referência=${reference}`)
      }
    }

    expect(failures).toEqual([])
  })
})

describe('propriedades de planaridade', () => {
  it('respeita a cota de Euler e todo subgrafo de Kuratowski é não planar', () => {
    const failures: string[] = []
    const fixed: Array<{ name: string; graph: Graph }> = [
      { name: 'K5', graph: completeGraph(['a', 'b', 'c', 'd', 'e']) },
      { name: 'K3,3', graph: completeBipartite(['a', 'b', 'c'], ['d', 'e', 'f']) },
      { name: 'Petersen', graph: petersenGraph() },
      { name: 'K5 subdividido', graph: subdivide(completeGraph(['a', 'b', 'c', 'd', 'e']), 'e1', 's') },
    ]
    const cases: Array<{ name: string; graph: Graph }> = [
      ...fixed,
      ...SEEDS.map((seed) => ({ name: `seed ${seed}`, graph: randomGraph(seed, false) })),
    ]

    for (const { name, graph } of cases) {
      const nodeCount = graph.nodes.length
      const edgeCount = graph.edges.length
      const planar = isPlanar(graph)

      if (planar && nodeCount >= 3 && edgeCount > 3 * nodeCount - 6) {
        failures.push(`${name}: planar com m=${edgeCount} > 3n-6`)
      }

      const kuratowski = findKuratowskiSubgraph(graph)
      if (planar) {
        if (kuratowski !== null) failures.push(`${name}: Kuratowski em grafo planar`)
        continue
      }

      if (!kuratowski) {
        failures.push(`${name}: grafo não planar sem subgrafo de Kuratowski`)
        continue
      }
      if (kuratowski.edgeIds.length === 0) {
        failures.push(`${name}: subgrafo de Kuratowski sem arestas`)
      }

      const subgraph: Graph = {
        nodes: kuratowski.vertices.map((id) => ({ id, label: id, x: 0, y: 0 })),
        edges: kuratowski.edges.map(([source, target], index) => ({
          id: `k${index}`,
          source,
          target,
        })),
        directed: false,
        weighted: false,
      }

      if (isPlanar(subgraph)) {
        failures.push(`${name}: subgrafo de Kuratowski ${kuratowski.type} é planar`)
      }
    }

    expect(failures).toEqual([])
  })

  it('validateSteps aceita todos os passos gerados', () => {
    const failures: string[] = []

    for (const seed of SEEDS) {
      const unweighted = randomGraph(seed, false)
      const weighted = randomGraph(seed, true)
      const runs: Array<{ name: string; graph: Graph; steps: AlgorithmStep[] }> = [
        { name: 'BFS', graph: unweighted, steps: bfsAlgorithm.run(unweighted, { startNode: 'n0' }) },
        { name: 'DFS', graph: unweighted, steps: dfsAlgorithm.run(unweighted, { startNode: 'n0' }) },
        {
          name: 'Dijkstra',
          graph: weighted,
          steps: dijkstraAlgorithm.run(weighted, { startNode: 'n0' }),
        },
        { name: 'Prim', graph: weighted, steps: primAlgorithm.run(weighted, { startNode: 'n0' }) },
        { name: 'Kruskal', graph: weighted, steps: kruskalAlgorithm.run(weighted, {}) },
        { name: 'Planaridade', graph: unweighted, steps: planarityAlgorithm.run(unweighted, {}) },
      ]

      for (const run of runs) {
        const result = validateSteps(run.graph, run.steps)
        if (!result.valid) {
          failures.push(`seed ${seed}, ${run.name}: ${result.errors[0] ?? 'erro desconhecido'}`)
        }
      }
    }

    expect(failures).toEqual([])
  })
})
