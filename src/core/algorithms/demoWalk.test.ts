import { describe, expect, it } from 'vitest'
import { demoWalkAlgorithm } from './demoWalk'
import { validateAlgorithmRequirements } from './validateRequirements'
import { createEmptyGraph } from '../utils'
import { addNode } from '../utils'
import { validateSteps } from '../utils'
import type { Graph } from '../types'

function makeGraph(): Graph {
  const base = createEmptyGraph()
  const withA = addNode(base, { id: 'a', x: 0, y: 0, label: 'A' })
  const withB = addNode(withA, { id: 'b', x: 10, y: 0, label: 'B' })
  return withB
}

describe('demoWalkAlgorithm', () => {
  it('gera um passo por mudança de estado e termina com done', () => {
    const graph = makeGraph()
    const steps = demoWalkAlgorithm.run(graph, {})

    // 2 nós * 2 mudanças (active, visited) + 1 passo final done = 5
    expect(steps).toHaveLength(5)
    expect(steps.map((s) => s.type)).toEqual(['visit', 'visit', 'visit', 'visit', 'done'])
    expect(steps[steps.length - 1]?.type).toBe('done')
  })

  it('todas as mensagens são não vazias', () => {
    const graph = makeGraph()
    const steps = demoWalkAlgorithm.run(graph, {})

    expect(steps.length).toBeGreaterThan(0)
    for (const step of steps) {
      expect(step.message.trim().length).toBeGreaterThan(0)
    }
  })

  it('não referencia ids inexistentes', () => {
    const graph = makeGraph()
    const steps = demoWalkAlgorithm.run(graph, {})
    const result = validateSteps(graph, steps)
    expect(result).toEqual({ valid: true, errors: [] })
  })

  it('grafo vazio retorna passo done amigável', () => {
    const graph = createEmptyGraph()
    const steps = demoWalkAlgorithm.run(graph, {})
    expect(steps).toHaveLength(1)
    expect(steps[0]?.type).toBe('done')
    expect(steps[0]?.message.toLowerCase()).toContain('nenhum')
  })
})

describe('validateAlgorithmRequirements', () => {
  it('aponta grafo vazio', () => {
    const graph = createEmptyGraph()
    const result = validateAlgorithmRequirements(demoWalkAlgorithm, graph, {})
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.toLowerCase().includes('vazio'))).toBe(true)
  })

  it('aponta falta de grafo ponderado quando exigido', () => {
    const graph = { ...makeGraph(), weighted: false }
    const weightedAlgo = { ...demoWalkAlgorithm, requires: { weighted: true } }
    const result = validateAlgorithmRequirements(weightedAlgo, graph, {})
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.toLowerCase().includes('ponderado'))).toBe(true)
  })

  it('aponta falta de nó inicial quando exigido', () => {
    const graph = makeGraph()
    const needsStart = { ...demoWalkAlgorithm, requires: { startNode: true } }
    const result = validateAlgorithmRequirements(needsStart, graph, {})
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.toLowerCase().includes('nó inicial'))).toBe(true)
  })

  it('aponta nó inicial inexistente', () => {
    const graph = makeGraph()
    const needsStart = { ...demoWalkAlgorithm, requires: { startNode: true } }
    const result = validateAlgorithmRequirements(needsStart, graph, { startNode: 'missing' })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.toLowerCase().includes('não existe'))).toBe(true)
  })

  it('aceita quando requisitos são atendidos', () => {
    const graph = { ...makeGraph(), weighted: true, directed: true }
    const algo = { ...demoWalkAlgorithm, requires: { weighted: true, directed: true, startNode: true } }
    const result = validateAlgorithmRequirements(algo, graph, { startNode: 'a' })
    expect(result).toEqual({ ok: true, errors: [] })
  })
})

describe('validateSteps', () => {
  it('detecta referências a nós/arestas inexistentes', () => {
    const graph = makeGraph()
    const result = validateSteps(graph, [
      {
        type: 'visit',
        nodeStates: { a: 'active', ghost: 'visited' },
        edgeStates: { 'e-missing': 'active' },
        structures: { queue: ['ghost'], distances: { ghost: 0 } },
        message: 'inválido',
      },
    ])

    expect(result.valid).toBe(false)
    expect(result.errors.length).toBeGreaterThanOrEqual(3)
  })
})
