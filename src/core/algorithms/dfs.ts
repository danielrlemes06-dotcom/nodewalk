import type { NodeVisualState } from '../types'
import type { AlgorithmDefinition } from './types'
import { getNeighbors } from '../utils'
import { buildBaseStates, labelOf, labelsOf, snapshotStep, sortNeighbors } from './helpers'

/** Pseudocódigo (referência para o campo `line` dos passos). */
export const DFS_PSEUDOCODE: string[] = [
  'criar pilha P vazia; tempo = 0',
  'empilhar início; marcar início como descoberto',
  'enquanto P não estiver vazia:',
  '  u = topo de P',
  '  se u ainda não foi iniciado:',
  '    marcar u como ativo; descoberta(u) = ++tempo',
  '  se existe vizinho v de u não explorado (ordem crescente de id):',
  '    explorar aresta (u, v)',
  '    se v não foi descoberto:',
  '      marcar v como descoberto; empilhar v; aresta (u, v) é aresta da árvore DFS',
  '    senão:',
  '      marcar aresta (u, v) como rejeitada (v já foi descoberto)',
  '  senão (vizinhos esgotados):',
  '    desempilhar u; término(u) = ++tempo; marcar u como visitado',
  'fim',
]

export const dfsAlgorithm: AlgorithmDefinition = {
  id: 'dfs',
  name: 'Busca em Profundidade (DFS)',
  description: 'Explora o grafo em profundidade a partir de um nó inicial, usando uma pilha.',
  summary:
    'A DFS segue um caminho até o fim antes de voltar e tentar alternativas, usando uma pilha explícita. É útil para detectar ciclos, ordenar tarefas, encontrar componentes e classificar arestas.',
  complexity: 'O(V + E)',
  pseudocode: DFS_PSEUDOCODE,
  requires: { startNode: true },
  run(graph, options): ReturnType<AlgorithmDefinition['run']> {
    const nodeIds = graph.nodes.map((n) => n.id)
    const edgeIds = graph.edges.map((e) => e.id)
    const { nodeStates, edgeStates } = buildBaseStates(nodeIds, edgeIds)
    const steps: ReturnType<AlgorithmDefinition['run']> = []
    const startNodeId = options.startNode

    if (!startNodeId || !graph.nodes.some((n) => n.id === startNodeId)) {
      steps.push(
        snapshotStep('done', nodeStates, edgeStates, 'Nó inicial inválido para executar a DFS.', 15, {
          stack: [],
          extra: { discovery: {}, finish: {} },
        }),
      )
      return steps
    }

    const stack: Array<{ nodeId: string; neighborIndex: number; neighbors: ReturnType<typeof getNeighbors>; started: boolean }> = []
    const discovered = new Set<string>()
    const visitOrder: string[] = []
    const discovery: Record<string, number> = {}
    const finish: Record<string, number> = {}
    let time = 0

    const makeStructures = () => ({
      // Topo da pilha claramente indicado (último elemento = topo).
      stack: stack.map((frame) => frame.nodeId),
      extra: { discovery: { ...discovery }, finish: { ...finish } },
    })

    // Linha 1
    steps.push(
      snapshotStep('visit', nodeStates, edgeStates, 'Pilha P criada (vazia). Contador de tempo zerado.', 1, makeStructures()),
    )

    // Linha 2: empilha início
    discovered.add(startNodeId)
    nodeStates[startNodeId] = 'queued'
    stack.push({
      nodeId: startNodeId,
      neighborIndex: 0,
      neighbors: sortNeighbors(getNeighbors(graph, startNodeId)),
      started: false,
    })
    steps.push(
      snapshotStep(
        'push',
        nodeStates,
        edgeStates,
        `Nó inicial ${labelOf(graph.nodes, startNodeId)} marcado como descoberto e empilhado.`,
        2,
        makeStructures(),
      ),
    )

    // Linha 3+
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]
      if (!frame) break
      const currentId = frame.nodeId

      // Linha 4/5: primeira vez que o nó é processado (descoberta) -> torna-se ativo.
      if (!frame.started) {
        frame.started = true
        time += 1
        discovery[currentId] = time
        nodeStates[currentId] = 'active'
        visitOrder.push(currentId)
        steps.push(
          snapshotStep(
            'visit',
            nodeStates,
            edgeStates,
            `Nó ${labelOf(graph.nodes, currentId)} no topo da pilha: marcado como ativo (descoberta = ${time}).`,
            6,
            makeStructures(),
          ),
        )
      }

      // Linha 7: existe vizinho não explorado?
      if (frame.neighborIndex < frame.neighbors.length) {
        const neighbor = frame.neighbors[frame.neighborIndex]
        frame.neighborIndex += 1
        if (!neighbor) continue

        // Linha 8: explorar aresta
        edgeStates[neighbor.edge.id] = 'active'
        steps.push(
          snapshotStep(
            'visit',
            nodeStates,
            edgeStates,
            `Explorando aresta (${labelOf(graph.nodes, currentId)}, ${labelOf(graph.nodes, neighbor.node.id)}).`,
            8,
            makeStructures(),
          ),
        )

        if (!discovered.has(neighbor.node.id)) {
          // Linhas 9-10: descobrir e empilhar vizinho
          discovered.add(neighbor.node.id)
          nodeStates[neighbor.node.id] = 'queued'
          edgeStates[neighbor.edge.id] = 'selected'
          stack.push({
            nodeId: neighbor.node.id,
            neighborIndex: 0,
            neighbors: sortNeighbors(getNeighbors(graph, neighbor.node.id)),
            started: false,
          })
          steps.push(
            snapshotStep(
              'push',
              nodeStates,
              edgeStates,
              `${labelOf(graph.nodes, neighbor.node.id)} ainda não foi descoberto; entra na pilha. Aresta marcada como árvore DFS.`,
              10,
              makeStructures(),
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
              makeStructures(),
            ),
          )
        }
      } else {
        // Linhas 13-14: vizinhos esgotados, desempilha e finaliza
        stack.pop()
        time += 1
        finish[currentId] = time
        nodeStates[currentId] = 'visited' satisfies NodeVisualState
        steps.push(
          snapshotStep(
            'pop',
            nodeStates,
            edgeStates,
            `Vizinhos de ${labelOf(graph.nodes, currentId)} esgotados; nó desempilhado (término = ${time}) e marcado como visitado.`,
            14,
            makeStructures(),
          ),
        )
      }
    }

    const orderLabels = labelsOf(graph.nodes, visitOrder)
    steps.push(snapshotStep('done', nodeStates, edgeStates, `Ordem de visita: ${orderLabels}.`, 15, makeStructures()))

    return steps
  },
}
