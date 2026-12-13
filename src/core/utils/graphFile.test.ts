import { describe, expect, it } from 'vitest'
import type { Graph } from '../types'
import {
  GRAPH_FILE_VERSION,
  parseGraphFile,
  parseGraphFileText,
  serializeGraphFile,
  toGraphFile,
} from './graphFile'

function makeGraph(): Graph {
  return {
    directed: false,
    weighted: true,
    nodes: [
      { id: 'a', label: 'A', x: 10, y: 20 },
      { id: 'b', label: 'B', x: 110, y: 20 },
    ],
    edges: [{ id: 'e-ab', source: 'a', target: 'b', weight: 2 }],
  }
}

describe('serializeGraphFile', () => {
  it('gera um arquivo versionado com os dados do grafo', () => {
    expect(toGraphFile(makeGraph())).toEqual({
      version: GRAPH_FILE_VERSION,
      directed: false,
      weighted: true,
      nodes: [
        { id: 'a', label: 'A', x: 10, y: 20 },
        { id: 'b', label: 'B', x: 110, y: 20 },
      ],
      edges: [{ id: 'e-ab', source: 'a', target: 'b', weight: 2 }],
    })
    expect(JSON.parse(serializeGraphFile(makeGraph()))).toEqual(toGraphFile(makeGraph()))
  })

  it('não compartilha referências com o grafo original', () => {
    const graph = makeGraph()
    const file = toGraphFile(graph)

    expect(file.nodes[0]).not.toBe(graph.nodes[0])
    expect(file.edges[0]).not.toBe(graph.edges[0])
  })
})

describe('parseGraphFileText', () => {
  it('faz a ida e volta de um grafo válido', () => {
    const graph = makeGraph()
    expect(parseGraphFileText(serializeGraphFile(graph))).toEqual({ ok: true, graph })
  })

  it('rejeita JSON inválido com mensagem em português', () => {
    const result = parseGraphFileText('{ não é json }')

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors[0]).toMatch(/JSON válido/)
    }
  })

  it('rejeita versão desconhecida', () => {
    const result = parseGraphFile({
      version: 99,
      directed: false,
      weighted: false,
      nodes: [],
      edges: [],
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.join(' ')).toMatch(/Versão do formato inválida/)
    }
  })

  it('rejeita aresta sem peso em grafo ponderado', () => {
    const result = parseGraphFile({
      version: GRAPH_FILE_VERSION,
      directed: false,
      weighted: true,
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'b', label: 'B', x: 10, y: 0 },
      ],
      edges: [{ id: 'e-ab', source: 'a', target: 'b' }],
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.join(' ')).toMatch(/precisa de um peso numérico/)
    }
  })

  it('rejeita aresta que aponta para nó inexistente', () => {
    const result = parseGraphFile({
      version: GRAPH_FILE_VERSION,
      directed: true,
      weighted: false,
      nodes: [{ id: 'a', label: 'A', x: 0, y: 0 }],
      edges: [{ id: 'e-ax', source: 'a', target: 'x' }],
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.join(' ')).toMatch(/destino inexistente/)
    }
  })

  it('rejeita ids de nós duplicados', () => {
    const result = parseGraphFile({
      version: GRAPH_FILE_VERSION,
      directed: false,
      weighted: false,
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'a', label: 'A2', x: 10, y: 0 },
      ],
      edges: [],
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.join(' ')).toMatch(/mais de um nó/)
    }
  })

  it('aceita um grafo vazio', () => {
    expect(
      parseGraphFile({
        version: GRAPH_FILE_VERSION,
        directed: false,
        weighted: false,
        nodes: [],
        edges: [],
      }),
    ).toEqual({
      ok: true,
      graph: { directed: false, weighted: false, nodes: [], edges: [] },
    })
  })
})
