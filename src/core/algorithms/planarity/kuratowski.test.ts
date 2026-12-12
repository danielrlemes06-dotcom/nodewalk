import { describe, expect, it } from 'vitest'
import {
  completeBipartite,
  completeGraph,
  cubeGraph,
  cycleGraph,
  makeGraph,
  petersenGraph,
  subdivide,
  type Pair,
} from './graphFixtures'
import { isPlanar } from './isPlanar'
import { findKuratowskiSubgraph, type KuratowskiResult } from './kuratowski'
import type { Graph } from '../../types'

function graphOfResult(result: KuratowskiResult): Graph {
  return makeGraph(
    result.vertices,
    result.edges.map(([a, b]) => [a, b] as Pair),
  )
}

function degreeOf(result: KuratowskiResult, vertex: string): number {
  return result.edges.filter(([a, b]) => a === vertex || b === vertex).length
}

function expectMinimalNonPlanar(result: KuratowskiResult): void {
  expect(isPlanar(graphOfResult(result))).toBe(false)

  for (let index = 0; index < result.edges.length; index += 1) {
    const without = result.edges.filter((_, edgeIndex) => edgeIndex !== index)
    const graph = makeGraph(
      result.vertices,
      without.map(([a, b]) => [a, b] as Pair),
    )
    expect(isPlanar(graph)).toBe(true)
  }
}

describe('findKuratowskiSubgraph: classificação', () => {
  it('K5 devolve subdivisão de K5', () => {
    const result = findKuratowskiSubgraph(completeGraph(['a', 'b', 'c', 'd', 'e']))
    expect(result?.type).toBe('K5')
    expect(result?.branchVertices).toHaveLength(5)
    expect(result?.branchVertices.every((vertex) => degreeOf(result, vertex) === 4)).toBe(true)
    if (result) expectMinimalNonPlanar(result)
  })

  it('K3,3 devolve subdivisão de K3,3', () => {
    const result = findKuratowskiSubgraph(completeBipartite(['a', 'b', 'c'], ['x', 'y', 'z']))
    expect(result?.type).toBe('K3,3')
    expect(result?.branchVertices).toHaveLength(6)
    expect(result?.branchVertices.every((vertex) => degreeOf(result, vertex) === 3)).toBe(true)
    if (result) expectMinimalNonPlanar(result)
  })

  it('K6 devolve subdivisão de K5', () => {
    const result = findKuratowskiSubgraph(completeGraph(['a', 'b', 'c', 'd', 'e', 'f']))
    expect(result?.type).toBe('K5')
    if (result) expectMinimalNonPlanar(result)
  })

  it('K5 com aresta subdividida devolve subdivisão de K5', () => {
    const graph = subdivide(completeGraph(['a', 'b', 'c', 'd', 'e']), 'e1', 'x')
    const result = findKuratowskiSubgraph(graph)
    expect(result?.type).toBe('K5')
    expect(result?.vertices).toContain('x')
    if (result) expectMinimalNonPlanar(result)
  })

  it('K3,3 com aresta subdividida devolve subdivisão de K3,3', () => {
    const graph = subdivide(completeBipartite(['a', 'b', 'c'], ['x', 'y', 'z']), 'e1', 'w')
    const result = findKuratowskiSubgraph(graph)
    expect(result?.type).toBe('K3,3')
    expect(result?.vertices).toContain('w')
    if (result) expectMinimalNonPlanar(result)
  })

  it('Petersen devolve um subgrafo minimal de K5 ou K3,3', () => {
    const result = findKuratowskiSubgraph(petersenGraph())
    expect(result?.type === 'K5' || result?.type === 'K3,3').toBe(true)
    if (result) expectMinimalNonPlanar(result)
  })

  it('K5 com triângulo pendurado descarta o triângulo e o articulador', () => {
    const k5 = completeGraph(['a', 'b', 'c', 'd', 'e'])
    const graph = makeGraph(
      ['a', 'b', 'c', 'd', 'e', 't1', 't2', 't3'],
      [
        ...k5.edges.map((edge) => [edge.source, edge.target] as Pair),
        ['e', 't1'],
        ['t1', 't2'],
        ['t2', 't3'],
        ['t3', 't1'],
      ],
    )
    const result = findKuratowskiSubgraph(graph)
    expect(result?.type).toBe('K5')
    expect(result?.vertices).not.toContain('t1')
    expect(result?.vertices).not.toContain('t2')
    if (result) expectMinimalNonPlanar(result)
  })
})

describe('findKuratowskiSubgraph: casos de borda', () => {
  it('retorna null para grafos planares', () => {
    expect(findKuratowskiSubgraph(cubeGraph())).toBeNull()
    expect(findKuratowskiSubgraph(cycleGraph(['a', 'b', 'c']))).toBeNull()
    expect(findKuratowskiSubgraph(makeGraph(['a'], []))).toBeNull()
  })

  it('devolve ids de arestas originais existentes no grafo', () => {
    const graph = completeGraph(['a', 'b', 'c', 'd', 'e'])
    const originalIds = new Set(graph.edges.map((edge) => edge.id))
    const result = findKuratowskiSubgraph(graph)

    expect(result).not.toBeNull()
    expect(result?.edgeIds).toHaveLength(10)
    expect(result?.edgeIds.every((id) => originalIds.has(id))).toBe(true)
  })

  it('ignora direção, laços e arestas paralelas', () => {
    const k5 = completeGraph(['a', 'b', 'c', 'd', 'e'])
    const graph: Graph = {
      ...k5,
      directed: true,
      edges: [
        ...k5.edges,
        { id: 'loop', source: 'a', target: 'a' },
        { id: 'parallel', source: 'b', target: 'a' },
      ],
    }
    const result = findKuratowskiSubgraph(graph)
    expect(result?.type).toBe('K5')
    expect(result?.edgeIds).not.toContain('loop')
    expect(result?.edgeIds).not.toContain('parallel')
    if (result) expectMinimalNonPlanar(result)
  })
})
