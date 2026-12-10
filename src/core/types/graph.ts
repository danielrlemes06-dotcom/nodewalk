/**
 * Representa um nó (vértice) do grafo.
 * - id: identificador único do nó (usado para referenciar em arestas/algoritmos).
 * - x, y: posição do nó no plano, em pixels (para desenhar no canvas/SVG).
 * - label: texto exibido para o usuário (ex.: "A", "1", "Início").
 */
export interface GraphNode {
  id: string
  x: number
  y: number
  label: string
}

/**
 * Representa uma aresta (ligação) entre dois nós.
 * - id: identificador único da aresta.
 * - source: id do nó de origem.
 * - target: id do nó de destino.
 * - weight: peso/custo da aresta (opcional; usado em grafos ponderados como Dijkstra/Prim/Kruskal).
 */
export interface GraphEdge {
  id: string
  source: string
  target: string
  weight?: number
}

/**
 * Representa um grafo completo.
 * - nodes: lista de nós.
 * - edges: lista de arestas.
 * - directed: indica se as arestas têm direção (source -> target).
 * - weighted: indica se as arestas possuem peso relevante para os algoritmos.
 */
export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
  directed: boolean
  weighted: boolean
}

/**
 * Dados mínimos para criar um novo nó.
 * O id é gerado pelas funções utilitárias para evitar colisões.
 */
export type NewGraphNode = Omit<GraphNode, 'id'>

/**
 * Dados mínimos para criar uma nova aresta.
 * O id é gerado pelas funções utilitárias para evitar colisões.
 */
export type NewGraphEdge = Omit<GraphEdge, 'id'>
