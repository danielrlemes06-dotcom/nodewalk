import { describe, expect, it } from 'vitest'
import { KRUSKAL_DIRECTED_ERROR, kruskalAlgorithm, KRUSKAL_PSEUDOCODE } from './kruskal'
import { primAlgorithm } from './prim'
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

function finalSets(steps: AlgorithmStep[]): string[][] {
  const extra = lastStep(steps).structures?.extra
  if (!extra || !Array.isArray(extra.sets)) {
    throw new Error('O passo final não expõe sets.')
  }
  return extra.sets as string[][]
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

describe('kruskalAlgorithm', () => {
  it('exige grafo ponderado e não exige nó inicial', () => {
    expect(kruskalAlgorithm.requires).toEqual({ weighted: true })
    expect(kruskalAlgorithm.id).toBe('kruskal')
  })

  it('produz o mesmo peso total de MST que o Prim no mesmo grafo', () => {
    const graph = graphFrom(classicNodes, classicEdges)

    const kruskalSteps = kruskalAlgorithm.run(graph, {})
    expectValid(graph, kruskalSteps)
    expect(totalWeightOf(kruskalSteps)).toBe(39)
    expect(treeEdgesOf(kruskalSteps)).toHaveLength(6)

    const primSteps = primAlgorithm.run(graph, { startNode: 'a' })
    expect(totalWeightOf(kruskalSteps)).toBe(totalWeightOf(primSteps))
  })

  it('desempata pesos iguais pelo id da aresta', () => {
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

    const steps = kruskalAlgorithm.run(graph, {})
    expectValid(graph, steps)
    expect(pathEdgeIds(steps)).toEqual(['e1', 'e2', 'e3'])
    expect(totalWeightOf(steps)).toBe(3)

    // Ordem de exame da fila: ids crescentes com o mesmo peso.
    const first = steps[0]
    const queued = (first?.structures?.queue ?? []).map((entry) =>
      typeof entry === 'string' ? entry : 'edgeId' in entry ? entry.edgeId : entry.nodeId,
    )
    expect(queued).toEqual(['e1', 'e2', 'e3', 'e4', 'e5'])
  })

  it('produz floresta em grafo desconexo', () => {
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

    const steps = kruskalAlgorithm.run(graph, {})
    expectValid(graph, steps)

    expect(totalWeightOf(steps)).toBe(5)
    expect(pathEdgeIds(steps)).toEqual(['e1', 'e2'])
    expect(lastStep(steps).structures?.extra?.complete).toBe(false)
    expect(finalSets(steps)).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
    expect(lastStep(steps).message.toLowerCase()).toContain('desconexo')
  })

  it('rejeita a aresta mais pesada que fecharia ciclo', () => {
    const graph = graphFrom(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
        { id: 'd', label: 'D' },
        { id: 'e', label: 'E' },
      ],
      [
        { id: 'e1', source: 'a', target: 'b', weight: 1 },
        { id: 'e2', source: 'b', target: 'c', weight: 2 },
        { id: 'e3', source: 'a', target: 'c', weight: 3 },
        { id: 'e4', source: 'c', target: 'd', weight: 4 },
        { id: 'e5', source: 'd', target: 'e', weight: 5 },
      ],
    )

    const steps = kruskalAlgorithm.run(graph, {})
    expectValid(graph, steps)

    expect(pathEdgeIds(steps)).toEqual(['e1', 'e2', 'e4', 'e5'])
    expect(lastStep(steps).edgeStates.e3).toBe('rejected')
    expect(totalWeightOf(steps)).toBe(12)
    expect(lastStep(steps).structures?.extra?.complete).toBe(true)
    expect(steps.some((step) => step.message.includes('ciclo'))).toBe(true)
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

    expect(kruskalAlgorithm.validate?.(graph, {})).toEqual([KRUSKAL_DIRECTED_ERROR])

    const steps = kruskalAlgorithm.run(graph, {})
    expectValid(graph, steps)
    expect(steps).toHaveLength(1)
    expect(lastStep(steps).type).toBe('done')
    expect(lastStep(steps).message).toBe(KRUSKAL_DIRECTED_ERROR)
  })

  it('lida com grafo vazio e com um único nó', () => {
    const empty = createEmptyGraph({ directed: false, weighted: true })
    const emptySteps = kruskalAlgorithm.run(empty, {})
    expect(emptySteps).toHaveLength(1)
    expect(lastStep(emptySteps).type).toBe('done')

    const single = graphFrom([{ id: 'a', label: 'A' }], [])
    const singleSteps = kruskalAlgorithm.run(single, {})
    expectValid(single, singleSteps)
    expect(totalWeightOf(singleSteps)).toBe(0)
    expect(pathEdgeIds(singleSteps)).toEqual([])
  })

  it('expõe pseudocódigo em português', () => {
    expect(KRUSKAL_PSEUDOCODE.length).toBeGreaterThan(0)
    expect(KRUSKAL_PSEUDOCODE.every((line) => typeof line === 'string')).toBe(true)
  })
})
