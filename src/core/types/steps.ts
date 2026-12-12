/**
 * Tipos de passo de animação emitidos pelos algoritmos.
 * Cada passo é um "retrato" completo do estado visual naquele momento:
 * a UI pode voltar/avançar apenas trocando o índice, sem desfazer ações.
 */
export type AlgorithmStepType =
  | 'visit'
  | 'enqueue'
  | 'dequeue'
  | 'push'
  | 'pop'
  | 'relax'
  | 'select-edge'
  | 'reject-edge'
  | 'path'
  | 'done'

/** Estado visual possível de um nó durante a animação. */
export type NodeVisualState = 'default' | 'queued' | 'active' | 'visited' | 'done'

/** Estado visual possível de uma aresta durante a animação. */
export type EdgeVisualState = 'default' | 'queued' | 'active' | 'selected' | 'rejected' | 'path'

/**
 * Item de fila de prioridade exibido na UI (par nó, distância).
 * Usado por algoritmos como Dijkstra.
 */
export interface PriorityQueueStepEntry {
  nodeId: string
  distance: number
}

/** Item de fila de prioridade de arestas (usado por Prim e Kruskal). */
export interface EdgeQueueStepEntry {
  edgeId: string
  source: string
  target: string
  weight: number
  sourceLabel?: string
  targetLabel?: string
}

/** Item de fila: id simples (BFS), par nó/distância ou aresta com peso. */
export type QueueEntry = string | PriorityQueueStepEntry | EdgeQueueStepEntry

/** Como a fila do passo deve ser exibida na UI. */
export type StepQueueKind = 'simple' | 'priority-nodes' | 'priority-edges'

/** Aresta que faz parte da árvore geradora, usada no resumo final. */
export interface TreeEdgeSummary {
  edgeId: string
  source: string
  target: string
  weight: number
  sourceLabel?: string
  targetLabel?: string
}

/**
 * Estruturas auxiliares expostas pelo algoritmo no momento do passo.
 * Útil para mostrar fila/pilha/distâncias na UI.
 */
export interface AlgorithmStepStructures {
  queue?: QueueEntry[]
  /** Dica de renderização da fila (simples, prioridade de nós ou de arestas). */
  queueKind?: StepQueueKind
  stack?: string[]
  distances?: Record<string, number>
  /** Espaço para dados extras específicos de um algoritmo. */
  extra?: Record<string, unknown>
}

/**
 * Um passo de animação.
 * - nodeStates/edgeStates: snapshot completo do estado visual (mapeia id -> estado).
 * - structures: snapshot das estruturas auxiliares relevantes.
 * - message: explicação curta em português para o usuário.
 * - line: linha do pseudocódigo associada (usada no dia 8).
 */
export interface AlgorithmStep {
  type: AlgorithmStepType
  nodeStates: Record<string, NodeVisualState>
  edgeStates: Record<string, EdgeVisualState>
  structures?: AlgorithmStepStructures
  message: string
  line?: number
}
