import { describe, expect, it } from 'vitest'
import type { AlgorithmStep, Graph } from '../types'
import { validateSteps } from './validateSteps'

const graph: Graph = {
  nodes: [
    { id: 'a', label: 'A', x: 0, y: 0 },
    { id: 'b', label: 'B', x: 10, y: 0 },
  ],
  edges: [{ id: 'e1', source: 'a', target: 'b', weight: 2 }],
  directed: false,
  weighted: true,
}

function makeStep(overrides: Partial<AlgorithmStep> = {}): AlgorithmStep {
  return {
    type: 'visit',
    nodeStates: { a: 'visited', b: 'queued' },
    edgeStates: { e1: 'selected' },
    message: 'Passo de teste',
    line: 1,
    ...overrides,
  }
}

describe('validateSteps', () => {
  it('aceita passos que só referenciam elementos existentes', () => {
    const step = makeStep({
      structures: {
        queue: [
          'a',
          { nodeId: 'b', distance: 3 },
          { edgeId: 'e1', source: 'a', target: 'b', weight: 2 },
        ],
        stack: ['a'],
        distances: { a: 0, b: 2 },
        extra: {
          previous: { a: null, b: 'a' },
          sets: [['a', 'b']],
          treeEdges: [{ edgeId: 'e1', source: 'a', target: 'b', weight: 2 }],
          blocks: [{ vertices: ['a', 'b'], edgeIds: ['e1'] }],
          fragments: [{ edgeIds: ['e1'], contacts: ['a', 'b'] }],
          faces: [{ boundary: ['a', 'b'] }],
          branchVertices: ['a'],
          edgeColors: { e1: 'red' },
        },
      },
    })

    expect(validateSteps(graph, [step])).toEqual({ valid: true, errors: [] })
  })

  it('aceita grafo e lista de passos vazios', () => {
    expect(validateSteps({ ...graph, nodes: [], edges: [] }, [])).toEqual({
      valid: true,
      errors: [],
    })
  })

  it('detecta estados de nós e arestas inexistentes', () => {
    const step = makeStep({ nodeStates: { z: 'visited' }, edgeStates: { e9: 'active' } })
    const result = validateSteps(graph, [step])

    expect(result.valid).toBe(false)
    expect(result.errors).toEqual([
      'Passo 0: nodeStates referencia nó inexistente (z).',
      'Passo 0: edgeStates referencia aresta inexistente (e9).',
    ])
  })

  it('detecta fila/stack/distâncias inválidos', () => {
    const step = makeStep({
      structures: {
        queue: [
          'z',
          { nodeId: 'y', distance: 1 },
          { edgeId: 'e9', source: 'x', target: 'w', weight: 1 },
        ],
        stack: ['v'],
        distances: { u: 1 },
      },
    })

    expect(validateSteps(graph, [step]).errors).toEqual([
      'Passo 0: queue referencia nó inexistente (z).',
      'Passo 0: queue referencia nó inexistente (y).',
      'Passo 0: queue referencia aresta inexistente (e9).',
      'Passo 0: aresta da fila tem origem inexistente (x).',
      'Passo 0: aresta da fila tem destino inexistente (w).',
      'Passo 0: stack referencia nó inexistente (v).',
      'Passo 0: distances referencia nó inexistente (u).',
    ])
  })

  it('detecta previous e conjuntos inválidos', () => {
    const step = makeStep({
      structures: {
        extra: {
          previous: { z: 'a', b: 'y', a: null },
          sets: [['a'], ['z'], 'não-é-lista', ['b', 42]],
        },
      },
    })

    expect(validateSteps(graph, [step]).errors).toEqual([
      'Passo 0: previous referencia nó inexistente (z).',
      'Passo 0: predecessor inexistente (y).',
      'Passo 0: conjunto referencia nó inexistente (z).',
    ])
  })

  it('detecta resumo da árvore, blocos e fragmentos inválidos', () => {
    const step = makeStep({
      structures: {
        extra: {
          treeEdges: [{ edgeId: 'e9' }, null, 'ignorado'],
          blocks: [
            { vertices: ['z'], edgeIds: ['e9'] },
            { vertices: 'não-é-lista', edgeIds: [42] },
            null,
          ],
          fragments: [
            { edgeIds: ['e8'], contacts: ['y'] },
            { edgeIds: [42], contacts: [42] },
            'ignorado',
          ],
        },
      },
    })

    expect(validateSteps(graph, [step]).errors).toEqual([
      'Passo 0: resumo da árvore referencia aresta inexistente (e9).',
      'Passo 0: bloco referencia nó inexistente (z).',
      'Passo 0: bloco referencia aresta inexistente (e9).',
      'Passo 0: fragmento referencia aresta inexistente (e8).',
      'Passo 0: fragmento referencia nó inexistente (y).',
    ])
  })

  it('detecta faces, vértices de ramificação e cores inválidos', () => {
    const step = makeStep({
      structures: {
        extra: {
          faces: [{ boundary: ['z'] }, { boundary: 'não-é-lista' }, null],
          branchVertices: ['y', 7],
          edgeColors: { e9: 'azul', e1: 'verde' },
        },
      },
    })

    expect(validateSteps(graph, [step]).errors).toEqual([
      'Passo 0: face referencia nó inexistente (z).',
      'Passo 0: vértice de ramificação inexistente (y).',
      'Passo 0: cor de aresta referencia aresta inexistente (e9).',
    ])
  })

  it('ignora campos extras com tipos inesperados', () => {
    const step = makeStep({
      structures: {
        extra: {
          previous: ['a'],
          sets: 'não-é-lista',
          treeEdges: 'não-é-lista',
          blocks: 'não-é-lista',
          fragments: 'não-é-lista',
          faces: 'não-é-lista',
          branchVertices: 'não-é-lista',
          edgeColors: ['e1'],
        },
      },
    })

    expect(validateSteps(graph, [step])).toEqual({ valid: true, errors: [] })
  })

  it('acumula erros de vários passos com o índice correto', () => {
    const steps = [makeStep(), makeStep({ nodeStates: { z: 'active' } })]

    expect(validateSteps(graph, steps).errors).toEqual([
      'Passo 1: nodeStates referencia nó inexistente (z).',
    ])
  })
})
