/**
 * Tipos de passos comuns aos algoritmos de grafo.
 * A lista é genérica para cobrir BFS, DFS, Dijkstra, Prim, Kruskal e teste de planaridade.
 * Algoritmos específicos podem usar os valores genéricos (visit-node, highlight-edge, etc.)
 * ou os mais específicos quando fizer sentido.
 */
export type AlgorithmStepType =
  | 'start' // início da execução
  | 'visit-node' // nó foi visitado/descoberto
  | 'explore-edge' // aresta está sendo analisada
  | 'select-edge' // aresta foi escolhida (ex.: MST)
  | 'reject-edge' // aresta foi rejeitada (ex.: formaria ciclo)
  | 'update-distance' // distância/estimativa de um nó foi atualizada
  | 'enqueue' // nó entrou na fila (BFS)
  | 'dequeue' // nó saiu da fila (BFS)
  | 'push' // nó entrou na pilha (DFS)
  | 'pop' // nó saiu da pilha (DFS)
  | 'path' // nó/aresta faz parte de um caminho/resultado parcial
  | 'finish' // execução terminou

/**
 * Estado auxiliar capturado em um passo de animação.
 * Cada algoritmo preenche apenas o que for relevante.
 * As estruturas usam formatos simples (serializáveis) para facilitar exibição na UI.
 */
export interface AlgorithmStepState {
  /** Fila de ids de nós (útil para BFS). */
  queue?: string[]
  /** Pilha de ids de nós (útil para DFS). */
  stack?: string[]
  /** Conjunto/lista de ids de nós já visitados. */
  visited?: string[]
  /** Nó atualmente em processamento. */
  currentNodeId?: string | null
  /** Distâncias acumuladas por nó (útil para Dijkstra/BFS em grafos não ponderados). */
  distances?: Record<string, number>
  /** Predecessor de cada nó no caminho atual (útil para reconstruir caminhos). */
  previous?: Record<string, string | null>
  /** Arestas selecionadas até o momento (útil para Prim/Kruskal). */
  selectedEdgeIds?: string[]
  /** Componentes/conjuntos (útil para Kruskal/Union-Find). Chave: id do nó, valor: id do representante. */
  components?: Record<string, string>
  /** Indica se uma propriedade foi detectada (ex.: planaridade). */
  flag?: boolean
  /** Espaço para dados extras específicos de um algoritmo, sem quebrar a tipagem base. */
  extra?: Record<string, unknown>
}

/**
 * Descreve um único passo de animação de um algoritmo.
 * A UI pode reproduzir esses passos em sequência para mostrar o funcionamento do algoritmo.
 */
export interface AlgorithmStep {
  /** Identificador sequencial do passo (0, 1, 2, ...). */
  id: number
  /** Tipo do passo (visita, exploração de aresta, atualização de distância, etc.). */
  type: AlgorithmStepType
  /** Ids dos nós afetados neste passo (ex.: nó visitado, nós relaxados). */
  nodeIds: string[]
  /** Ids das arestas afetadas neste passo (ex.: aresta explorada/selecionada). */
  edgeIds: string[]
  /** "Foto" das estruturas auxiliares relevantes após/durante este passo. */
  state: AlgorithmStepState
  /** Mensagem curta em português explicando o que aconteceu neste passo. */
  description: string
}
