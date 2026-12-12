import type { Adjacency } from './blocks'

/** Resultado de uma verificação rápida. `applies` indica que a condição decidiu algo. */
export interface QuickCheckResult {
  applies: boolean
  reason: string
}

/** Verificação trivial: n ≤ 4 ou m < 9 garante planaridade. */
export function trivialPlanarCheck(n: number, m: number): QuickCheckResult {
  if (n <= 4) {
    return {
      applies: true,
      reason: `n = ${n} ≤ 4: todo grafo simples com até 4 vértices é planar.`,
    }
  }
  if (m < 9) {
    return {
      applies: true,
      reason: `m = ${m} < 9: um grafo não planar precisa de pelo menos 9 arestas (K5 ou K3,3 subdividido).`,
    }
  }
  return {
    applies: false,
    reason: `n = ${n} ≥ 5 e m = ${m} ≥ 9: a verificação trivial não decide.`,
  }
}

/** Desigualdade de Euler: m > 3n − 6 prova não planaridade para n ≥ 3. */
export function eulerNonPlanarCheck(n: number, m: number): QuickCheckResult {
  const bound = 3 * n - 6
  if (n >= 3 && m > bound) {
    return {
      applies: true,
      reason: `m = ${m} > 3·${n} − 6 = ${bound}, logo não é planar (desigualdade de Euler).`,
    }
  }
  return {
    applies: false,
    reason: `m = ${m} ≤ 3·${n} − 6 = ${bound}: a desigualdade de Euler não decide.`,
  }
}

/** Para grafos bipartidos: m > 2n − 4 prova não planaridade. */
export function bipartiteNonPlanarCheck(
  n: number,
  m: number,
  bipartite: boolean,
): QuickCheckResult {
  const bound = 2 * n - 4
  if (bipartite && n >= 3 && m > bound) {
    return {
      applies: true,
      reason: `Grafo bipartido com m = ${m} > 2·${n} − 4 = ${bound}, logo não é planar.`,
    }
  }
  if (!bipartite) {
    return {
      applies: false,
      reason: 'O grafo não é bipartido: a cota para bipartidos não se aplica.',
    }
  }
  return {
    applies: false,
    reason: `Grafo bipartido com m = ${m} ≤ 2·${n} − 4 = ${bound}: a cota não decide.`,
  }
}

/** Testa bipartição por coloração BFS (iterativa). */
export function isBipartite(adj: Adjacency): boolean {
  const color = new Map<string, 0 | 1>()

  for (const start of [...adj.keys()].sort()) {
    if (color.has(start)) continue
    color.set(start, 0)
    const queue: string[] = [start]

    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) continue
      const currentColor = color.get(current) ?? 0
      const neighbors = [...(adj.get(current) ?? [])].sort()

      for (const neighbor of neighbors) {
        const neighborColor = color.get(neighbor)
        if (neighborColor === undefined) {
          color.set(neighbor, currentColor === 0 ? 1 : 0)
          queue.push(neighbor)
        } else if (neighborColor === currentColor) {
          return false
        }
      }
    }
  }

  return true
}

/** Conta arestas de uma lista de adjacência simples. */
export function countEdges(adj: Adjacency): number {
  let count = 0
  for (const [nodeId, neighbors] of adj) {
    for (const neighbor of neighbors) {
      if (nodeId < neighbor) count += 1
    }
  }
  return count
}

export type QuickCheckVerdict = 'planar' | 'nonplanar' | 'unknown'

export interface QuickCheckOutcome {
  verdict: QuickCheckVerdict
  reason: string
  kind: 'trivial' | 'euler' | 'bipartite' | 'none'
}

/**
 * Aplica as verificações rápidas em ordem. Uma verificação só decide
 * planaridade quando `applies` é verdadeiro; caso contrário, é inconclusiva.
 */
export function evaluateQuickChecks(adj: Adjacency): QuickCheckOutcome {
  const n = adj.size
  const m = countEdges(adj)

  const trivial = trivialPlanarCheck(n, m)
  if (trivial.applies) {
    return { verdict: 'planar', reason: trivial.reason, kind: 'trivial' }
  }

  const euler = eulerNonPlanarCheck(n, m)
  if (euler.applies) {
    return { verdict: 'nonplanar', reason: euler.reason, kind: 'euler' }
  }

  const bipartite = bipartiteNonPlanarCheck(n, m, isBipartite(adj))
  if (bipartite.applies) {
    return { verdict: 'nonplanar', reason: bipartite.reason, kind: 'bipartite' }
  }

  return {
    verdict: 'unknown',
    reason: 'Nenhuma verificação rápida decidiu; será necessário aplicar o DMP.',
    kind: 'none',
  }
}
