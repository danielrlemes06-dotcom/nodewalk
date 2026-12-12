import { describe, expect, it } from 'vitest'
import { biconnectedComponents, connectedComponents, type Adjacency } from './blocks'

function adjacencyFrom(nodes: string[], edges: Array<[string, string]>): Adjacency {
  const adj = new Map<string, Set<string>>()
  for (const node of nodes) adj.set(node, new Set<string>())
  for (const [a, b] of edges) {
    adj.get(a)?.add(b)
    adj.get(b)?.add(a)
  }
  for (const [id, neighbors] of adj) {
    adj.set(id, new Set([...neighbors].sort()))
  }
  return adj
}

function blockSizes(adj: Adjacency): number[] {
  return biconnectedComponents(adj)
    .blocks.map((block) => block.edges.length)
    .sort((a, b) => a - b)
}

describe('connectedComponents', () => {
  it('separa um grafo desconexo em componentes ordenadas', () => {
    const adj = adjacencyFrom(
      ['a', 'b', 'c', 'z'],
      [
        ['a', 'b'],
        ['b', 'c'],
      ],
    )

    expect(connectedComponents(adj)).toEqual([['a', 'b', 'c'], ['z']])
  })

  it('trata nó isolado como componente própria', () => {
    const adj = adjacencyFrom(['x'], [])
    expect(connectedComponents(adj)).toEqual([['x']])
  })
})

describe('biconnectedComponents', () => {
  it('encontra dois blocos e um ponto de articulação unindo dois triângulos', () => {
    const adj = adjacencyFrom(
      ['a', 'b', 'c', 'd', 'e'],
      [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'a'],
        ['c', 'd'],
        ['d', 'e'],
        ['e', 'c'],
      ],
    )

    const result = biconnectedComponents(adj)
    expect(result.blocks).toHaveLength(2)
    expect(result.blocks.every((block) => block.edges.length === 3)).toBe(true)
    expect(result.articulationPoints).toEqual(['c'])
  })

  it('decompõe um caminho em blocos de uma aresta e marca os articuladores', () => {
    const adj = adjacencyFrom(
      ['a', 'b', 'c', 'd'],
      [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
      ],
    )

    const result = biconnectedComponents(adj)
    expect(result.blocks).toHaveLength(3)
    expect(result.blocks.every((block) => block.edges.length === 1)).toBe(true)
    expect(result.articulationPoints).toEqual(['b', 'c'])
  })

  it('mantém um ciclo inteiro como um único bloco sem articulações', () => {
    const adj = adjacencyFrom(
      ['a', 'b', 'c', 'd'],
      [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
        ['d', 'a'],
      ],
    )

    const result = biconnectedComponents(adj)
    expect(result.blocks).toHaveLength(1)
    expect(result.blocks[0]?.edges).toHaveLength(4)
    expect(result.articulationPoints).toEqual([])
    expect(blockSizes(adj)).toEqual([4])
  })

  it('trata aresta única como bloco', () => {
    const adj = adjacencyFrom(['a', 'b'], [['a', 'b']])
    const result = biconnectedComponents(adj)

    expect(result.blocks).toHaveLength(1)
    expect(result.blocks[0]?.vertices).toEqual(['a', 'b'])
    expect(result.articulationPoints).toEqual([])
  })
})
