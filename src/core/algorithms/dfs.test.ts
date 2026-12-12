import { describe, expect, it } from 'vitest'
import { dfsAlgorithm, DFS_PSEUDOCODE } from './dfs'
import { bfsAlgorithm } from './bfs'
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

function visitOrderFromSteps(steps: ReturnType<typeof dfsAlgorithm.run>): string[] {
  // Ordem de visita = ordem de descoberta (primeira vez que o nó fica ativo).
  const seen = new Set<string>()
  const order: string[] = []
  for (const step of steps) {
    for (const [nodeId, state] of Object.entries(step.nodeStates)) {
      if (state === 'active' && !seen.has(nodeId)) {
        seen.add(nodeId)
        order.push(nodeId)
      }
    }
  }
  return order
}

describe('DFS', () => {
  it('expõe pseudocódigo em português', () => {
    expect(DFS_PSEUDOCODE.length).toBeGreaterThan(5)
    expect((DFS_PSEUDOCODE[0] ?? '').toLowerCase()).toContain('pilha')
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

    const steps = dfsAlgorithm.run(graph, { startNode: 'a' })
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

    const steps = dfsAlgorithm.run(graph, { startNode: 'b' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    // vizinhos de B em ordem crescente: a, c -> explora a primeiro (vai a e volta), depois c,d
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

    const steps = dfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    const order = visitOrderFromSteps(steps)
    expect(order).toEqual(['a', 'b', 'c'])
    expect(new Set(order).size).toBe(order.length)
  })

  it('grafo direcionado respeita direção (nem todos alcançáveis)', () => {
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

    const steps = dfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['a', 'b', 'd', 'c'])

    const stepsFromC = dfsAlgorithm.run(graph, { startNode: 'c' })
    expect(validateSteps(graph, stepsFromC)).toEqual({ valid: true, errors: [] })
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

    const steps = dfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['a', 'b'])
    expect(steps[steps.length - 1]?.message).toContain('Ordem de visita: A, B')
  })

  it('grafo com um único nó', () => {
    const graph = graphFrom([{ id: 'a', label: 'A' }], [])
    const steps = dfsAlgorithm.run(graph, { startNode: 'a' })

    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })
    expect(visitOrderFromSteps(steps)).toEqual(['a'])
    expect(steps.some((s) => s.type === 'push')).toBe(true)
    expect(steps.some((s) => s.type === 'pop')).toBe(true)
    expect(steps[steps.length - 1]?.type).toBe('done')
  })

  it('BFS e DFS produzem ordens diferentes no mesmo grafo', () => {
    // Grafo onde BFS visita em camadas e DFS mergulha.
    //      a
    //     / \
    //    b   c
    //    |
    //    d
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
    )

    const bfsSteps = bfsAlgorithm.run(graph, { startNode: 'a' })
    const dfsSteps = dfsAlgorithm.run(graph, { startNode: 'a' })
    const bfsOrder: string[] = []
    const seenB = new Set<string>()
    for (const step of bfsSteps) {
      for (const [id, state] of Object.entries(step.nodeStates)) {
        if (state === 'visited' && !seenB.has(id)) { seenB.add(id); bfsOrder.push(id) }
      }
    }
    const dfsOrder = visitOrderFromSteps(dfsSteps)

    expect(bfsOrder).toEqual(['a', 'b', 'c', 'd'])
    expect(dfsOrder).toEqual(['a', 'b', 'd', 'c'])
    expect(bfsOrder).not.toEqual(dfsOrder)
  })

  it('tempos de descoberta e término são consistentes (aninhados)', () => {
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
    )

    const steps = dfsAlgorithm.run(graph, { startNode: 'a' })
    expect(validateSteps(graph, steps)).toEqual({ valid: true, errors: [] })

    const last = steps[steps.length - 1]
    const discovery = (last?.structures?.extra?.discovery ?? {}) as Record<string, number>
    const finish = (last?.structures?.extra?.finish ?? {}) as Record<string, number>

    for (const id of ['a', 'b', 'c', 'd']) {
      expect(discovery[id]).toBeTypeOf('number')
      expect(finish[id]).toBeTypeOf('number')
      expect(discovery[id]).toBeLessThan(finish[id] as number)
    }

    // Intervalos aninhados (propriedade DFS): para b filho de a na árvore, [d(b),f(b)] dentro de [d(a),f(a)]
    expect(discovery['a']).toBeLessThan(discovery['b'] as number)
    expect(finish['b']).toBeLessThan(finish['a'] as number)
    expect(discovery['b']).toBeLessThan(discovery['d'] as number)
    expect(finish['d']).toBeLessThan(finish['b'] as number)
  })
})


