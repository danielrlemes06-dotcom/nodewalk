import { describe, expect, it } from 'vitest'
import type { Graph } from '../types'
import type { AlgorithmDefinition } from './types'
import { validateAlgorithmRequirements } from './validateRequirements'

function makeDefinition(overrides: Partial<AlgorithmDefinition> = {}): AlgorithmDefinition {
  return {
    id: 'teste',
    name: 'Teste',
    description: 'Algoritmo de teste.',
    summary: 'Resumo de teste.',
    complexity: 'O(1)',
    pseudocode: ['fim'],
    requires: {},
    run: () => [],
    ...overrides,
  }
}

function makeGraph(overrides: Partial<Graph> = {}): Graph {
  return {
    nodes: [
      { id: 'a', label: 'A', x: 0, y: 0 },
      { id: 'b', label: 'B', x: 10, y: 0 },
    ],
    edges: [{ id: 'e1', source: 'a', target: 'b', weight: 1 }],
    directed: false,
    weighted: false,
    ...overrides,
  }
}

describe('validateAlgorithmRequirements', () => {
  it('aceita quando nenhum requisito é exigido', () => {
    expect(validateAlgorithmRequirements(makeDefinition(), makeGraph(), {})).toEqual({
      ok: true,
      errors: [],
    })
  })

  it('rejeita grafo vazio', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition(),
      makeGraph({ nodes: [], edges: [] }),
      {},
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toEqual([
      'O grafo está vazio. Adicione alguns nós antes de executar o algoritmo.',
    ])
  })

  it('exige grafo direcionado quando o algoritmo pede', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({ requires: { directed: true } }),
      makeGraph({ directed: false }),
      {},
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toContain(
      'Este algoritmo exige um grafo direcionado. Ative a opção "Direcionado".',
    )
  })

  it('exige grafo ponderado quando o algoritmo pede', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({ requires: { weighted: true } }),
      makeGraph({ weighted: false }),
      {},
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toContain(
      'Este algoritmo exige um grafo ponderado. Ative a opção "Ponderado".',
    )
  })

  it('exige nó inicial quando o algoritmo pede', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({ requires: { startNode: true } }),
      makeGraph(),
      {},
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toContain('Selecione um nó inicial para executar este algoritmo.')
  })

  it('rejeita nó inicial inexistente', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({ requires: { startNode: true } }),
      makeGraph(),
      { startNode: 'z' },
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toContain('O nó inicial selecionado não existe no grafo atual.')
  })

  it('rejeita nó destino inexistente quando informado', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({ requires: { targetNode: true } }),
      makeGraph(),
      { targetNode: 'z' },
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toContain('O nó destino selecionado não existe no grafo atual.')
  })

  it('aceita destino ausente quando ele é opcional', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({ requires: { targetNode: true } }),
      makeGraph(),
      {},
    )

    expect(result.ok).toBe(true)
  })

  it('acrescenta erros da validação específica do algoritmo', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({
        requires: { weighted: true },
        validate: () => ['peso negativo'],
      }),
      makeGraph({ weighted: true }),
      {},
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toEqual(['peso negativo'])
  })

  it('acumula todos os erros aplicáveis', () => {
    const result = validateAlgorithmRequirements(
      makeDefinition({ requires: { directed: true, weighted: true, startNode: true } }),
      makeGraph({ nodes: [], edges: [], directed: false, weighted: false }),
      {},
    )

    expect(result.ok).toBe(false)
    expect(result.errors).toHaveLength(4)
  })
})
