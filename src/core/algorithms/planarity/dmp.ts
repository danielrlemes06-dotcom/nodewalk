import type { Adjacency } from './blocks'
import type { SimpleEdge } from './simpleGraph'
import { edgesOfAdjacency, simpleEdgeFromKey, simpleEdgeKey } from './simpleGraph'

export interface DmpFaceInfo {
  index: number
  boundary: string[]
}

export interface DmpFragmentInfo {
  index: number
  edgeKeys: string[]
  /** Vértices internos (ainda não embutidos). */
  vertices: string[]
  /** Vértices de contato (já embutidos). */
  contacts: string[]
  /** Índices das faces em que o fragmento pode ser desenhado. */
  admissibleFaces: number[]
}

export type DmpEvent =
  | { type: 'cycle'; cycle: string[]; faces: DmpFaceInfo[] }
  | { type: 'fragments'; fragments: DmpFragmentInfo[]; faces: DmpFaceInfo[] }
  | { type: 'admissible'; fragment: DmpFragmentInfo; faces: DmpFaceInfo[] }
  | { type: 'chosen'; fragment: DmpFragmentInfo; face: DmpFaceInfo }
  | {
      type: 'embedded'
      fragment: DmpFragmentInfo
      face: DmpFaceInfo
      path: string[]
      facesAfter: DmpFaceInfo[]
    }
  | { type: 'failure'; reason: string; fragment?: DmpFragmentInfo }
  | { type: 'planar'; faces: DmpFaceInfo[] }

interface Fragment {
  index: number
  edges: SimpleEdge[]
  edgeKeys: string[]
  vertices: string[]
  contacts: string[]
  admissibleFaces: number[]
}

function sortedNeighbors(adj: Adjacency, nodeId: string): string[] {
  return [...(adj.get(nodeId) ?? [])].sort()
}

function facesInfo(faces: string[][]): DmpFaceInfo[] {
  return faces.map((boundary, index) => ({ index, boundary: [...boundary] }))
}

function faceInfo(index: number, boundary: string[]): DmpFaceInfo {
  return { index, boundary: [...boundary] }
}

function fragmentInfo(fragment: Fragment): DmpFragmentInfo {
  return {
    index: fragment.index,
    edgeKeys: [...fragment.edgeKeys],
    vertices: [...fragment.vertices],
    contacts: [...fragment.contacts],
    admissibleFaces: [...fragment.admissibleFaces],
  }
}

/**
 * Encontra um ciclo qualquer por DFS iterativa, usando a primeira aresta de
 * retorno encontrada. Retorna os vértices do ciclo na ordem em que aparecem.
 */
function findCycle(adj: Adjacency): string[] | null {
  const disc = new Map<string, number>()
  const parent = new Map<string, string | null>()
  let time = 0

  for (const root of [...adj.keys()].sort()) {
    if (disc.has(root)) continue
    disc.set(root, time)
    parent.set(root, null)
    time += 1

    const stack: Array<{ node: string; neighbors: string[]; index: number }> = [
      { node: root, neighbors: sortedNeighbors(adj, root), index: 0 },
    ]

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]
      if (!frame) break

      if (frame.index < frame.neighbors.length) {
        const neighbor = frame.neighbors[frame.index]
        frame.index += 1
        if (neighbor === undefined) continue
        if (neighbor === parent.get(frame.node)) continue

        const neighborDisc = disc.get(neighbor)
        if (neighborDisc === undefined) {
          parent.set(neighbor, frame.node)
          disc.set(neighbor, time)
          time += 1
          stack.push({ node: neighbor, neighbors: sortedNeighbors(adj, neighbor), index: 0 })
          continue
        }

        // Aresta de retorno para um ancestral: reconstrói o caminho na árvore.
        const currentDisc = disc.get(frame.node) ?? 0
        if (neighborDisc < currentDisc) {
          const cycle: string[] = []
          let current: string | null | undefined = frame.node
          while (current !== undefined && current !== null && current !== neighbor) {
            cycle.push(current)
            current = parent.get(current)
          }
          if (current === neighbor) {
            cycle.push(neighbor)
            cycle.reverse()
            return cycle
          }
        }
        continue
      }

      stack.pop()
    }
  }

  return null
}

/**
 * Fragmentos (pontes) de G em relação ao subgrafo embutido H:
 * - componentes de G − V(H), junto com as arestas de ligação a H;
 * - arestas não embutidas com os dois extremos em H.
 */
function computeFragments(
  adj: Adjacency,
  embeddedVertices: Set<string>,
  embeddedEdges: Set<string>,
): Fragment[] {
  const fragments: Fragment[] = []
  const visited = new Set<string>()

  for (const start of [...adj.keys()].sort()) {
    if (embeddedVertices.has(start) || visited.has(start)) continue

    const component: string[] = []
    const queue: string[] = [start]
    visited.add(start)
    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) continue
      component.push(current)
      for (const neighbor of sortedNeighbors(adj, current)) {
        if (embeddedVertices.has(neighbor) || visited.has(neighbor)) continue
        visited.add(neighbor)
        queue.push(neighbor)
      }
    }

    const edgeKeys = new Set<string>()
    const contacts = new Set<string>()
    for (const vertex of component) {
      for (const neighbor of sortedNeighbors(adj, vertex)) {
        const key = simpleEdgeKey(vertex, neighbor)
        edgeKeys.add(key)
        if (embeddedVertices.has(neighbor)) contacts.add(neighbor)
      }
    }

    if (contacts.size > 0) {
      const keys = [...edgeKeys].sort()
      fragments.push({
        index: fragments.length,
        edges: keys.map(simpleEdgeFromKey),
        edgeKeys: keys,
        vertices: [...component].sort(),
        contacts: [...contacts].sort(),
        admissibleFaces: [],
      })
    }
  }

  // Arestas cujos dois extremos já estão embutidos, mas que ainda não foram usadas.
  for (const u of [...embeddedVertices].sort()) {
    for (const v of sortedNeighbors(adj, u)) {
      if (!embeddedVertices.has(v) || u >= v) continue
      const key = simpleEdgeKey(u, v)
      if (embeddedEdges.has(key)) continue
      fragments.push({
        index: fragments.length,
        edges: [[u, v]],
        edgeKeys: [key],
        vertices: [],
        contacts: [u, v],
        admissibleFaces: [],
      })
    }
  }

  fragments.sort((a, b) => (a.edgeKeys[0] ?? '').localeCompare(b.edgeKeys[0] ?? ''))
  return fragments.map((fragment, index) => ({ ...fragment, index }))
}

/** Caminho simples entre dois contatos, sem outros contatos no interior. */
function findChain(fragment: Fragment): string[] | null {
  const contacts = new Set(fragment.contacts)
  const fragmentAdj = new Map<string, Set<string>>()
  for (const edge of fragment.edges) {
    const [a, b] = edge
    if (!fragmentAdj.has(a)) fragmentAdj.set(a, new Set())
    if (!fragmentAdj.has(b)) fragmentAdj.set(b, new Set())
    fragmentAdj.get(a)?.add(b)
    fragmentAdj.get(b)?.add(a)
  }

  for (const start of fragment.contacts) {
    const parent = new Map<string, string | null>()
    parent.set(start, null)
    const queue: string[] = [start]

    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) continue

      if (current !== start && contacts.has(current)) {
        const path: string[] = []
        let cursor: string | null | undefined = current
        while (cursor !== undefined && cursor !== null) {
          path.push(cursor)
          cursor = parent.get(cursor)
        }
        path.reverse()
        return path
      }

      for (const neighbor of [...(fragmentAdj.get(current) ?? [])].sort()) {
        if (parent.has(neighbor)) continue
        parent.set(neighbor, current)
        queue.push(neighbor)
        // Não expande a partir de outro contato: ele deve ser o fim do caminho.
        if (contacts.has(neighbor)) continue
      }
    }
  }

  return null
}

function faceContainsAll(face: string[], contacts: string[]): boolean {
  const vertices = new Set(face)
  return contacts.every((contact) => vertices.has(contact))
}

/**
 * Divide uma face ao embutir um caminho entre dois vértices do seu contorno.
 * A face é um ciclo simples; o caminho tem vértices internos novos.
 */
function splitFace(face: string[], path: string[]): [string[], string[]] {
  const first = path[0]
  const last = path[path.length - 1]
  if (first === undefined || last === undefined) return [[...face], [...face]]

  const firstIndex = face.indexOf(first)
  const lastIndex = face.indexOf(last)
  if (firstIndex === -1 || lastIndex === -1) return [[...face], [...face]]

  const arcA: string[] = []
  let index = firstIndex
  while (true) {
    const vertex = face[index]
    if (vertex !== undefined) arcA.push(vertex)
    if (index === lastIndex) break
    index = (index + 1) % face.length
  }

  const arcB: string[] = []
  index = lastIndex
  while (true) {
    const vertex = face[index]
    if (vertex !== undefined) arcB.push(vertex)
    if (index === firstIndex) break
    index = (index + 1) % face.length
  }

  const internal = path.slice(1, -1)
  const faceA = [...arcA, ...[...internal].reverse()]
  const faceB = [...arcB, ...internal]
  return [faceA, faceB]
}

/**
 * Teste de planaridade de Demoucron–Malgrange–Pertuiset para um bloco biconexo.
 *
 * A cada iteração os fragmentos são recalculados em relação ao subgrafo já
 * embutido. Um fragmento só pode ser desenhado em uma face que contenha todos
 * os seus contatos; se nenhuma face serve, o bloco é não planar. Escolhe-se,
 * por preferência, um fragmento com uma única face admissível e embute-se um
 * caminho entre dois contatos, dividindo a face em duas.
 */
export function isBlockPlanar(blockAdj: Adjacency, onStep?: (event: DmpEvent) => void): boolean {
  const nodeCount = blockAdj.size
  const allEdges = edgesOfAdjacency(blockAdj)

  if (nodeCount <= 2 || allEdges.length === 0) {
    onStep?.({ type: 'planar', faces: [] })
    return true
  }

  const cycle = findCycle(blockAdj)
  if (!cycle) {
    onStep?.({ type: 'planar', faces: [] })
    return true
  }

  // Face "dupla" inicial: interior e exterior com o mesmo ciclo.
  const faces: string[][] = [cycle.slice(), [...cycle].reverse()]
  const embeddedVertices = new Set(cycle)
  const embeddedEdges = new Set<string>()
  for (let index = 0; index < cycle.length; index += 1) {
    const a = cycle[index]
    const b = cycle[(index + 1) % cycle.length]
    if (a !== undefined && b !== undefined) embeddedEdges.add(simpleEdgeKey(a, b))
  }

  onStep?.({ type: 'cycle', cycle: [...cycle], faces: facesInfo(faces) })

  const guardLimit = allEdges.length + nodeCount + 10
  let guard = 0

  while (embeddedEdges.size < allEdges.length) {
    guard += 1
    if (guard > guardLimit) {
      onStep?.({ type: 'failure', reason: 'Limite interno de iterações do DMP excedido.' })
      return false
    }

    const fragments = computeFragments(blockAdj, embeddedVertices, embeddedEdges)
    if (fragments.length === 0) {
      onStep?.({
        type: 'failure',
        reason: 'Nenhum fragmento encontrado, mas a árvore ainda não está completa.',
      })
      return false
    }

    for (const fragment of fragments) {
      fragment.admissibleFaces = []
      faces.forEach((face, index) => {
        if (faceContainsAll(face, fragment.contacts)) fragment.admissibleFaces.push(index)
      })
    }

    onStep?.({
      type: 'fragments',
      fragments: fragments.map(fragmentInfo),
      faces: facesInfo(faces),
    })

    for (const fragment of fragments) {
      onStep?.({
        type: 'admissible',
        fragment: fragmentInfo(fragment),
        faces: fragment.admissibleFaces
          .map((index) => {
            const boundary = faces[index]
            return boundary ? faceInfo(index, boundary) : null
          })
          .filter((face): face is DmpFaceInfo => face !== null),
      })
    }

    const failing = fragments.find((fragment) => fragment.admissibleFaces.length === 0)
    if (failing) {
      onStep?.({
        type: 'failure',
        reason: `O fragmento com contatos {${failing.contacts.join(', ')}} não cabe em nenhuma face.`,
        fragment: fragmentInfo(failing),
      })
      return false
    }

    const chosen =
      fragments.find((fragment) => fragment.admissibleFaces.length === 1) ?? fragments[0]
    if (!chosen) {
      onStep?.({ type: 'failure', reason: 'Nenhum fragmento pôde ser escolhido.' })
      return false
    }

    const faceIndex = chosen.admissibleFaces[0]
    const face = faceIndex === undefined ? undefined : faces[faceIndex]
    if (faceIndex === undefined || !face) {
      onStep?.({ type: 'failure', reason: 'Fragmento escolhido sem face admissível.' })
      return false
    }

    const path = findChain(chosen)
    if (!path || path.length < 2) {
      onStep?.({
        type: 'failure',
        reason: 'Não foi possível encontrar um caminho entre os contatos do fragmento.',
        fragment: fragmentInfo(chosen),
      })
      return false
    }

    onStep?.({
      type: 'chosen',
      fragment: fragmentInfo(chosen),
      face: faceInfo(faceIndex, face),
    })

    const [faceA, faceB] = splitFace(face, path)
    faces.splice(faceIndex, 1, faceA, faceB)

    for (let index = 0; index < path.length - 1; index += 1) {
      const a = path[index]
      const b = path[index + 1]
      if (a !== undefined && b !== undefined) embeddedEdges.add(simpleEdgeKey(a, b))
    }
    for (const vertex of path.slice(1, -1)) embeddedVertices.add(vertex)

    onStep?.({
      type: 'embedded',
      fragment: fragmentInfo(chosen),
      face: faceInfo(faceIndex, face),
      path: [...path],
      facesAfter: facesInfo(faces),
    })
  }

  onStep?.({ type: 'planar', faces: facesInfo(faces) })
  return true
}
