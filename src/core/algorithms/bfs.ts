import type { NodeVisualState } from '../types'
import type { AlgorithmDefinition } from './types'
import { getNeighbors } from '../utils'
import { buildBaseStates, labelOf, labelsOf, snapshotStep, sortNeighbors } from './helpers'

/** Pseudocódigo (referência para o campo `line` dos passos). */
export const BFS_PSEUDOCODE: string[] = [
  'criar fila Q vazia',
  'marcar início como descoberto; enfileirar início; dist(início) = 0',
  'enquanto Q não estiver vazia:',
  '  u = desenfileirar Q',
  '  marcar u como ativo',
  '  para cada vizinho v de u em ordem estável:',
  '    explorar aresta (u, v)',
  '    se v não foi descoberto:',
  '      marcar v como descoberto; dist(v) = dist(u) + 1; enfileirar v',
  '      marcar aresta (u, v) como aresta da árvore BFS',
  '    senão:',
  '      marcar aresta (u, v) como rejeitada (v já foi descoberto)',
  '  marcar u como visitado',
  'fim',
]

export const bfsAlgorithm: AlgorithmDefinition = {
  id: 'bfs',
  name: 'Busca em Largura (BFS)',
  description: 'Explora o grafo em camadas a partir de um nó inicial, usando uma fila.',
  summary:
    'A BFS visita primeiro todos os vizinhos de um nó antes de avançar para a próxima camada. Use-a para encontrar caminhos com o menor número de arestas, testar alcançabilidade e explorar grafos de forma uniforme.',
  complexity: 'O(V + E)',
  pseudocode: BFS_PSEUDOCODE,
  requires: { startNode: true },
  run(graph, options): ReturnType<AlgorithmDefinition['run']> {
    const nodeIds = graph.nodes.map((n) => n.id)
    const edgeIds = graph.edges.map((e) => e.id)
    const { nodeStates, edgeStates } = buildBaseStates(nodeIds, edgeIds)
    const steps: ReturnType<AlgorithmDefinition['run']> = []
    const startNodeId = options.startNode

    if (!startNodeId || !graph.nodes.some((n) => n.id === startNodeId)) {
      steps.push(
        snapshotStep('done', nodeStates, edgeStates, 'Nó inicial inválido para executar a BFS.', 14, {
          extra: { levels: {} },
        }),
      )
      return steps
    }

    const queue: string[] = []
    const discovered = new Set<string>()
    const levels: Record<string, number> = {}
    const visitOrder: string[] = []

    // Linha 1
    steps.push(
      snapshotStep('visit', nodeStates, edgeStates, 'Fila Q criada (vazia).', 1, {
        queue: [...queue],
        extra: { levels: { ...levels } },
      }),
    )

    // Linha 2: início entra na fila
    queue.push(startNodeId)
    discovered.add(startNodeId)
    levels[startNodeId] = 0
    nodeStates[startNodeId] = 'queued'
    steps.push(
      snapshotStep(
        'enqueue',
        nodeStates,
        edgeStates,
        `Nó inicial ${labelOf(graph.nodes, startNodeId)} marcado como descoberto e enfileirado (nível 0).`,
        2,
        { queue: [...queue], extra: { levels: { ...levels } } },
      ),
    )

    // Linha 3+
    while (queue.length > 0) {
      // Linha 4: desenfileirar
      const currentId = queue.shift()
      if (currentId === undefined) break
      nodeStates[currentId] = 'active'
      steps.push(
        snapshotStep(
          'dequeue',
          nodeStates,
          edgeStates,
          `Removendo ${labelOf(graph.nodes, currentId)} da fila.`,
          4,
          { queue: [...queue], extra: { levels: { ...levels } } },
        ),
      )

      // Linha 5 (estado ativo já refletido no passo anterior; registramos intenção)
      steps.push(
        snapshotStep(
          'visit',
          nodeStates,
          edgeStates,
          `Processando ${labelOf(graph.nodes, currentId)}.`,
          5,
          { queue: [...queue], extra: { levels: { ...levels } } },
        ),
      )

      const neighbors = sortNeighbors(getNeighbors(graph, currentId))
      for (const neighbor of neighbors) {
        // Linha 7: explorar aresta
        edgeStates[neighbor.edge.id] = 'active'
        steps.push(
          snapshotStep(
            'visit',
            nodeStates,
            edgeStates,
            `Explorando aresta (${labelOf(graph.nodes, currentId)}, ${labelOf(graph.nodes, neighbor.node.id)}).`,
            7,
            { queue: [...queue], extra: { levels: { ...levels } } },
          ),
        )

        if (!discovered.has(neighbor.node.id)) {
          // Linhas 8-10: descobrir vizinho
          discovered.add(neighbor.node.id)
          levels[neighbor.node.id] = (levels[currentId] ?? 0) + 1
          queue.push(neighbor.node.id)
          nodeStates[neighbor.node.id] = 'queued'
          edgeStates[neighbor.edge.id] = 'selected'
          steps.push(
            snapshotStep(
              'enqueue',
              nodeStates,
              edgeStates,
              `${labelOf(graph.nodes, neighbor.node.id)} ainda não foi descoberto; entra na fila (nível ${levels[neighbor.node.id]}). Aresta marcada como árvore BFS.`,
              9,
              { queue: [...queue], extra: { levels: { ...levels } } },
            ),
          )
        } else {
          // Linhas 11-12: já descoberto
          edgeStates[neighbor.edge.id] = 'rejected'
          steps.push(
            snapshotStep(
              'reject-edge',
              nodeStates,
              edgeStates,
              `${labelOf(graph.nodes, neighbor.node.id)} já foi descoberto.`,
              12,
              { queue: [...queue], extra: { levels: { ...levels } } },
            ),
          )
        }
      }

      // Linha 13: terminou vizinhos
      nodeStates[currentId] = 'visited' satisfies NodeVisualState
      visitOrder.push(currentId)
      steps.push(
        snapshotStep(
          'visit',
          nodeStates,
          edgeStates,
          `Vizinhos de ${labelOf(graph.nodes, currentId)} concluídos; nó marcado como visitado.`,
          13,
          { queue: [...queue], extra: { levels: { ...levels } } },
        ),
      )
    }

    // Linha 14: fim
    const orderLabels = labelsOf(graph.nodes, visitOrder)
    steps.push(
      snapshotStep('done', nodeStates, edgeStates, `Ordem de visita: ${orderLabels}.`, 14, {
        queue: [],
        extra: { levels: { ...levels } },
      }),
    )

    return steps
  },
}
