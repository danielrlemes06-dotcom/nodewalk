import type { Graph } from '../types'
import type { AlgorithmDefinition } from './types'

export interface AlgorithmValidationResult {
  ok: boolean
  errors: string[]
}

/**
 * Valida se o grafo e as opções atendem aos requisitos do algoritmo.
 * Retorna mensagens amigáveis para exibição na UI.
 */
export function validateAlgorithmRequirements(
  algorithm: AlgorithmDefinition,
  graph: Graph,
  options: { startNode?: string; targetNode?: string },
): AlgorithmValidationResult {
  const errors: string[] = []

  if (graph.nodes.length === 0) {
    errors.push('O grafo está vazio. Adicione alguns nós antes de executar o algoritmo.')
  }

  if (algorithm.requires.directed && !graph.directed) {
    errors.push('Este algoritmo exige um grafo direcionado. Ative a opção "Direcionado".')
  }

  if (algorithm.requires.weighted && !graph.weighted) {
    errors.push('Este algoritmo exige um grafo ponderado. Ative a opção "Ponderado".')
  }

  if (algorithm.requires.startNode) {
    if (!options.startNode) {
      errors.push('Selecione um nó inicial para executar este algoritmo.')
    } else if (!graph.nodes.some((node) => node.id === options.startNode)) {
      errors.push('O nó inicial selecionado não existe no grafo atual.')
    }
  }

  if (algorithm.requires.targetNode && options.targetNode) {
    if (!graph.nodes.some((node) => node.id === options.targetNode)) {
      errors.push('O nó destino selecionado não existe no grafo atual.')
    }
  }

  if (algorithm.validate) {
    errors.push(...algorithm.validate(graph, options))
  }

  return { ok: errors.length === 0, errors }
}
