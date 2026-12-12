import type { SimpleEdge } from './simpleGraph'
import { makeSimpleEdge, simpleEdgeKey } from './simpleGraph'

/** Lista de adjacência simples usada internamente pelo teste de planaridade. */
export type Adjacency = Map<string, Set<string>>

export interface BiconnectedBlock {
  edges: SimpleEdge[]
  vertices: string[]
}

export interface BiconnectedComponentsResult {
  blocks: BiconnectedBlock[]
  articulationPoints: string[]
}

function sortedNodes(adj: Adjacency): string[] {
  return [...adj.keys()].sort()
}

function sortedNeighbors(adj: Adjacency, nodeId: string): string[] {
  return [...(adj.get(nodeId) ?? [])].sort()
}

/** Componentes conexas da lista de adjacência, em ordem determinística. */
export function connectedComponents(adj: Adjacency): string[][] {
  const visited = new Set<string>()
  const components: string[][] = []

  for (const start of sortedNodes(adj)) {
    if (visited.has(start)) continue
    const component: string[] = []
    const queue: string[] = [start]
    visited.add(start)

    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) continue
      component.push(current)
      for (const neighbor of sortedNeighbors(adj, current)) {
        if (visited.has(neighbor)) continue
        visited.add(neighbor)
        queue.push(neighbor)
      }
    }

    components.push(component.sort())
  }

  return components
}

interface DfsFrame {
  node: string
  neighbors: string[]
  index: number
}

/**
 * Blocos biconexos e pontos de articulação via Tarjan, implementado de forma
 * iterativa (sem recursão) para evitar estouro de pilha em grafos grandes.
 *
 * A pilha de arestas guarda as arestas da árvore DFS e as arestas de retorno.
 * Quando `low[filho] >= disc[pai]`, as arestas até a aresta (pai, filho) formam
 * um bloco biconexo.
 */
export function biconnectedComponents(adj: Adjacency): BiconnectedComponentsResult {
  const disc = new Map<string, number>()
  const low = new Map<string, number>()
  const parent = new Map<string, string | null>()
  const articulation = new Set<string>()
  const edgeStack: SimpleEdge[] = []
  const rawBlocks: SimpleEdge[][] = []
  let time = 0

  for (const root of sortedNodes(adj)) {
    if (disc.has(root)) continue

    let rootChildren = 0
    disc.set(root, time)
    low.set(root, time)
    time += 1
    parent.set(root, null)

    const stack: DfsFrame[] = [{ node: root, neighbors: sortedNeighbors(adj, root), index: 0 }]

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]
      if (!frame) break

      if (frame.index < frame.neighbors.length) {
        const neighbor = frame.neighbors[frame.index]
        frame.index += 1
        if (neighbor === undefined) continue

        const parentOfNode = parent.get(frame.node)
        if (neighbor === parentOfNode) continue

        const neighborDisc = disc.get(neighbor)
        if (neighborDisc === undefined) {
          parent.set(neighbor, frame.node)
          edgeStack.push(makeSimpleEdge(frame.node, neighbor))
          if (frame.node === root) rootChildren += 1

          disc.set(neighbor, time)
          low.set(neighbor, time)
          time += 1
          stack.push({ node: neighbor, neighbors: sortedNeighbors(adj, neighbor), index: 0 })
          continue
        }

        // Aresta de retorno para um ancestral: empilha e atualiza o low.
        const currentDisc = disc.get(frame.node) ?? 0
        if (neighborDisc < currentDisc) {
          edgeStack.push(makeSimpleEdge(frame.node, neighbor))
          low.set(frame.node, Math.min(low.get(frame.node) ?? 0, neighborDisc))
        }
        continue
      }

      // Finaliza o nó atual.
      stack.pop()
      const parentId = parent.get(frame.node)
      if (parentId === undefined || parentId === null) {
        if (rootChildren > 1) articulation.add(root)
        continue
      }

      low.set(parentId, Math.min(low.get(parentId) ?? 0, low.get(frame.node) ?? 0))

      if ((low.get(frame.node) ?? 0) >= (disc.get(parentId) ?? 0)) {
        if (parentId !== root) articulation.add(parentId)

        const treeEdgeKey = simpleEdgeKey(parentId, frame.node)
        const blockEdges: SimpleEdge[] = []
        while (edgeStack.length > 0) {
          const edge = edgeStack.pop()
          if (!edge) break
          blockEdges.push(edge)
          if (simpleEdgeKey(edge[0], edge[1]) === treeEdgeKey) break
        }
        if (blockEdges.length > 0) rawBlocks.push(blockEdges)
      }
    }
  }

  const minVertex = (edges: SimpleEdge[]): string =>
    edges.flatMap((edge) => [edge[0], edge[1]]).sort()[0] ?? ''

  rawBlocks.sort((a, b) => {
    const byVertex = minVertex(a).localeCompare(minVertex(b))
    return byVertex !== 0 ? byVertex : b.length - a.length
  })

  const blocks: BiconnectedBlock[] = rawBlocks.map((edges) => {
    const sortedEdges = [...edges].sort((a, b) =>
      simpleEdgeKey(a[0], a[1]).localeCompare(simpleEdgeKey(b[0], b[1])),
    )
    const vertices = [...new Set(sortedEdges.flatMap((edge) => [edge[0], edge[1]]))].sort()
    return { edges: sortedEdges, vertices }
  })

  return {
    blocks,
    articulationPoints: [...articulation].sort(),
  }
}
