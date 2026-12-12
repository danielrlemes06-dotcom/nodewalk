import type { AlgorithmStep, Graph } from '../types'

/** Requisitos que o grafo/opções devem atender para executar o algoritmo. */
export interface AlgorithmRequirements {
  directed?: boolean
  weighted?: boolean
  startNode?: boolean
  /** Quando verdadeiro, a UI permite escolher um nó destino opcional. */
  targetNode?: boolean
}

/** Opções de execução passadas ao algoritmo. */
export interface AlgorithmRunOptions {
  startNode?: string
  /** Destino opcional (ex.: caminho mínimo até ele). */
  targetNode?: string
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
  /** Explicação em 2 a 3 frases sobre o que o algoritmo faz e quando usar. */
  summary: string
  /** Complexidade assintótica em notação Big-O, exibida na aba "Sobre". */
  complexity: string
  /** Linhas do pseudocódigo; `AlgorithmStep.line` é 1-based e aponta para elas. */
  pseudocode: string[]
  requires: AlgorithmRequirements
  /** Validações específicas do algoritmo (mensagens amigáveis para a UI). */
  validate?: (graph: Graph, options: AlgorithmRunOptions) => string[]
  run: (graph: Graph, options: AlgorithmRunOptions) => AlgorithmStep[]
}
