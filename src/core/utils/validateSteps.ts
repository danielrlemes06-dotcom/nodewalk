import type { AlgorithmStep, Graph } from '../types'

export interface StepValidationResult {
  valid: boolean
  errors: string[]
}

/**
 * Valida se os passos referenciam apenas nós/arestas existentes no grafo.
 * Reutilizável pelos testes de todos os algoritmos.
 */
export function validateSteps(graph: Graph, steps: AlgorithmStep[]): StepValidationResult {
  const nodeIds = new Set(graph.nodes.map((node) => node.id))
  const edgeIds = new Set(graph.edges.map((edge) => edge.id))
  const errors: string[] = []

  steps.forEach((step, index) => {
    for (const nodeId of Object.keys(step.nodeStates)) {
      if (!nodeIds.has(nodeId)) {
        errors.push(`Passo ${index}: nodeStates referencia nó inexistente (${nodeId}).`)
      }
    }

    for (const edgeId of Object.keys(step.edgeStates)) {
      if (!edgeIds.has(edgeId)) {
        errors.push(`Passo ${index}: edgeStates referencia aresta inexistente (${edgeId}).`)
      }
    }

    for (const entry of step.structures?.queue ?? []) {
      const nodeId = typeof entry === 'string' ? entry : entry.nodeId
      if (!nodeIds.has(nodeId)) {
        errors.push(`Passo ${index}: queue referencia nó inexistente (${nodeId}).`)
      }
    }

    for (const nodeId of step.structures?.stack ?? []) {
      if (!nodeIds.has(nodeId)) {
        errors.push(`Passo ${index}: stack referencia nó inexistente (${nodeId}).`)
      }
    }

    for (const nodeId of Object.keys(step.structures?.distances ?? {})) {
      if (!nodeIds.has(nodeId)) {
        errors.push(`Passo ${index}: distances referencia nó inexistente (${nodeId}).`)
      }
    }

    const previous = step.structures?.extra?.previous
    if (previous && typeof previous === 'object' && !Array.isArray(previous)) {
      for (const [nodeId, predecessor] of Object.entries(previous as Record<string, unknown>)) {
        if (!nodeIds.has(nodeId)) {
          errors.push(`Passo ${index}: previous referencia nó inexistente (${nodeId}).`)
        }
        if (typeof predecessor === 'string' && !nodeIds.has(predecessor)) {
          errors.push(`Passo ${index}: predecessor inexistente (${predecessor}).`)
        }
      }
    }
  })

  return { valid: errors.length === 0, errors }
}
