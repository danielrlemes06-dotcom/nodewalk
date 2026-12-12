import { describe, expect, it } from 'vitest'
import { addEdge, addNode, createEmptyGraph } from '../../utils'
import { simpleEdgeKey, toSimpleUndirected } from './simpleGraph'
import type { Graph } from '../../types'

function graphFrom(
  nodes: string[],
  edges: Array<{ id: string; source: string; target: string }>,
  directed = false,
): Graph {
  let graph = createEmptyGraph({ directed })
  for (const id of nodes) {
    graph = addNode(graph, { id, x: 0, y: 0, label: id.toUpperCase() })
  }
  for (const edge of edges) {
    graph = addEdge(graph, edge)
  }
  return graph
}

describe('toSimpleUndirected', () => {
  it('ignora direção das arestas', () => {
    const graph = graphFrom(['a', 'b'], [{ id: 'e1', source: 'a', target: 'b' }], true)
    const simple = toSimpleUndirected(graph)

    expect(simple.adj.get('a')?.has('b')).toBe(true)
    expect(simple.adj.get('b')?.has('a')).toBe(true)
    expect(simple.edges).toHaveLength(1)
    expect(simple.edgeIdByKey.get(simpleEdgeKey('a', 'b'))).toBe('e1')
  })

  it('remove laços e arestas paralelas, mantendo o primeiro id original', () => {
    const graph = graphFrom(
      ['a', 'b', 'c'],
      [
        { id: 'loop', source: 'a', target: 'a' },
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'a' },
        { id: 'e3', source: 'b', target: 'c' },
      ],
    )
    const simple = toSimpleUndirected(graph)

    expect(simple.loopsIgnored).toEqual(['loop'])
    expect(simple.parallelIgnored).toEqual(['e2'])
    expect(simple.edges).toHaveLength(2)
    expect(simple.edgeIdByKey.get(simpleEdgeKey('a', 'b'))).toBe('e1')
    expect([...(simple.adj.get('a') ?? [])]).toEqual(['b'])
    expect([...(simple.adj.get('b') ?? [])].sort()).toEqual(['a', 'c'])
  })

  it('inclui nós isolados na adjacência', () => {
    const graph = graphFrom(['a', 'b', 'z'], [{ id: 'e1', source: 'a', target: 'b' }])
    const simple = toSimpleUndirected(graph)

    expect(simple.adj.has('z')).toBe(true)
    expect(simple.adj.get('z')?.size).toBe(0)
  })

  it('mantém o mapeamento de todas as arestas simples para as originais', () => {
    const graph = graphFrom(
      ['a', 'b', 'c'],
      [
        { id: 'e1', source: 'a', target: 'b' },
        { id: 'e2', source: 'b', target: 'c' },
        { id: 'e3', source: 'c', target: 'a' },
      ],
    )
    const simple = toSimpleUndirected(graph)

    expect(simple.edges.map((edge) => edge.originalEdgeId).sort()).toEqual(['e1', 'e2', 'e3'])
  })
})
