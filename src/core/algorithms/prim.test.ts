import { describe, expect, it } from 'vitest'
import { PRIM_DIRECTED_ERROR, primAlgorithm, PRIM_PSEUDOCODE } from './prim'
import { addEdge, addNode, createEmptyGraph, validateSteps } from '../utils'
import type { AlgorithmStep, Graph, TreeEdgeSummary } from '../types'

interface NodeSpec {
  id: string
  label: string
}

interface EdgeSpec {
  id: string
  source: string
  target: string
  weight: number
}

function graphFrom(nodes: NodeSpec[], edges: EdgeSpec[], directed = false): Graph {
  let graph = createEmptyGraph({ directed, weighted: true })
  for (const node of nodes) {
    graph = addNode(graph, { id: node.id, x: 0, y: 0, label: node.label })
  }
  for (const edge of edges) {
    graph = addEdge(graph, edge)
  }
  return graph
}

function lastStep(steps: AlgorithmStep[]): AlgorithmStep {
  const step = steps[steps.length - 1]
  if (!step) throw new Error('A execução não produziu passos.')
  return step
}

function totalWeightOf(steps: AlgorithmStep[]): number {
  const extra = lastStep(steps).structures?.extra
  if (!extra || typeof extra.totalWeight !== 'number') {
    throw new Error('O passo final não expõe totalWeight.')
  }
  return extra.totalWeight
}

function treeEdgesOf(steps: AlgorithmStep[]): TreeEdgeSummary[] {
  const extra = lastStep(steps).structures?.extra
  if (!extra || !Array.isArray(extra.treeEdges)) {
    throw new Error('O passo final não expõe treeEdges.')
  }
  return extra.treeEdges as TreeEdgeSummary[]
}

function pathEdgeIds(steps: AlgorithmStep[]): string[] {
  return Object.entries(lastStep(steps).edgeStates)
    .filter(([, state]) => state === 'path')
    .map(([edgeId]) => edgeId)
    .sort()
}

function expectValid(graph: Graph, steps: AlgorithmStep[]): void {
  const result = validateSteps(graph, steps)
  expect(result.errors).toEqual([])
  expect(result.valid).toBe(true)
}

const classicNodes: NodeSpec[] = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
  { id: 'c', label: 'C' },
  { id: 'd', label: 'D' },
  { id: 'e', label: 'E' },
  { id: 'f', label: 'F' },
  { id: 'g', label: 'G' },
]

const classicEdges: EdgeSpec[] = [
  { id: 'e1', source: 'a', target: 'b', weight: 7 },
  { id: 'e2', source: 'a', target: 'd', weight: 5 },
  { id: 'e3', source: 'b', target: 'c', weight: 8 },
  { id: 'e4', source: 'b', target: 'd', weight: 9 },
  { id: 'e5', source: 'b', target: 'e', weight: 7 },
  { id: 'e6', source: 'c', target: 'e', weight: 5 },
  { id: 'e7', source: 'd', target: 'e', weight: 15 },
  { id: 'e8', source: 'd', target: 'f', weight: 6 },
  { id: 'e9', source: 'e', target: 'f', weight: 8 },
  { id: 'e10', source: 'e', target: 'g', weight: 9 },
  { id: 'e11', source: 'f', target: 'g', weight: 11 },
]

describe('primAlgorithm', () => {
  it('exige grafo ponderado e nó inicial', () => {
    expect(primAlgorithm.requires).toEqual({ startNode: true, weighted: true })
    expect(primAlgorithm.id).toBe('prim')
  })

  it('encontra a árvore geradora mínima de um grafo clássico de 7 nós', () => {
    const graph = graphFrom(classicNodes, classicEdges)
    const steps = primAlgorithm.run(graph, { startNode: 'a' })

    expectValid(graph, steps)
    expect(steps.length).toBeGreaterThan(0)
    expect(lastStep(steps).type).toBe('done')
    expect(totalWeightOf(steps)).toBe(39)
    expect(treeEdgesOf(steps)).toHaveLength(6)
    // Arestas escolhidas: A–D, A–B, D–F, B–E, C–E, E–G.
    expect(pathEdgeIds(steps)).toEqual(['e1', 'e10', 'e2', 'e5', 'e6', 'e8'])
    expect(lastStep(steps).message).toContain('39')
  })

  it('desempata pesos iguais de forma determinística pelo id da aresta', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 1 },
        { id: 'e2', source: 'a', target: 'c', weight: 1 },
        { id: 'e3', source: 'b', target: 'd', weight: 1 },
        { id: 'e4', source: 'c', target: 'd', weight: 1 },
        { id: 'e5', source: 'a', target: 'd', weight: 1 },
      ],
    )

    const steps = primAlgorithm.run(graph, { startNode: 'a' })
    expectValid(graph, steps)
    expect(pathEdgeIds(steps)).toEqual(['e1', 'e2', 'e3'])
    expect(totalWeightOf(steps)).toBe(3)

    const again = primAlgorithm.run(graph, { startNode: 'a' })
    expect(again).toEqual(steps)
  })

  it('avisa e produz floresta parcial em grafo desconexo', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 2 },
        { id: 'e2', source: 'c', target: 'd', weight: 3 },
      ],
    )

    const steps = primAlgorithm.run(graph, { startNode: 'a' })
    expectValid(graph, steps)

    const extra = lastStep(steps).structures?.extra
    expect(extra?.coveredAll).toBe(false)
    expect(extra?.componentCount).toBe(2)
    expect(totalWeightOf(steps)).toBe(2)
    expect(pathEdgeIds(steps)).toEqual(['e1'])
    expect(lastStep(steps).message).toContain('desconexo')
  })

  it('funciona com um único nó e peso total zero', () => {
    const graph = graphFrom([{ id: 'a', label: 'A' }], [])
    const steps = primAlgorithm.run(graph, { startNode: 'a' })

    expectValid(graph, steps)
    expect(lastStep(steps).type).toBe('done')
    expect(totalWeightOf(steps)).toBe(0)
    expect(pathEdgeIds(steps)).toEqual([])
    expect(lastStep(steps).message).toContain('completa')
  })

  it('recusa grafo direcionado com mensagem clara', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      [{ id: 'e1', source: 'a', target: 'b', weight: 1 }],
      true,
    )

    expect(primAlgorithm.validate?.(graph, { startNode: 'a' })).toEqual([PRIM_DIRECTED_ERROR])

    const steps = primAlgorithm.run(graph, { startNode: 'a' })
    expectValid(graph, steps)
    expect(steps).toHaveLength(1)
    expect(lastStep(steps).type).toBe('done')
    expect(lastStep(steps).message).toBe(PRIM_DIRECTED_ERROR)
  })

  it('expõe pseudocódigo em português', () => {
    expect(PRIM_PSEUDOCODE.length).toBeGreaterThan(0)
    expect(PRIM_PSEUDOCODE.every((line) => typeof line === 'string')).toBe(true)
  })
})
