import { describe, expect, it } from 'vitest'
import type { AlgorithmStep, Graph } from '../../types'
import { validateSteps } from '../../utils'
import {
  completeBipartite,
  completeGraph,
  cubeGraph,
  cycleGraph,
  makeGraph,
  petersenGraph,
} from './graphFixtures'
import { planarityAlgorithm } from './index'

function runPlanarity(graph: Graph): AlgorithmStep[] {
  return planarityAlgorithm.run(graph, {})
}

function finalStep(steps: AlgorithmStep[]): AlgorithmStep {
  const step = steps[steps.length - 1]
  if (!step) throw new Error('Nenhum passo gerado')
  return step
}

function expectValid(graph: Graph, steps: AlgorithmStep[]): void {
  const validation = validateSteps(graph, steps)
  expect(validation.errors).toEqual([])
  expect(validation.valid).toBe(true)
}

describe('planarityAlgorithm: veredito e passos', () => {
  it('K4 é planar e termina com todas as arestas selecionadas', () => {
    const graph = completeGraph(['a', 'b', 'c', 'd'])
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    expect(finalStep(steps).message).toBe('O grafo é planar')
    expect(finalStep(steps).structures?.extra?.verdict).toBe('planar')
    expect(Object.values(finalStep(steps).edgeStates).every((state) => state === 'selected')).toBe(
      true,
    )
  })

  it('cubo Q3 é planar e passa pelo DMP', () => {
    const graph = cubeGraph()
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    expect(steps.some((step) => step.message.includes('ciclo inicial'))).toBe(true)
    expect(steps.some((step) => step.message.includes('fragmento'))).toBe(true)
    expect(finalStep(steps).message).toBe('O grafo é planar')
    expect(finalStep(steps).structures?.extra?.verdict).toBe('planar')
  })

  it('K5 termina com subdivisão de K5 e arestas em path', () => {
    const graph = completeGraph(['a', 'b', 'c', 'd', 'e'])
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    expect(steps.some((step) => step.message.includes('Euler'))).toBe(true)
    expect(finalStep(steps).type).toBe('done')
    expect(finalStep(steps).message).toContain('Subdivisão de K5')
    expect(finalStep(steps).structures?.extra?.verdict).toBe('nonplanar')
    expect(finalStep(steps).structures?.extra?.kuratowskiType).toBe('K5')
    expect(
      Object.values(finalStep(steps).edgeStates).filter((state) => state === 'path'),
    ).toHaveLength(10)
  })

  it('K3,3 termina com subdivisão de K3,3', () => {
    const graph = completeBipartite(['a', 'b', 'c'], ['x', 'y', 'z'])
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    expect(finalStep(steps).message).toContain('Subdivisão de K3,3')
    expect(finalStep(steps).structures?.extra?.kuratowskiType).toBe('K3,3')
    const branches = finalStep(steps).structures?.extra?.branchVertices
    expect(Array.isArray(branches)).toBe(true)
    expect(branches).toHaveLength(6)
  })

  it('Petersen termina com subdivisão de K5 ou K3,3', () => {
    const graph = petersenGraph()
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    const final = finalStep(steps)
    expect(final.message).toContain('teorema de Kuratowski')
    expect(
      final.structures?.extra?.kuratowskiType === 'K5' ||
        final.structures?.extra?.kuratowskiType === 'K3,3',
    ).toBe(true)
    const branches = final.structures?.extra?.branchVertices
    expect(Array.isArray(branches)).toBe(true)
    expect([5, 6]).toContain(Array.isArray(branches) ? branches.length : 0)
  })

  it('grafo direcionado avisa que a direção é ignorada', () => {
    const graph = { ...completeGraph(['a', 'b', 'c', 'd']), directed: true }
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    expect(steps[0]?.message).toContain('Direção ignorada')
    expect(finalStep(steps).message).toBe('O grafo é planar')
  })

  it('ignora laços e arestas paralelas', () => {
    const base = cycleGraph(['a', 'b', 'c', 'd'])
    const graph: Graph = {
      ...base,
      edges: [
        ...base.edges,
        { id: 'loop', source: 'a', target: 'a' },
        { id: 'parallel', source: 'b', target: 'a' },
      ],
    }
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    expect(steps[0]?.message).toContain('laço')
    expect(steps[0]?.message).toContain('paralela')
    expect(finalStep(steps).message).toBe('O grafo é planar')
  })

  it('grafo sem arestas é planar', () => {
    const graph = makeGraph(['a', 'b'], [])
    const steps = runPlanarity(graph)

    expectValid(graph, steps)
    expect(finalStep(steps).message).toBe('O grafo é planar')
    expect(finalStep(steps).structures?.extra?.verdict).toBe('planar')
  })
})
