import { describe, expect, it } from 'vitest'
import { EXAMPLE_GRAPHS } from './examples'
import { UnionFind, validateSteps } from '../core/utils'
import { planarityAlgorithm } from '../core/algorithms/planarity'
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

describe('exemplos de planaridade', () => {
  const expectations: Array<[string, { planar: boolean; type: string | null }]> = [
    ['planarity-k4', { planar: true, type: null }],
    ['planarity-cube-q3', { planar: true, type: null }],
    ['planarity-k5', { planar: false, type: 'K5' }],
    ['planarity-k3-3', { planar: false, type: 'K3,3' }],
    ['planarity-petersen', { planar: false, type: null }],
  ]

  it.each(expectations)('exemplo %s gera passos válidos e veredito correto', (id, expected) => {
    const example = EXAMPLE_GRAPHS.find((item) => item.id === id)
    if (!example) throw new Error(`Exemplo ${id} não encontrado.`)

    const steps = planarityAlgorithm.run(example.graph, {})
    const validation = validateSteps(example.graph, steps)
    expect(validation.errors).toEqual([])
    expect(validation.valid).toBe(true)

    const final = steps[steps.length - 1]
    if (!final) throw new Error(`Exemplo ${id} não gerou passos.`)

    expect(final.structures?.extra?.verdict).toBe(expected.planar ? 'planar' : 'nonplanar')
    if (expected.planar) {
      expect(final.message).toBe('O grafo é planar')
    } else {
      expect(final.message).toContain('Subdivisão de')
      expect(final.message).toContain('teorema de Kuratowski')
      if (expected.type) {
        expect(final.structures?.extra?.kuratowskiType).toBe(expected.type)
      }
    }
  })
})
