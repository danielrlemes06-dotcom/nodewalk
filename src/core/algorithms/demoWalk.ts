import type { AlgorithmStep, EdgeVisualState, NodeVisualState } from '../types'
import type { AlgorithmDefinition } from './types'

function buildBaseStates(graphNodes: string[], graphEdges: string[]) {
  const nodeStates: Record<string, NodeVisualState> = {}
  const edgeStates: Record<string, EdgeVisualState> = {}
  for (const id of graphNodes) nodeStates[id] = 'default'
  for (const id of graphEdges) edgeStates[id] = 'default'
  return { nodeStates, edgeStates }
}

/**
 * Algoritmo de demonstração: percorre os nós na ordem de criação.
 * Serve apenas para validar o motor de animação (será removido quando o BFS entrar).
 */
export const demoWalkAlgorithm: AlgorithmDefinition = {
  id: 'demo-walk',
  name: 'Percorrer nós',
  description: 'Visita os nós em ordem de criação (demonstração do motor de animação).',
  requires: {},
  run(graph): AlgorithmStep[] {
    const nodeIds = graph.nodes.map((node) => node.id)
    const edgeIds = graph.edges.map((edge) => edge.id)
    const { nodeStates, edgeStates } = buildBaseStates(nodeIds, edgeIds)
    const steps: AlgorithmStep[] = []

    if (nodeIds.length === 0) {
      steps.push({
        type: 'done',
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        structures: {},
        message: 'Nenhum nó para percorrer.',
      })
      return steps
    }

    // Um passo por mudança de estado: marca como active e depois como visited.
    for (const nodeId of nodeIds) {
      const node = graph.nodes.find((item) => item.id === nodeId)
      const label = node?.label ?? nodeId

      nodeStates[nodeId] = 'active'
      steps.push({
        type: 'visit',
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        structures: { queue: nodeIds.filter((id) => nodeStates[id] === 'default' || nodeStates[id] === 'active') },
        message: `Visitando o nó ${label}.`,
      })

      nodeStates[nodeId] = 'visited'
      steps.push({
        type: 'visit',
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        structures: { queue: nodeIds.filter((id) => nodeStates[id] === 'default') },
        message: `Nó ${label} marcado como visitado.`,
      })
    }

    steps.push({
      type: 'done',
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      structures: {},
      message: 'Percurso concluído.',
    })

    return steps
  },
}
