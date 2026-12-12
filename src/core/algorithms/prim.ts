import type {
  AlgorithmStep,
  EdgeQueueStepEntry,
  EdgeVisualState,
  GraphEdge,
  TreeEdgeSummary,
} from '../types'
import type { AlgorithmDefinition } from './types'
import { getNeighbors, MinPriorityQueue } from '../utils'
import {
  buildBaseStates,
  countConnectedComponents,
  edgeLabel,
  edgeWeight,
  formatDistance,
  labelOf,
  snapshotStep,
  sortNeighbors,
  toEdgeQueueEntry,
  toTreeEdgeSummary,
} from './helpers'

/** Pseudocódigo (referência para o campo `line` dos passos). */
export const PRIM_PSEUDOCODE: string[] = [
  'marcar o nó inicial como parte da árvore',
  'inserir na fila de prioridade as arestas do corte (que saem da árvore)',
  'enquanto a fila não estiver vazia:',
  '  (u, v) = extrair a aresta de menor peso',
  '  se u e v já estão na árvore:',
  '    descartar a aresta (formaria ciclo)',
  '  senão:',
  '    adicionar (u, v) à árvore',
  '    marcar o nó que estava fora como parte da árvore',
  '    inserir as arestas desse nó que saem da árvore',
  'se a árvore não cobre todos os nós:',
  '  o grafo é desconexo; a árvore cobre apenas a componente do nó inicial',
]

export const PRIM_DIRECTED_ERROR = 'Prim exige grafo não direcionado.'

/** Resumo exibido no StepPanel ao final da execução. */
interface TreeSummaryExtra extends Record<string, unknown> {
  totalWeight: number
  selectedCount: number
  treeEdges: TreeEdgeSummary[]
  componentCount: number
  coveredAll: boolean
}

export const primAlgorithm: AlgorithmDefinition = {
  id: 'prim',
  name: 'Prim (árvore geradora mínima)',
  description:
    'Constrói uma árvore geradora mínima crescendo a partir de um nó, escolhendo sempre a aresta mais leve do corte.',
  summary:
    'Prim cresce uma única árvore a partir do nó inicial e sempre adiciona a aresta mais barata que liga a árvore a um nó de fora. É indicado para redes densas e para conectar todos os pontos com custo mínimo.',
  complexity: 'O(E log V)',
  pseudocode: PRIM_PSEUDOCODE,
  requires: { startNode: true, weighted: true },
  validate(graph): string[] {
    return graph.directed ? [PRIM_DIRECTED_ERROR] : []
  },
  run(graph, options): ReturnType<AlgorithmDefinition['run']> {
    const nodeIds = graph.nodes.map((node) => node.id)
    const edgeIds = graph.edges.map((edge) => edge.id)
    const { nodeStates, edgeStates } = buildBaseStates(nodeIds, edgeIds)
    const steps: AlgorithmStep[] = []
    const startNodeId = options.startNode

    const summary = (
      treeEdges: GraphEdge[],
      totalWeight: number,
      componentCount: number,
      coveredAll: boolean,
    ): TreeSummaryExtra => ({
      totalWeight,
      selectedCount: treeEdges.length,
      treeEdges: treeEdges.map((edge) => toTreeEdgeSummary(graph.nodes, edge)),
      componentCount,
      coveredAll,
    })

    if (graph.directed) {
      steps.push(
        snapshotStep('done', nodeStates, edgeStates, PRIM_DIRECTED_ERROR, 1, {
          queue: [],
          queueKind: 'priority-edges',
          extra: summary([], 0, countConnectedComponents(graph), false),
        }),
      )
      return steps
    }

    if (!startNodeId || !graph.nodes.some((node) => node.id === startNodeId)) {
      steps.push(
        snapshotStep('done', nodeStates, edgeStates, 'Nó inicial inválido para executar Prim.', 1, {
          queue: [],
          queueKind: 'priority-edges',
          extra: summary([], 0, countConnectedComponents(graph), false),
        }),
      )
      return steps
    }

    const inTree = new Set<string>([startNodeId])
    const selectedEdges: GraphEdge[] = []
    const treeEdgeIds = new Set<string>()
    const queue = new MinPriorityQueue<GraphEdge>((edge) => edge.id)
    let totalWeight = 0

    const components = countConnectedComponents(graph)

    const queueSnapshot = (): EdgeQueueStepEntry[] =>
      queue.toSortedEntries().map((entry) => toEdgeQueueEntry(graph.nodes, entry.value))

    const structures = (): NonNullable<AlgorithmStep['structures']> => ({
      queue: queueSnapshot(),
      queueKind: 'priority-edges',
      extra: summary(selectedEdges, totalWeight, components, inTree.size === nodeIds.length),
    })

    const enqueueCutEdges = (nodeId: string): void => {
      for (const neighbor of sortNeighbors(getNeighbors(graph, nodeId))) {
        if (inTree.has(neighbor.node.id)) continue
        if (queue.has(neighbor.edge.id)) continue
        edgeStates[neighbor.edge.id] = 'queued'
        queue.insert(neighbor.edge, edgeWeight(neighbor.edge))
      }
    }

    // Linha 1: nó inicial entra na árvore.
    nodeStates[startNodeId] = 'visited'
    enqueueCutEdges(startNodeId)
    steps.push(
      snapshotStep(
        'visit',
        nodeStates,
        edgeStates,
        `Nó inicial ${labelOf(graph.nodes, startNodeId)} entra na árvore. Arestas do corte adicionadas à fila.`,
        2,
        structures(),
      ),
    )

    // Linhas 3-10: extrai a aresta mais leve do corte até a árvore ficar completa.
    while (!queue.isEmpty() && inTree.size < nodeIds.length) {
      const extracted = queue.pop()
      if (!extracted) break
      const edge = extracted.value
      const weight = edgeWeight(edge)
      const sourceInTree = inTree.has(edge.source)
      const targetInTree = inTree.has(edge.target)

      edgeStates[edge.id] = 'active'
      steps.push(
        snapshotStep(
          'dequeue',
          nodeStates,
          edgeStates,
          `Aresta ${edgeLabel(graph.nodes, edge)} de peso ${formatDistance(weight)} é a mais leve do corte.`,
          4,
          structures(),
        ),
      )

      if (sourceInTree && targetInTree) {
        // Linhas 5-6: ambos já estão na árvore — a aresta formaria ciclo.
        edgeStates[edge.id] = 'rejected'
        steps.push(
          snapshotStep(
            'reject-edge',
            nodeStates,
            edgeStates,
            `Aresta ${edgeLabel(graph.nodes, edge)} formaria ciclo; descartada.`,
            6,
            structures(),
          ),
        )
        continue
      }

      // Linhas 7-10: exatamente um extremo está fora da árvore.
      const outsideNodeId = sourceInTree ? edge.target : edge.source
      inTree.add(outsideNodeId)
      nodeStates[outsideNodeId] = 'visited'
      edgeStates[edge.id] = 'selected'
      treeEdgeIds.add(edge.id)
      selectedEdges.push(edge)
      totalWeight += weight
      enqueueCutEdges(outsideNodeId)

      steps.push(
        snapshotStep(
          'select-edge',
          nodeStates,
          edgeStates,
          `Aresta ${edgeLabel(graph.nodes, edge)} adicionada à árvore. ${labelOf(graph.nodes, outsideNodeId)} entra na árvore (peso acumulado ${formatDistance(totalWeight)}).`,
          9,
          structures(),
        ),
      )
    }

    // Linhas 11-12: finalização (árvore completa ou floresta parcial).
    const finalEdgeStates: Record<string, EdgeVisualState> = {}
    for (const edgeId of edgeIds) {
      if (treeEdgeIds.has(edgeId)) finalEdgeStates[edgeId] = 'path'
      else if (edgeStates[edgeId] === 'rejected') finalEdgeStates[edgeId] = 'rejected'
      else finalEdgeStates[edgeId] = 'default'
    }

    const coveredAll = inTree.size === nodeIds.length
    const message = coveredAll
      ? `Árvore geradora mínima completa. Peso total: ${formatDistance(totalWeight)}.`
      : `Floresta geradora parcial: o grafo é desconexo e apenas a componente do nó inicial foi coberta. O grafo possui ${components} componentes. Peso total da árvore parcial: ${formatDistance(totalWeight)}.`

    steps.push(
      snapshotStep('done', nodeStates, finalEdgeStates, message, 12, {
        queue: [],
        queueKind: 'priority-edges',
        extra: summary(selectedEdges, totalWeight, components, coveredAll),
      }),
    )

    return steps
  },
}
