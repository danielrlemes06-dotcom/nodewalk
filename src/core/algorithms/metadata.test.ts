import { describe, expect, it } from 'vitest'
import type { Graph } from '../types'
import { algorithms } from './index'

const weightedGraph: Graph = {
  directed: false,
  weighted: true,
  nodes: [
    { id: 'a', label: 'A', x: 0, y: 0 },
    { id: 'b', label: 'B', x: 100, y: 0 },
    { id: 'c', label: 'C', x: 200, y: 100 },
    { id: 'd', label: 'D', x: 100, y: 200 },
    { id: 'e', label: 'E', x: 0, y: 100 },
  ],
  edges: [
    { id: 'e1', source: 'a', target: 'b', weight: 1 },
    { id: 'e2', source: 'b', target: 'c', weight: 2 },
    { id: 'e3', source: 'c', target: 'd', weight: 3 },
    { id: 'e4', source: 'd', target: 'e', weight: 4 },
    { id: 'e5', source: 'e', target: 'a', weight: 5 },
    { id: 'e6', source: 'a', target: 'c', weight: 6 },
    { id: 'e7', source: 'a', target: 'd', weight: 7 },
  ],
}

const completeGraphK5: Graph = {
  directed: false,
  weighted: false,
  nodes: ['a', 'b', 'c', 'd', 'e'].map((id, index) => ({
    id,
    label: id.toUpperCase(),
    x: index * 100,
    y: 0,
  })),
  edges: [
    ['a', 'b'],
    ['a', 'c'],
    ['a', 'd'],
    ['a', 'e'],
    ['b', 'c'],
    ['b', 'd'],
    ['b', 'e'],
    ['c', 'd'],
    ['c', 'e'],
    ['d', 'e'],
  ].map(([source, target], index) => ({
    id: `k5-${index}`,
    source: source ?? 'a',
    target: target ?? 'b',
  })),
}

function expectLinesInsidePseudocode(algorithmId: string): void {
  const algorithm = algorithms.find((item) => item.id === algorithmId)
  if (!algorithm) throw new Error(`Algoritmo ${algorithmId} não encontrado.`)

  expect(algorithm.summary.length).toBeGreaterThan(40)
  expect(algorithm.complexity.length).toBeGreaterThan(0)
  expect(algorithm.pseudocode.length).toBeGreaterThan(0)

  const steps = algorithm.run(weightedGraph, { startNode: 'a', targetNode: 'e' })
  expect(steps.length).toBeGreaterThan(0)

  for (const [index, step] of steps.entries()) {
    expect(step.line, `passo ${index} de ${algorithmId} sem linha`).toBeTypeOf('number')
    if (typeof step.line !== 'number') continue
    expect(Number.isInteger(step.line)).toBe(true)
    expect(step.line).toBeGreaterThanOrEqual(1)
    expect(step.line).toBeLessThanOrEqual(algorithm.pseudocode.length)
  }
}

describe('metadados dos algoritmos', () => {
  it.each(algorithms.map((algorithm) => algorithm.id))(
    '%s aponta todos os passos para linhas existentes do pseudocódigo',
    (algorithmId) => {
      expectLinesInsidePseudocode(algorithmId)
    },
  )

  it('o caminho de falha da planaridade também aponta para linhas válidas', () => {
    const planarity = algorithms.find((algorithm) => algorithm.id === 'planarity')
    if (!planarity) throw new Error('Algoritmo de planaridade não encontrado.')

    const steps = planarity.run(completeGraphK5, {})
    for (const step of steps) {
      expect(step.line).toBeTypeOf('number')
      if (typeof step.line !== 'number') continue
      expect(step.line).toBeGreaterThanOrEqual(1)
      expect(step.line).toBeLessThanOrEqual(planarity.pseudocode.length)
    }
  })
})
