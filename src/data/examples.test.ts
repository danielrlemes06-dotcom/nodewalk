import { describe, expect, it } from 'vitest'
import { EXAMPLE_GRAPHS } from './examples'
import { UnionFind } from '../core/utils'
import type { Graph } from '../core/types'

function componentCount(graph: Graph): number {
  const unionFind = new UnionFind(graph.nodes.map((node) => node.id))
  for (const edge of graph.edges) {
    unionFind.union(edge.source, edge.target)
  }
  return unionFind.componentCount
}

describe('exemplos de árvore geradora mínima', () => {
  it.each(['cable-network', 'equal-weight-graph'])(
    'exemplo %s é não direcionado, ponderado e conexo',
    (id) => {
      const example = EXAMPLE_GRAPHS.find((item) => item.id === id)
      if (!example) throw new Error(`Exemplo ${id} não encontrado.`)

      const graph = example.graph
      expect(graph.directed).toBe(false)
      expect(graph.weighted).toBe(true)
      expect(graph.nodes.length).toBeGreaterThan(1)
      expect(graph.edges.every((edge) => typeof edge.weight === 'number')).toBe(true)
      expect(componentCount(graph)).toBe(1)
    },
  )
})
