import { describe, expect, it } from 'vitest'
import type { Graph } from '../types'
import { addEdge, addNode, createEmptyGraph, getNeighbors, removeEdge, removeNode } from './graph'

function makeGraph(): Graph {
  return {
    nodes: [
      { id: 'a', x: 0, y: 0, label: 'A' },
      { id: 'b', x: 100, y: 0, label: 'B' },
      { id: 'c', x: 50, y: 100, label: 'C' },
    ],
    edges: [
      { id: 'e-ab', source: 'a', target: 'b', weight: 2 },
      { id: 'e-bc', source: 'b', target: 'c', weight: 3 },
    ],
    directed: false,
    weighted: true,
  }
}

describe('createEmptyGraph', () => {
  it('cria um grafo vazio com padrões não-direcionado e não-ponderado', () => {
    expect(createEmptyGraph()).toEqual({
      nodes: [],
      edges: [],
      directed: false,
      weighted: false,
    })
  })

  it('permite configurar directed e weighted', () => {
    expect(createEmptyGraph({ directed: true, weighted: true })).toEqual({
      nodes: [],
      edges: [],
      directed: true,
      weighted: true,
    })
  })
})

describe('addNode', () => {
  it('adiciona um nó e retorna um novo grafo sem mutar o original', () => {
    const original = createEmptyGraph()
    const updated = addNode(original, { id: 'n1', x: 10, y: 20, label: 'N1' })

    expect(updated.nodes).toEqual([{ id: 'n1', x: 10, y: 20, label: 'N1' }])
    expect(original.nodes).toEqual([])
    expect(updated).not.toBe(original)
  })

  it('não adiciona nó com id duplicado', () => {
    const original = makeGraph()
    const updated = addNode(original, { id: 'a', x: 999, y: 999, label: 'Duplicado' })

    expect(updated).toBe(original)
    expect(updated.nodes).toHaveLength(3)
  })
})

describe('addEdge', () => {
  it('adiciona uma aresta quando origem e destino existem', () => {
    const original = createEmptyGraph()
    const withNodes = addNode(addNode(original, { id: 'a', x: 0, y: 0, label: 'A' }), {
      id: 'b',
      x: 1,
      y: 1,
      label: 'B',
    })

    const updated = addEdge(withNodes, { id: 'e1', source: 'a', target: 'b', weight: 5 })

    expect(updated.edges).toEqual([{ id: 'e1', source: 'a', target: 'b', weight: 5 }])
    expect(withNodes.edges).toEqual([])
    expect(updated).not.toBe(withNodes)
  })

  it('não adiciona aresta quando algum nó não existe', () => {
    const original = addNode(createEmptyGraph(), { id: 'a', x: 0, y: 0, label: 'A' })
    const updated = addEdge(original, { id: 'e1', source: 'a', target: 'missing' })

    expect(updated).toBe(original)
    expect(updated.edges).toHaveLength(0)
  })

  it('não adiciona aresta com id duplicado', () => {
    const original = makeGraph()
    const updated = addEdge(original, { id: 'e-ab', source: 'a', target: 'c' })

    expect(updated).toBe(original)
  })
})

describe('removeEdge', () => {
  it('remove uma aresta e retorna um novo grafo sem mutar o original', () => {
    const original = makeGraph()
    const updated = removeEdge(original, 'e-ab')

    expect(updated.edges).toEqual([{ id: 'e-bc', source: 'b', target: 'c', weight: 3 }])
    expect(original.edges).toHaveLength(2)
    expect(updated).not.toBe(original)
  })

  it('retorna o mesmo grafo quando a aresta não existe', () => {
    const original = makeGraph()
    const updated = removeEdge(original, 'inexistente')

    expect(updated).toBe(original)
  })
})

describe('removeNode', () => {
  it('remove o nó e também as arestas ligadas a ele', () => {
    const original = makeGraph()
    const updated = removeNode(original, 'b')

    expect(updated.nodes.map((node) => node.id)).toEqual(['a', 'c'])
    expect(updated.edges).toEqual([])
    expect(original.nodes).toHaveLength(3)
    expect(original.edges).toHaveLength(2)
  })

  it('retorna o mesmo grafo quando o nó não existe', () => {
    const original = makeGraph()
    const updated = removeNode(original, 'inexistente')

    expect(updated).toBe(original)
  })
})

describe('getNeighbors', () => {
  it('retorna vizinhos nos dois sentidos em grafo não-direcionado', () => {
    const graph = makeGraph() // não-direcionado
    const neighborsOfB = getNeighbors(graph, 'b')

    expect(neighborsOfB.map((neighbor) => neighbor.node.id).sort()).toEqual(['a', 'c'])
    expect(neighborsOfB.map((neighbor) => neighbor.edge.id).sort()).toEqual(['e-ab', 'e-bc'])
  })

  it('retorna apenas vizinhos de saída em grafo direcionado', () => {
    const directedGraph: Graph = {
      nodes: [
        { id: 'a', x: 0, y: 0, label: 'A' },
        { id: 'b', x: 1, y: 0, label: 'B' },
        { id: 'c', x: 2, y: 0, label: 'C' },
      ],
      edges: [
        { id: 'e-ab', source: 'a', target: 'b' },
        { id: 'e-ba', source: 'b', target: 'a' },
        { id: 'e-bc', source: 'b', target: 'c' },
      ],
      directed: true,
      weighted: false,
    }

    const neighborsOfA = getNeighbors(directedGraph, 'a')
    const neighborsOfB = getNeighbors(directedGraph, 'b')

    expect(neighborsOfA.map((neighbor) => neighbor.node.id)).toEqual(['b'])
    expect(neighborsOfB.map((neighbor) => neighbor.node.id).sort()).toEqual(['a', 'c'])
  })

  it('retorna lista vazia quando o nó não existe', () => {
    expect(getNeighbors(makeGraph(), 'missing')).toEqual([])
  })
})
