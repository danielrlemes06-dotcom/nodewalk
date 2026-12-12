import type { Graph, GraphEdge, GraphNode } from '../types'

export const GRAPH_FILE_VERSION = 1

export interface GraphFile {
  version: typeof GRAPH_FILE_VERSION
  directed: boolean
  weighted: boolean
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export type GraphParseResult =
  | { ok: true; graph: Graph }
  | { ok: false; errors: string[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Serializa o grafo no formato versionado usado por exportação/importação. */
export function toGraphFile(graph: Graph): GraphFile {
  return {
    version: GRAPH_FILE_VERSION,
    directed: graph.directed,
    weighted: graph.weighted,
    nodes: graph.nodes.map((node) => ({ ...node })),
    edges: graph.edges.map((edge) => ({ ...edge })),
  }
}

export function serializeGraphFile(graph: Graph): string {
  return JSON.stringify(toGraphFile(graph), null, 2)
}

function readNodes(value: unknown, errors: string[]): GraphNode[] | null {
  if (!Array.isArray(value)) {
    errors.push('O campo "nodes" deve ser uma lista de nós.')
    return null
  }

  const nodes: GraphNode[] = []
  const nodeIds = new Set<string>()

  value.forEach((item, index) => {
    if (!isRecord(item)) {
      errors.push(`O nó na posição ${index + 1} não é um objeto válido.`)
      return
    }

    const id = item.id
    const label = item.label
    const x = item.x
    const y = item.y

    if (typeof id !== 'string' || id.trim() === '') {
      errors.push(`O nó na posição ${index + 1} precisa ter um "id" não vazio.`)
      return
    }
    if (nodeIds.has(id)) {
      errors.push(`Há mais de um nó com o id "${id}".`)
      return
    }
    if (typeof label !== 'string' || label.trim() === '') {
      errors.push(`O nó "${id}" precisa ter um "label" não vazio.`)
      return
    }
    if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
      errors.push(`O nó "${id}" precisa ter coordenadas numéricas válidas em "x" e "y".`)
      return
    }

    nodeIds.add(id)
    nodes.push({ id, label, x, y })
  })

  return nodes
}

function readEdges(
  value: unknown,
  nodes: GraphNode[],
  weighted: boolean,
  errors: string[],
): GraphEdge[] | null {
  if (!Array.isArray(value)) {
    errors.push('O campo "edges" deve ser uma lista de arestas.')
    return null
  }

  const nodeIds = new Set(nodes.map((node) => node.id))
  const edgeIds = new Set<string>()
  const edges: GraphEdge[] = []

  value.forEach((item, index) => {
    if (!isRecord(item)) {
      errors.push(`A aresta na posição ${index + 1} não é um objeto válido.`)
      return
    }

    const id = item.id
    const source = item.source
    const target = item.target
    const weight = item.weight

    if (typeof id !== 'string' || id.trim() === '') {
      errors.push(`A aresta na posição ${index + 1} precisa ter um "id" não vazio.`)
      return
    }
    if (edgeIds.has(id)) {
      errors.push(`Há mais de uma aresta com o id "${id}".`)
      return
    }
    if (typeof source !== 'string' || !nodeIds.has(source)) {
      errors.push(`A aresta "${id}" aponta para um nó de origem inexistente.`)
      return
    }
    if (typeof target !== 'string' || !nodeIds.has(target)) {
      errors.push(`A aresta "${id}" aponta para um nó de destino inexistente.`)
      return
    }
    if (weight !== undefined && !isFiniteNumber(weight)) {
      errors.push(`A aresta "${id}" tem um peso inválido; use um número finito.`)
      return
    }
    if (weighted && weight === undefined) {
      errors.push(`A aresta "${id}" precisa de um peso numérico porque o grafo é ponderado.`)
      return
    }

    edgeIds.add(id)
    edges.push(weight === undefined ? { id, source, target } : { id, source, target, weight })
  })

  return edges
}

/** Valida um objeto desconhecido e devolve um grafo seguro ou uma lista de erros em português. */
export function parseGraphFile(value: unknown): GraphParseResult {
  if (!isRecord(value)) {
    return { ok: false, errors: ['O arquivo deve conter um objeto JSON.'] }
  }

  const errors: string[] = []

  if (value.version !== GRAPH_FILE_VERSION) {
    errors.push(
      `Versão do formato inválida. Este aplicativo aceita a versão ${GRAPH_FILE_VERSION}.`,
    )
  }

  if (typeof value.directed !== 'boolean') {
    errors.push('O campo "directed" precisa ser verdadeiro ou falso.')
  }
  if (typeof value.weighted !== 'boolean') {
    errors.push('O campo "weighted" precisa ser verdadeiro ou falso.')
  }

  const nodes = readNodes(value.nodes, errors)
  const weighted = value.weighted === true
  const edges = nodes ? readEdges(value.edges, nodes, weighted, errors) : null

  if (errors.length > 0 || !nodes || !edges) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    graph: {
      directed: value.directed === true,
      weighted,
      nodes,
      edges,
    },
  }
}

export function parseGraphFileText(text: string): GraphParseResult {
  let value: unknown
  try {
    value = JSON.parse(text) as unknown
  } catch {
    return {
      ok: false,
      errors: ['O arquivo não é um JSON válido. Verifique se o conteúdo foi corrompido.'],
    }
  }
  return parseGraphFile(value)
}
