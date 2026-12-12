import type { AlgorithmStep, EdgeQueueStepEntry, EdgeVisualState, GraphEdge } from '../types'
import type { AlgorithmDefinition } from './types'
import { UnionFind } from '../utils'
import {
  buildBaseStates,
  edgeLabel,
  edgeWeight,
  formatDistance,
  labelOf,
  labelsOf,
  snapshotStep,
  toEdgeQueueEntry,
  toTreeEdgeSummary,
} from './helpers'

/** Pseudocódigo (referência para o campo `line` dos passos). */
export const KRUSKAL_PSEUDOCODE: string[] = [
  'ordenar as arestas por peso (desempate por id)',
  'criar um conjunto para cada nó (Union-Find)',
  'para cada aresta (u, v) na ordem:',
  '  se find(u) ≠ find(v):',
  '    adicionar (u, v) à árvore; unir os conjuntos de u e v',
  '  senão:',
  '    descartar (u, v) — formaria ciclo',
  '  se a árvore já tem n − 1 arestas:',
  '    parar (árvore completa)',
  'fim',
  'se a árvore tem menos de n − 1 arestas, o grafo é desconexo (floresta)',
]

export const KRUSKAL_DIRECTED_ERROR = 'Kruskal exige grafo não direcionado.'

export const kruskalAlgorithm: AlgorithmDefinition = {
  id: 'kruskal',
  name: 'Kruskal (árvore geradora mínima)',
  description:
    'Constrói uma árvore geradora mínima escolhendo as arestas mais leves e usando Union-Find para evitar ciclos.',
  summary:
    'Kruskal ordena todas as arestas por peso e aceita cada uma que conecte componentes diferentes, usando Union-Find para detectar ciclos. Funciona bem em grafos esparsos e também produz uma floresta quando o grafo é desconexo.',
  complexity: 'O(E log E)',
  pseudocode: KRUSKAL_PSEUDOCODE,
  requires: { weighted: true },
  validate(graph): string[] {
    return graph.directed ? [KRUSKAL_DIRECTED_ERROR] : []
  },
  run(graph): ReturnType<AlgorithmDefinition['run']> {
    const nodeIds = graph.nodes.map((node) => node.id)
    const edgeIds = graph.edges.map((edge) => edge.id)
    const { nodeStates, edgeStates } = buildBaseStates(nodeIds, edgeIds)
    const steps: AlgorithmStep[] = []

    const summary = (
      sets: string[][],
      treeEdges: GraphEdge[],
      totalWeight: number,
      complete: boolean,
    ): Record<string, unknown> => ({
      sets,
      totalWeight,
      selectedCount: treeEdges.length,
      treeEdges: treeEdges.map((edge) => toTreeEdgeSummary(graph.nodes, edge)),
      componentCount: sets.length,
      complete,
    })

    if (graph.directed) {
      steps.push(
        snapshotStep('done', nodeStates, edgeStates, KRUSKAL_DIRECTED_ERROR, 1, {
          queue: [],
          queueKind: 'priority-edges',
          extra: summary([], [], 0, false),
        }),
      )
      return steps
    }

    if (nodeIds.length === 0) {
      steps.push(
        snapshotStep('done', nodeStates, edgeStates, 'O grafo está vazio.', 1, {
          queue: [],
          queueKind: 'priority-edges',
          extra: summary([], [], 0, false),
        }),
      )
      return steps
    }

    // Linha 1: ordem determinística por peso e, em empates, por id.
    const orderedEdges = [...graph.edges].sort((a, b) => {
      const byWeight = edgeWeight(a) - edgeWeight(b)
      return byWeight !== 0 ? byWeight : a.id.localeCompare(b.id)
    })

    // Linha 2: cada nó começa em seu próprio conjunto.
    const unionFind = new UnionFind(nodeIds)
    const selectedEdges: GraphEdge[] = []
    const selectedEdgeIds = new Set<string>()
    let totalWeight = 0

    const queueAt = (index: number): EdgeQueueStepEntry[] =>
      orderedEdges.slice(index).map((edge) => toEdgeQueueEntry(graph.nodes, edge))

    const structures = (
      index: number,
      complete: boolean,
    ): NonNullable<AlgorithmStep['structures']> => {
      const sets = unionFind.snapshot()
      return {
        queue: queueAt(index),
        queueKind: 'priority-edges',
        extra: summary(sets, selectedEdges, totalWeight, complete),
      }
    }

    // Linha 2: ordenação e conjuntos iniciais.
    steps.push(
      snapshotStep(
        'visit',
        nodeStates,
        edgeStates,
        'Arestas ordenadas por peso (desempate por id). Cada nó começa em seu próprio conjunto.',
        2,
        structures(0, selectedEdges.length === nodeIds.length - 1),
      ),
    )

    // Linhas 3-9: examina as arestas na ordem.
    for (let index = 0; index < orderedEdges.length; index += 1) {
      if (selectedEdges.length === nodeIds.length - 1) break
      const edge = orderedEdges[index]
      if (!edge) continue
      const weight = edgeWeight(edge)

      edgeStates[edge.id] = 'active'
      steps.push(
        snapshotStep(
          'visit',
          nodeStates,
          edgeStates,
          `Examinando aresta ${edgeLabel(graph.nodes, edge)} de peso ${formatDistance(weight)}.`,
          4,
          structures(index, false),
        ),
      )

      if (!unionFind.connected(edge.source, edge.target)) {
        // Linha 5: extremos em conjuntos diferentes -> seleciona e une.
        const beforeUnion = unionFind.snapshot()
        const sourceGroup = beforeUnion.find((group) => group.includes(edge.source)) ?? [
          edge.source,
        ]
        const targetGroup = beforeUnion.find((group) => group.includes(edge.target)) ?? [
          edge.target,
        ]

        unionFind.union(edge.source, edge.target)
        edgeStates[edge.id] = 'selected'
        selectedEdgeIds.add(edge.id)
        selectedEdges.push(edge)
        totalWeight += weight

        steps.push(
          snapshotStep(
            'select-edge',
            nodeStates,
            edgeStates,
            `Une {${labelsOf(graph.nodes, sourceGroup)}} e {${labelsOf(graph.nodes, targetGroup)}}. Aresta ${edgeLabel(graph.nodes, edge)} adicionada à árvore.`,
            5,
            structures(index + 1, selectedEdges.length === nodeIds.length - 1),
          ),
        )
      } else {
        // Linhas 6-7: mesmo conjunto -> descarta.
        edgeStates[edge.id] = 'rejected'
        steps.push(
          snapshotStep(
            'reject-edge',
            nodeStates,
            edgeStates,
            `Aresta ${edgeLabel(graph.nodes, edge)} formaria ciclo: ${labelOf(graph.nodes, edge.source)} e ${labelOf(graph.nodes, edge.target)} já estão no mesmo conjunto.`,
            7,
            structures(index + 1, false),
          ),
        )
      }
    }

    // Linhas 10-11: finalização (árvore completa ou floresta).
    const finalSets = unionFind.snapshot()
    const finalEdgeStates: Record<string, EdgeVisualState> = {}
    for (const edgeId of edgeIds) {
      if (selectedEdgeIds.has(edgeId)) finalEdgeStates[edgeId] = 'path'
      else if (edgeStates[edgeId] === 'rejected') finalEdgeStates[edgeId] = 'rejected'
      else finalEdgeStates[edgeId] = 'default'
    }

    const complete = selectedEdges.length === nodeIds.length - 1
    const message = complete
      ? `Árvore completa, as demais arestas não precisam ser examinadas. Peso total: ${formatDistance(totalWeight)}.`
      : `Floresta geradora (grafo desconexo: ${finalSets.length} componentes). Peso total da floresta: ${formatDistance(totalWeight)}.`

    steps.push(
      snapshotStep('done', nodeStates, finalEdgeStates, message, 11, {
        queue: [],
        queueKind: 'priority-edges',
        extra: summary(finalSets, selectedEdges, totalWeight, complete),
      }),
    )

    return steps
  },
}
