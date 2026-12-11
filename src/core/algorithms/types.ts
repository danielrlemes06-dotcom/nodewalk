import type { AlgorithmStep, Graph } from '../types'

/** Requisitos que o grafo/opções devem atender para executar o algoritmo. */
export interface AlgorithmRequirements {
  directed?: boolean
  weighted?: boolean
  startNode?: boolean
}

/** Opções de execução passadas ao algoritmo. */
export interface AlgorithmRunOptions {
  startNode?: string
}

/**
 * Definição de um algoritmo disponível no Nodewalk.
 * - run: função pura (grafo + opções) => lista de passos de animação.
 */
export interface AlgorithmDefinition {
  id: string
  /** Nome exibido na interface. */
  name: string
  /** Descrição curta (uma frase). */
  description: string
  requires: AlgorithmRequirements
  run: (graph: Graph, options: AlgorithmRunOptions) => AlgorithmStep[]
}
