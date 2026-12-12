import { describe, expect, it } from 'vitest'
import { DIJKSTRA_NEGATIVE_WEIGHT_ERROR, dijkstraAlgorithm } from './dijkstra'
import { validateAlgorithmRequirements } from './validateRequirements'
import { addEdge, addNode, createEmptyGraph, validateSteps } from '../utils'
import type { AlgorithmStep, Graph } from '../types'

interface NodeSpec {
  id: string
  label: string
}

interface EdgeSpec {
  id: string
  source: string
  target: string
  weight: number
}

function graphFrom(nodes: NodeSpec[], edges: EdgeSpec[], directed = false): Graph {
  let graph = createEmptyGraph({ directed, weighted: true })
  for (const node of nodes) {
    graph = addNode(graph, { id: node.id, x: 0, y: 0, label: node.label })
  }
  for (const edge of edges) {
    graph = addEdge(graph, edge)
  }
  return graph
}

function lastStep(steps: AlgorithmStep[]): AlgorithmStep {
  const step = steps[steps.length - 1]
  if (!step) throw new Error('A execução não produziu passos.')
  return step
}

function finalDistances(steps: AlgorithmStep[]): Record<string, number> {
  return lastStep(steps).structures?.distances ?? {}
}

describe('Dijkstra', () => {
  it('expõe pseudocódigo em português e exige pesos', () => {
    expect(dijkstraAlgorithm.requires).toEqual({
      startNode: true,
      weighted: true,
      targetNode: true,
    })
    expect(dijkstraAlgorithm.name).toContain('Dijkstra')
  })

  it('encontra o caminho mais barato mesmo com mais arestas', () => {
    // A-D direto custa 10; A-B-C-D custa 3 (mais arestas, mais barato).
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 1 },
        { id: 'e2', source: 'b', target: 'c', weight: 1 },
        { id: 'e3', source: 'c', target: 'd', weight: 1 },
        { id: 'e4', source: 'a', target: 'd', weight: 10 },
      ],
    )

    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a', targetNode: 'd' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(finalDistances(steps)).toMatchObject({ a: 0, b: 1, c: 2, d: 3 })

    const final = lastStep(steps)
    expect(final.type).toBe('done')
    expect(final.message).toContain('Caminho: A → B → C → D (custo 3)')
    expect(final.edgeStates.e1).toBe('path')
    expect(final.edgeStates.e2).toBe('path')
    expect(final.edgeStates.e3).toBe('path')
    expect(final.edgeStates.e4).not.toBe('path')
  })

  it('mostra árvore completa quando não há destino', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 2 },
        { id: 'e2', source: 'a', target: 'c', weight: 4 },
      ],
    )

    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })
    const final = lastStep(steps)
    expect(final.message).toContain('Árvore de caminhos mínimos a partir de A')
    expect(final.edgeStates.e1).toBe('path')
    expect(final.edgeStates.e2).toBe('path')
  })

  it('grafo direcionado deixa nós inalcançáveis com ∞', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 2 },
        { id: 'e2', source: 'c', target: 'd', weight: 1 },
      ],
      true,
    )

    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    const distances = finalDistances(steps)
    expect(distances.a).toBe(0)
    expect(distances.b).toBe(2)
    expect(distances.c).toBe(Infinity)
    expect(distances.d).toBe(Infinity)
    expect(lastStep(steps).message).toContain('Nós inalcançáveis: C, D')
    expect(lastStep(steps).nodeStates.c).toBe('default')
  })

  it('escolhe a aresta mais barata entre arestas paralelas', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 5 },
        { id: 'e2', source: 'a', target: 'b', weight: 2 },
        { id: 'e3', source: 'b', target: 'c', weight: 1 },
      ],
    )

    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(finalDistances(steps)).toMatchObject({ a: 0, b: 2, c: 3 })
    const final = lastStep(steps)
    expect(final.edgeStates.e2).toBe('path')
    expect(final.edgeStates.e3).toBe('path')
    expect(final.edgeStates.e1).not.toBe('path')
  })

  it('aceita peso zero', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 0 },
        { id: 'e2', source: 'b', target: 'c', weight: 0 },
      ],
    )

    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a', targetNode: 'c' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(finalDistances(steps)).toMatchObject({ a: 0, b: 0, c: 0 })
    expect(lastStep(steps).message).toContain('Caminho: A → B → C (custo 0)')
  })

  it('recusa pesos negativos na validação e na execução', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      [{ id: 'e1', source: 'a', target: 'b', weight: -1 }],
    )

    expect(dijkstraAlgorithm.validate?.(graph, { startNode: 'a' })).toEqual([
      DIJKSTRA_NEGATIVE_WEIGHT_ERROR,
    ])
    const validation = validateAlgorithmRequirements(dijkstraAlgorithm, graph, {
      startNode: 'a',
    })
    expect(validation.ok).toBe(false)
    expect(validation.errors).toContain(DIJKSTRA_NEGATIVE_WEIGHT_ERROR)

    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(lastStep(steps).type).toBe('done')
    expect(lastStep(steps).message).toBe(DIJKSTRA_NEGATIVE_WEIGHT_ERROR)
  })

  it('grafo com um único nó tem distância 0', () => {
    const graph = graphFrom([{ id: 'a', label: 'A' }], [])
    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })

    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(finalDistances(steps)).toEqual({ a: 0 })
    expect(lastStep(steps).type).toBe('done')
    expect(lastStep(steps).message).toContain('Árvore de caminhos mínimos a partir de A')
    // inicialização, extração, distância final e conclusão
    expect(steps).toHaveLength(4)
  })

  it('exibe a fila de prioridade ordenada com pares (nó, distância)', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 3 },
        { id: 'e2', source: 'a', target: 'c', weight: 1 },
      ],
    )

    const steps = dijkstraAlgorithm.run(graph, { startNode: 'a' })
    const queueStep = steps.find(
      (step) => step.structures?.queue && step.structures.queue.length > 1,
    )
    expect(queueStep).toBeDefined()
    const entries = (queueStep?.structures?.queue ?? []).filter(
      (entry): entry is { nodeId: string; distance: number } => typeof entry !== 'string',
    )
    expect(entries.map((entry) => entry.nodeId)).toEqual(['c', 'b'])
    expect(entries[0]?.distance).toBeLessThan(entries[1]?.distance ?? Infinity)
  })
})
