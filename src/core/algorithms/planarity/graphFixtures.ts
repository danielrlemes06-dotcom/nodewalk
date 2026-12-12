import type { Graph } from '../../types'

export type Pair = [string, string]

export interface GraphOptions {
  directed?: boolean
  weighted?: boolean
}

/** Cria um grafo com ids de aresta estáveis (`e1`, `e2`, ...). */
export function makeGraph(nodes: string[], edges: Pair[], options: GraphOptions = {}): Graph {
  return {
    nodes: nodes.map((id, index) => ({ id, x: index * 40, y: index * 40, label: id })),
    edges: edges.map(([source, target], index) => ({
      id: `e${index + 1}`,
      source,
      target,
    })),
    directed: options.directed ?? false,
    weighted: options.weighted ?? false,
  }
}

export function completeGraph(nodes: string[]): Graph {
  const edges: Pair[] = []
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i]
      const b = nodes[j]
      if (a !== undefined && b !== undefined) edges.push([a, b])
    }
  }
  return makeGraph(nodes, edges)
}

export function completeBipartite(left: string[], right: string[]): Graph {
  const edges: Pair[] = []
  for (const a of left) {
    for (const b of right) edges.push([a, b])
  }
  return makeGraph([...left, ...right], edges)
}

export function cycleGraph(nodes: string[]): Graph {
  const edges: Pair[] = nodes.map((node, index) => {
    const next = nodes[(index + 1) % nodes.length] ?? node
    return [node, next]
  })
  return makeGraph(nodes, edges)
}

export function pathGraph(nodes: string[]): Graph {
  const edges: Pair[] = []
  for (let index = 0; index + 1 < nodes.length; index += 1) {
    const a = nodes[index]
    const b = nodes[index + 1]
    if (a !== undefined && b !== undefined) edges.push([a, b])
  }
  return makeGraph(nodes, edges)
}

/** Roda com os vértices do aro e um centro ligado a todos. */
export function wheelGraph(rim: string[], center: string): Graph {
  const base = cycleGraph(rim)
  const spokes: Pair[] = rim.map((node) => [center, node])
  return makeGraph(
    [...rim, center],
    [...base.edges.map((edge) => [edge.source, edge.target] as Pair), ...spokes],
  )
}

/** Cubo Q3: vértices binários de 3 bits, arestas entre vértices que diferem em 1 bit. */
export function cubeGraph(): Graph {
  const nodes: string[] = []
  for (let value = 0; value < 8; value += 1) {
    nodes.push(value.toString(2).padStart(3, '0'))
  }
  const edges: Pair[] = []
  for (const node of nodes) {
    for (let bit = 0; bit < 3; bit += 1) {
      const flipped = Number.parseInt(node, 2) ^ (1 << bit)
      const target = flipped.toString(2).padStart(3, '0')
      if (node < target) edges.push([node, target])
    }
  }
  return makeGraph(nodes, edges)
}

/** Octaedro: seis vértices aos pares antípodas; arestas entre não antípodas. */
export function octahedronGraph(): Graph {
  const pairs: Pair[] = [
    ['x+', 'x-'],
    ['y+', 'y-'],
    ['z+', 'z-'],
  ]
  const nodes = pairs.flat()
  const antipode = new Map<string, string>()
  for (const [a, b] of pairs) {
    antipode.set(a, b)
    antipode.set(b, a)
  }
  const edges: Pair[] = []
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i]
      const b = nodes[j]
      if (a === undefined || b === undefined) continue
      if (antipode.get(a) === b) continue
      edges.push([a, b])
    }
  }
  return makeGraph(nodes, edges)
}

/** Grafo de Petersen: pentágono externo, estrela interna e raios. */
export function petersenGraph(): Graph {
  const outer = [0, 1, 2, 3, 4].map((index) => `o${index}`)
  const inner = [0, 1, 2, 3, 4].map((index) => `i${index}`)
  const edges: Pair[] = []

  for (let index = 0; index < 5; index += 1) {
    const next = (index + 1) % 5
    const oA = outer[index]
    const oB = outer[next]
    if (oA !== undefined && oB !== undefined) edges.push([oA, oB])

    const iA = inner[index]
    const iB = inner[(index + 2) % 5]
    if (iA !== undefined && iB !== undefined) edges.push([iA, iB])

    const o = outer[index]
    const i = inner[index]
    if (o !== undefined && i !== undefined) edges.push([o, i])
  }

  return makeGraph([...outer, ...inner], edges)
}

/** Substitui a aresta `edgeId` por um caminho de duas arestas passando por `newId`. */
export function subdivide(graph: Graph, edgeId: string, newId: string): Graph {
  const edge = graph.edges.find((candidate) => candidate.id === edgeId)
  if (!edge) throw new Error(`Aresta ${edgeId} não encontrada`)

  return {
    ...graph,
    nodes: [...graph.nodes, { id: newId, x: 0, y: 0, label: newId }],
    edges: [
      ...graph.edges.filter((candidate) => candidate.id !== edgeId),
      { id: `${edgeId}-a`, source: edge.source, target: newId },
      { id: `${edgeId}-b`, source: newId, target: edge.target },
    ],
  }
}
