import { describe, expect, it } from 'vitest'
import type { AlgorithmStep, Graph, GraphEdge } from '../types'
import { validateSteps } from '../utils/validateSteps'
import { bfsAlgorithm } from './bfs'
import { dfsAlgorithm } from './dfs'
import { dijkstraAlgorithm } from './dijkstra'
import { kruskalAlgorithm } from './kruskal'
import { planarityAlgorithm } from './planarity'
import { primAlgorithm } from './prim'

const NODE_COUNT = 200
const EDGE_COUNT = 400

/**
 * Grafo planar determinístico de 200 nós e 400 arestas:
 * um leque maximal outerplanar (2n-3 = 397 arestas) com 3 cordas externas.
 * Evita que o teste de desempenho caia na extração de Kuratowski.
 */
function buildPerformanceGraph(): Graph {
  const nodes = Array.from({ length: NODE_COUNT }, (_, index) => ({
    id: `n${index}`,
    label: `N${index}`,
    x: index * 10,
    y: (index % 10) * 10,
  }))
  const edges: GraphEdge[] = []
  const add = (source: number, target: number): void => {
    edges.push({
      id: `e${edges.length}`,
      source: `n${source}`,
      target: `n${target}`,
      weight: (edges.length % 9) + 1,
    })
  }

  // Leque: centro ligado a todos + caminho entre os demais vértices.
  for (let index = 1; index < NODE_COUNT; index += 1) add(0, index)
  for (let index = 1; index < NODE_COUNT - 1; index += 1) add(index, index + 1)
  // Cordas externas que não se cruzam (mantêm a planaridade).
  add(1, 4)
  add(10, 13)
  add(100, 103)

  return { nodes, edges, directed: false, weighted: true }
}

interface Measurement {
  name: string
  steps: number
  milliseconds: number
}

function measure(name: string, run: () => AlgorithmStep[]): Measurement {
  const start = performance.now()
  const steps = run()
  const milliseconds = performance.now() - start
  return { name, steps: steps.length, milliseconds }
}

describe('desempenho com 200 nós e 400 arestas', () => {
  it('mede tempo e passos por algoritmo e valida os passos gerados', () => {
    const graph = buildPerformanceGraph()

    expect(graph.nodes).toHaveLength(NODE_COUNT)
    expect(graph.edges).toHaveLength(EDGE_COUNT)

    const measurements = [
      measure('BFS', () => bfsAlgorithm.run(graph, { startNode: 'n0' })),
      measure('DFS', () => dfsAlgorithm.run(graph, { startNode: 'n0' })),
      measure('Dijkstra', () => dijkstraAlgorithm.run(graph, { startNode: 'n0', targetNode: 'n199' })),
      measure('Prim', () => primAlgorithm.run(graph, { startNode: 'n0' })),
      measure('Kruskal', () => kruskalAlgorithm.run(graph, {})),
      measure('Planaridade', () => planarityAlgorithm.run(graph, {})),
    ]

    const lines = measurements.map(
      (item) =>
        `${item.name.padEnd(12)} ${String(item.steps).padStart(7)} passos ${item.milliseconds
          .toFixed(1)
          .padStart(9)} ms`,
    )
    console.log(`\nDesempenho com ${NODE_COUNT} nós e ${EDGE_COUNT} arestas:\n${lines.join('\n')}`)

    const alerts = measurements
      .filter((item) => item.steps > 5000 || item.milliseconds > 1000)
      .map((item) => `${item.name}: ${item.steps} passos em ${item.milliseconds.toFixed(1)} ms`)
    if (alerts.length > 0) {
      console.log(`\nAcima do limite (5000 passos ou 1 s): ${alerts.join('; ')}`)
    }

    for (const item of measurements) {
      expect(item.steps).toBeGreaterThan(0)
      expect(Number.isFinite(item.milliseconds)).toBe(true)
    }

    const invalid: string[] = []
    for (const [name, run] of [
      ['BFS', () => bfsAlgorithm.run(graph, { startNode: 'n0' })],
      ['DFS', () => dfsAlgorithm.run(graph, { startNode: 'n0' })],
      ['Dijkstra', () => dijkstraAlgorithm.run(graph, { startNode: 'n0', targetNode: 'n199' })],
      ['Prim', () => primAlgorithm.run(graph, { startNode: 'n0' })],
      ['Kruskal', () => kruskalAlgorithm.run(graph, {})],
      ['Planaridade', () => planarityAlgorithm.run(graph, {})],
    ] as const) {
      const result = validateSteps(graph, run())
      if (!result.valid) invalid.push(`${name}: ${result.errors[0] ?? 'erro desconhecido'}`)
    }

    expect(invalid).toEqual([])
  }, 30000)
})
