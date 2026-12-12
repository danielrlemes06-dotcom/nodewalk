import type { AlgorithmStep, EdgeVisualState, NodeVisualState, QueueEntry } from '../types'
import type { AlgorithmDefinition } from './types'
import { getNeighbors } from '../utils'
import { MinPriorityQueue } from '../utils/priorityQueue'
import {
  buildBaseStates,
  edgeWeight,
  formatDistance,
  labelOf,
  labelsOf,
  snapshotStep,
  sortNeighborsByNodeAndEdge,
} from './helpers'

/** Pseudocódigo (referência para o campo `line` dos passos). */
export const DIJKSTRA_PSEUDOCODE: string[] = [
  'para cada nó v: dist(v) = ∞; predecessor(v) = nulo',
  'dist(início) = 0; inserir início na fila de prioridade',
  'enquanto a fila de prioridade não estiver vazia:',
  '  u = extrair o nó com menor distância',
  '  marcar u como ativo',
  '  para cada vizinho v de u em ordem estável:',
  '    marcar a aresta (u, v) como ativa',
  '    alternativa = dist(u) + peso(u, v)',
  '    se alternativa < dist(v):',
  '      dist(v) = alternativa; predecessor(v) = u',
  '      inserir/atualizar v na fila de prioridade',
  '      marcar a aresta (u, v) como selecionada',
  '    senão:',
  '      marcar a aresta (u, v) como rejeitada',
  '  marcar u como visitado (distância final)',
  'fim',
]

export const DIJKSTRA_NEGATIVE_WEIGHT_ERROR = 'Dijkstra não funciona com pesos negativos.'

export const dijkstraAlgorithm: AlgorithmDefinition = {
  id: 'dijkstra',
  name: 'Dijkstra (caminho mínimo)',
  description: 'Encontra os caminhos de menor custo a partir de um nó inicial, usando fila de prioridade.',
  summary:
    'Dijkstra relaxa as arestas em ordem crescente de distância, garantindo o menor custo até cada nó quando os pesos são não negativos. Use-o em mapas, redes e qualquer grafo ponderado sem pesos negativos.',
  complexity: 'O((V + E) log V)',
  pseudocode: DIJKSTRA_PSEUDOCODE,
  requires: { startNode: true, weighted: true, targetNode: true },
  validate(graph): string[] {
    const hasNegativeWeight = graph.edges.some((edge) => (edge.weight ?? 1) < 0)
    return hasNegativeWeight ? [DIJKSTRA_NEGATIVE_WEIGHT_ERROR] : []
  },
  run(graph, options): ReturnType<AlgorithmDefinition['run']> {
    const nodeIds = graph.nodes.map((node) => node.id)
    const edgeIds = graph.edges.map((edge) => edge.id)
    const { nodeStates, edgeStates } = buildBaseStates(nodeIds, edgeIds)
    const steps: ReturnType<AlgorithmDefinition['run']> = []
    const startNodeId = options.startNode

    const distances: Record<string, number> = {}
    const previous: Record<string, string | null> = {}
    for (const nodeId of nodeIds) {
      distances[nodeId] = Infinity
      previous[nodeId] = null
    }

    const hasNegativeWeight = graph.edges.some((edge) => (edge.weight ?? 1) < 0)
    const startExists = Boolean(startNodeId) && graph.nodes.some((node) => node.id === startNodeId)

    if (!startNodeId || !startExists) {
      steps.push(
        snapshotStep(
          'done',
          nodeStates,
          edgeStates,
          'Nó inicial inválido para executar Dijkstra.',
          3,
          {
            queue: [],
            queueKind: 'priority-nodes',
            distances: { ...distances },
            extra: { previous: { ...previous } },
          },
        ),
      )
      return steps
    }

    if (hasNegativeWeight) {
      steps.push(
        snapshotStep(
          'done',
          nodeStates,
          edgeStates,
          DIJKSTRA_NEGATIVE_WEIGHT_ERROR,
          1,
          {
            queue: [],
            queueKind: 'priority-nodes',
            distances: { ...distances },
            extra: { previous: { ...previous } },
          },
        ),
      )
      return steps
    }

    const targetNodeId =
      options.targetNode && graph.nodes.some((node) => node.id === options.targetNode)
        ? options.targetNode
        : undefined

    // Aresta que liga cada nó descoberto ao seu predecessor na árvore de caminhos mínimos.
    const predecessorEdgeByNode: Record<string, string> = {}
    const queue = new MinPriorityQueue<string>((nodeId) => nodeId)

    const queueSnapshot = (): QueueEntry[] =>
      queue.toSortedEntries().map((entry) => ({ nodeId: entry.value, distance: entry.priority }))

    const structures = (): NonNullable<AlgorithmStep['structures']> => ({
      queue: queueSnapshot(),
      queueKind: 'priority-nodes',
      distances: { ...distances },
      extra: { previous: { ...previous } },
    })

    // Linhas 1-2: inicialização.
    distances[startNodeId] = 0
    previous[startNodeId] = null
    nodeStates[startNodeId] = 'queued'
    queue.insert(startNodeId, 0)

    steps.push(
      snapshotStep(
        'visit',
        nodeStates,
        edgeStates,
        `Inicializando distâncias: ${labelOf(graph.nodes, startNodeId)} = 0; demais = ∞.`,
        2,
        structures(),
      ),
    )

    const visited = new Set<string>()

    // Linha 3+: processa até a fila esvaziar.
    while (!queue.isEmpty()) {
      // Linha 4: extrai o nó de menor distância.
      const extracted = queue.pop()
      if (!extracted) break
      const currentId = extracted.value
      if (visited.has(currentId)) continue

      const currentDistance = distances[currentId] ?? Infinity
      nodeStates[currentId] = 'active'

      steps.push(
        snapshotStep(
          'dequeue',
          nodeStates,
          edgeStates,
          `Extraindo ${labelOf(graph.nodes, currentId)} (distância ${formatDistance(currentDistance)}).`,
          4,
          structures(),
        ),
      )

      // Linha 6: vizinhos em ordem estável por id (e por id da aresta em arestas paralelas).
      const neighbors = sortNeighborsByNodeAndEdge(getNeighbors(graph, currentId))

      for (const neighbor of neighbors) {
        const weight = edgeWeight(neighbor.edge)

        // Linha 7: aresta em análise.
        edgeStates[neighbor.edge.id] = 'active'
        steps.push(
          snapshotStep(
            'visit',
            nodeStates,
            edgeStates,
            `Explorando aresta (${labelOf(graph.nodes, currentId)}, ${labelOf(graph.nodes, neighbor.node.id)}) com peso ${formatDistance(weight)}.`,
            7,
            structures(),
          ),
        )

        const alternative = currentDistance + weight
        const neighborDistance = distances[neighbor.node.id] ?? Infinity

        // Linha 9: relaxamento.
        if (alternative < neighborDistance) {
          // Se o nó já tinha outro predecessor, a aresta antiga deixa de ser árvore.
          const oldPredecessorEdgeId = predecessorEdgeByNode[neighbor.node.id]
          if (oldPredecessorEdgeId && oldPredecessorEdgeId !== neighbor.edge.id) {
            edgeStates[oldPredecessorEdgeId] = 'default'
          }

          distances[neighbor.node.id] = alternative
          previous[neighbor.node.id] = currentId
          predecessorEdgeByNode[neighbor.node.id] = neighbor.edge.id
          if (!visited.has(neighbor.node.id)) nodeStates[neighbor.node.id] = 'queued'
          edgeStates[neighbor.edge.id] = 'selected'
          queue.insert(neighbor.node.id, alternative)

          steps.push(
            snapshotStep(
              'relax',
              nodeStates,
              edgeStates,
              `${formatDistance(currentDistance)} + ${formatDistance(weight)} = ${formatDistance(alternative)} < ${formatDistance(neighborDistance)}, atualizando ${labelOf(graph.nodes, neighbor.node.id)}.`,
              10,
              {
                ...structures(),
                extra: {
                  previous: { ...previous },
                  updatedNodeId: neighbor.node.id,
                },
              },
            ),
          )
        } else {
          // Linhas 12-13: descarte.
          edgeStates[neighbor.edge.id] = 'rejected'
          steps.push(
            snapshotStep(
              'reject-edge',
              nodeStates,
              edgeStates,
              `${formatDistance(currentDistance)} + ${formatDistance(weight)} = ${formatDistance(alternative)} ≥ ${formatDistance(neighborDistance)}, mantendo ${labelOf(graph.nodes, neighbor.node.id)}.`,
              13,
              structures(),
            ),
          )
        }
      }

      // Linha 15: distância final do nó.
      visited.add(currentId)
      nodeStates[currentId] = 'visited' satisfies NodeVisualState
      steps.push(
        snapshotStep(
          'visit',
          nodeStates,
          edgeStates,
          `Distância final de ${labelOf(graph.nodes, currentId)}: ${formatDistance(distances[currentId] ?? Infinity)}.`,
          15,
          structures(),
        ),
      )
    }

    // Linha 16: finalização, destacando a árvore (ou apenas o caminho até o destino).
    const treeEdges = new Set(Object.values(predecessorEdgeByNode))
    const finalEdgeStates: Record<string, EdgeVisualState> = {}
    for (const edgeId of edgeIds) {
      finalEdgeStates[edgeId] = treeEdges.has(edgeId) ? 'selected' : 'default'
    }

    const reachablePath = (targetId: string): { nodes: string[]; edges: string[]; cost: number } | null => {
      if (!Number.isFinite(distances[targetId])) return null

      const pathNodes: string[] = []
      const pathEdges: string[] = []
      let currentId: string | null = targetId

      while (currentId) {
        pathNodes.unshift(currentId)
        const edgeId = predecessorEdgeByNode[currentId]
        if (edgeId) pathEdges.unshift(edgeId)
        currentId = previous[currentId] ?? null
      }

      return { nodes: pathNodes, edges: pathEdges, cost: distances[targetId] ?? Infinity }
    }

    let finalMessage: string

    if (targetNodeId) {
      const path = reachablePath(targetNodeId)
      for (const edgeId of edgeIds) {
        if (finalEdgeStates[edgeId] === 'selected') finalEdgeStates[edgeId] = 'default'
      }

      if (path) {
        for (const edgeId of path.edges) finalEdgeStates[edgeId] = 'path'
        finalMessage = `Caminho: ${labelsOf(graph.nodes, path.nodes, ' → ')} (custo ${formatDistance(path.cost)})`
      } else {
        finalMessage = `Destino ${labelOf(graph.nodes, targetNodeId)} é inalcançável a partir de ${labelOf(graph.nodes, startNodeId)}.`
      }
    } else {
      for (const edgeId of edgeIds) {
        if (finalEdgeStates[edgeId] === 'selected') finalEdgeStates[edgeId] = 'path'
      }
      finalMessage = `Árvore de caminhos mínimos a partir de ${labelOf(graph.nodes, startNodeId)}.`
    }

    const unreachable = nodeIds.filter((nodeId) => !Number.isFinite(distances[nodeId]))
    if (unreachable.length > 0) {
      finalMessage += ` Nós inalcançáveis: ${labelsOf(graph.nodes, unreachable)}.`
    }

    steps.push(
      snapshotStep('done', nodeStates, finalEdgeStates, finalMessage, 16, {
        queue: [],
        queueKind: 'priority-nodes',
        distances: { ...distances },
        extra: { previous: { ...previous } },
      }),
    )

    return steps
  },
}
