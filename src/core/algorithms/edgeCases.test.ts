import { describe, expect, it } from 'vitest'
import type { AlgorithmStep, Graph } from '../types'
import { validateSteps } from '../utils/validateSteps'
import { bfsAlgorithm } from './bfs'
import { dfsAlgorithm } from './dfs'
import { DIJKSTRA_NEGATIVE_WEIGHT_ERROR, dijkstraAlgorithm } from './dijkstra'
import { KRUSKAL_DIRECTED_ERROR, kruskalAlgorithm } from './kruskal'
import { planarityAlgorithm } from './planarity'
import { PRIM_DIRECTED_ERROR, primAlgorithm } from './prim'

const emptyGraph: Graph = {
  nodes: [],
  edges: [],
  directed: false,
  weighted: false,
}

function singleNodeGraph(): Graph {
  return {
    nodes: [{ id: 'a', label: 'A', x: 0, y: 0 }],
    edges: [],
    directed: false,
    weighted: true,
  }
}

function lastStep(steps: AlgorithmStep[]): AlgorithmStep {
  const step = steps[steps.length - 1]
  if (!step) throw new Error('o algoritmo não gerou passos')
  return step
}

describe('grafo vazio', () => {
  const cases = [
    ['BFS', bfsAlgorithm, 'Nó inicial inválido'],
    ['DFS', dfsAlgorithm, 'Nó inicial inválido'],
    ['Dijkstra', dijkstraAlgorithm, 'Nó inicial inválido'],
    ['Prim', primAlgorithm, 'Nó inicial inválido'],
    ['Kruskal', kruskalAlgorithm, 'O grafo está vazio'],
  ] as const

  for (const [name, algorithm, expectedMessage] of cases) {
    it(`${name} produz um único passo "done" explicando o motivo`, () => {
      const steps = algorithm.run(emptyGraph, {})

      expect(steps).toHaveLength(1)
      expect(steps[0]?.type).toBe('done')
      expect(steps[0]?.message).toContain(expectedMessage)
      expect(validateSteps(emptyGraph, steps).valid).toBe(true)
    })
  }

  it('planaridade considera o grafo vazio planar', () => {
    const steps = planarityAlgorithm.run(emptyGraph, {})

    
    expect(lastStep(steps).type).toBe('done')
    expect(lastStep(steps).message).toContain('planar')
    expect(lastStep(steps).structures?.extra?.verdict).toBe('planar')
    expect(validateSteps(emptyGraph, steps).valid).toBe(true)
  })
})

describe('grafo com um único nó', () => {
  it('BFS visita o nó inicial no nível 0', () => {
    const graph = singleNodeGraph()
    const steps = bfsAlgorithm.run(graph, { startNode: 'a' })
    const final = lastStep(steps)

    expect(final.type).toBe('done')
    expect(final.nodeStates.a).toBe('visited')
    expect(final.structures?.extra?.levels).toEqual({ a: 0 })
    expect(final.message).toContain('Ordem de visita: A.')
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('DFS descobre e finaliza o nó inicial', () => {
    const graph = singleNodeGraph()
    const steps = dfsAlgorithm.run(graph, { startNode: 'a' })
    const final = lastStep(steps)

    expect(final.type).toBe('done')
    expect(final.nodeStates.a).toBe('visited')
    expect(final.structures?.extra?.discovery).toEqual({ a: 1 })
    expect(final.structures?.extra?.finish).toEqual({ a: 2 })
    expect(final.structures?.stack).toEqual([])
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('Dijkstra define distância zero para o início', () => {
    const graph = singleNodeGraph()
    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })
    const final = lastStep(steps)

    expect(final.type).toBe('done')
    expect(final.structures?.distances).toEqual({ a: 0 })
    expect(final.structures?.extra?.previous).toEqual({ a: null })
    expect(final.message).toContain('Árvore de caminhos mínimos')
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('Prim conclui uma árvore vazia de peso zero', () => {
    const graph = singleNodeGraph()
    const steps = primAlgorithm.run(graph, { startNode: 'a' })
    const extra = lastStep(steps).structures?.extra

    expect(extra?.totalWeight).toBe(0)
    expect(extra?.selectedCount).toBe(0)
    expect(extra?.componentCount).toBe(1)
    expect(extra?.coveredAll).toBe(true)
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('Kruskal conclui uma floresta vazia de peso zero', () => {
    const graph = singleNodeGraph()
    const steps = kruskalAlgorithm.run(graph, {})
    const extra = lastStep(steps).structures?.extra

    expect(extra?.totalWeight).toBe(0)
    expect(extra?.selectedCount).toBe(0)
    expect(extra?.complete).toBe(true)
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('planaridade conclui que um nó isolado é planar', () => {
    const graph = singleNodeGraph()
    const steps = planarityAlgorithm.run(graph, {})

    expect(lastStep(steps).structures?.extra?.verdict).toBe('planar')
    expect(validateSteps(graph, steps).valid).toBe(true)
  })
})

describe('nó inicial inválido em grafo não vazio', () => {
  const graph: Graph = {
    nodes: [
      { id: 'a', label: 'A', x: 0, y: 0 },
      { id: 'b', label: 'B', x: 10, y: 0 },
    ],
    edges: [{ id: 'e1', source: 'a', target: 'b', weight: 1 }],
    directed: false,
    weighted: true,
  }

  for (const [name, algorithm] of [
    ['BFS', bfsAlgorithm],
    ['DFS', dfsAlgorithm],
    ['Dijkstra', dijkstraAlgorithm],
    ['Prim', primAlgorithm],
  ] as const) {
    it(`${name} encerra com um passo de erro`, () => {
      const steps = algorithm.run(graph, { startNode: 'inexistente' })

      expect(steps).toHaveLength(1)
      expect(steps[0]?.type).toBe('done')
      expect(steps[0]?.message).toContain('inválido')
      expect(validateSteps(graph, steps).valid).toBe(true)
    })
  }
})

describe('restrições específicas dos algoritmos', () => {
  it('Prim recusa grafo direcionado', () => {
    const graph: Graph = {
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'b', label: 'B', x: 10, y: 0 },
      ],
      edges: [{ id: 'e1', source: 'a', target: 'b', weight: 1 }],
      directed: true,
      weighted: true,
    }
    const steps = primAlgorithm.run(graph, { startNode: 'a' })

    expect(steps).toHaveLength(1)
    expect(steps[0]?.message).toBe(PRIM_DIRECTED_ERROR)
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('Kruskal recusa grafo direcionado', () => {
    const graph: Graph = {
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'b', label: 'B', x: 10, y: 0 },
      ],
      edges: [{ id: 'e1', source: 'a', target: 'b', weight: 1 }],
      directed: true,
      weighted: true,
    }
    const steps = kruskalAlgorithm.run(graph, {})

    expect(steps).toHaveLength(1)
    expect(steps[0]?.message).toBe(KRUSKAL_DIRECTED_ERROR)
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('Dijkstra recusa pesos negativos mesmo com início válido', () => {
    const graph: Graph = {
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'b', label: 'B', x: 10, y: 0 },
      ],
      edges: [{ id: 'e1', source: 'a', target: 'b', weight: -2 }],
      directed: false,
      weighted: true,
    }
    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })

    expect(steps).toHaveLength(1)
    expect(steps[0]?.message).toBe(DIJKSTRA_NEGATIVE_WEIGHT_ERROR)
    expect(steps[0]?.structures?.distances).toEqual({ a: Infinity, b: Infinity })
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('Kruskal usa peso 1 quando a aresta não define peso', () => {
    const graph: Graph = {
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'b', label: 'B', x: 10, y: 0 },
        { id: 'c', label: 'C', x: 20, y: 0 },
      ],
      edges: [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'c' },
      ],
      directed: false,
      weighted: false,
    }
    const steps = kruskalAlgorithm.run(graph, {})
    const extra = lastStep(steps).structures?.extra

    expect(extra?.totalWeight).toBe(2)
    expect(extra?.selectedCount).toBe(2)
    expect(extra?.complete).toBe(true)
    expect(validateSteps(graph, steps).valid).toBe(true)
  })

  it('Kruskal relata floresta quando o grafo é desconexo', () => {
    const graph: Graph = {
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'b', label: 'B', x: 10, y: 0 },
        { id: 'c', label: 'C', x: 20, y: 0 },
        { id: 'd', label: 'D', x: 30, y: 0 },
      ],
      edges: [
        { id: 'e1', source: 'a', target: 'b', weight: 1 },
        { id: 'e2', source: 'c', target: 'd', weight: 2 },
      ],
      directed: false,
      weighted: true,
    }
    const steps = kruskalAlgorithm.run(graph, {})
    const final = lastStep(steps)
    const extra = final.structures?.extra

    expect(extra?.complete).toBe(false)
    expect(extra?.componentCount).toBe(2)
    expect(extra?.totalWeight).toBe(3)
    expect(final.message).toContain('Floresta')
    expect(validateSteps(graph, steps).valid).toBe(true)
  })
})
