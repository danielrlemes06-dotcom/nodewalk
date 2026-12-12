import { describe, expect, it } from 'vitest'
import { bfsAlgorithm, BFS_PSEUDOCODE } from './bfs'
import { createEmptyGraph, addEdge, addNode, validateSteps } from '../utils'
import type { Graph } from '../types'

function graphFrom(
  nodes: Array<{ id: string; label: string }>,
  edges: Array<{ id: string; source: string; target: string }>,
  options?: { directed?: boolean },
): Graph {
  let g = createEmptyGraph({ directed: options?.directed ?? false })
  for (const n of nodes) {
    g = addNode(g, { id: n.id, x: 0, y: 0, label: n.label })
  }
  for (const e of edges) {
    g = addEdge(g, { id: e.id, source: e.source, target: e.target })
  }
  return g
}

function visitOrderFromSteps(steps: ReturnType<typeof bfsAlgorithm.run>): string[] {
  // Ordem inferida pelos nós que se tornam "visited" ao longo do tempo.
  const seen = new Set<string>()
  const order: string[] = []
  for (const step of steps) {
    for (const [nodeId, state] of Object.entries(step.nodeStates)) {
      if (state === 'visited' && !seen.has(nodeId)) {
        seen.add(nodeId)
        order.push(nodeId)
      }
    }
  }
  return order
}

describe('BFS', () => {
  it('expõe pseudocódigo em português', () => {
    expect(BFS_PSEUDOCODE.length).toBeGreaterThan(5)
    expect((BFS_PSEUDOCODE[0] ?? '').toLowerCase()).toContain('fila')
  })

  it('caminho A-B-C-D a partir de A (ordem e passo final)', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'c' },
        { id: 'e3', source: 'c', target: 'd' },
      ],
    )

    const steps = bfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['a', 'b', 'c', 'd'])
    expect(steps[steps.length - 1]?.type).toBe('done')
    expect(steps[steps.length - 1]?.message).toContain('Ordem de visita: A, B, C, D')
  })

  it('caminho A-B-C-D a partir de B', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'c' },
        { id: 'e3', source: 'c', target: 'd' },
      ],
    )

    const steps = bfsAlgorithm.run(graph, { startNode: 'b' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['b', 'a', 'c', 'd'])
    expect(steps[steps.length - 1]?.message).toContain('Ordem de visita: B, A, C, D')
  })

  it('grafo com ciclo não revisita nós', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'c' },
        { id: 'e3', source: 'c', target: 'a' },
      ],
    )

    const steps = bfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    const order = visitOrderFromSteps(steps)
    expect(order).toEqual(['a', 'b', 'c'])
    // garante unicidade
    expect(new Set(order).size).toBe(order.length)
  })

  it('grafo direcionado respeita direção (nem todos alcançáveis)', () => {
    // a -> b, a -> c, b -> d (d não alcança ninguém; c isolado de saída)
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'a', target: 'c' },
        { id: 'e3', source: 'b', target: 'd' },
      ],
      { directed: true },
    )

    const steps = bfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['a', 'b', 'c', 'd'])

    // Se começar em c (direcionado), não alcança os outros
    const stepsFromC = bfsAlgorithm.run(graph, { startNode: 'c' })
    expect(visitOrderFromSteps(stepsFromC)).toEqual(['c'])
    expect(stepsFromC[stepsFromC.length - 1]?.message).toContain('Ordem de visita: C')
  })

  it('grafo desconexo visita apenas a componente do nó inicial', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'x', label: 'X' },
        { id: 'y', label: 'Y' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'x', target: 'y' },
      ],
    )

    const steps = bfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['a', 'b'])
    expect(steps[steps.length - 1]?.message).toContain('Ordem de visita: A, B')
  })

  it('grafo com um único nó', () => {
    const graph = graphFrom([{ id: 'a', label: 'A' }], [])
    const steps = bfsAlgorithm.run(graph, { startNode: 'a' })

    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['a'])
    expect(steps[0]?.type).toBe('visit') // criação da fila
    expect(steps.some((s) => s.type === 'enqueue')).toBe(true)
    expect(steps[steps.length - 1]?.type).toBe('done')
    // Quantidade de passos esperada para 1 nó (fila criada, enqueue, dequeue, processa, visited, done)
    expect(steps).toHaveLength(6)
  })
})


