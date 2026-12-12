import { describe, expect, it } from 'vitest'
import type { Adjacency } from './blocks'
import {
  bipartiteNonPlanarCheck,
  countEdges,
  evaluateQuickChecks,
  eulerNonPlanarCheck,
  isBipartite,
  trivialPlanarCheck,
} from './quickChecks'

function adjacencyFrom(nodes: string[], edges: Array<[string, string]>): Adjacency {
  const adj = new Map<string, Set<string>>()
  for (const node of nodes) adj.set(node, new Set<string>())
  for (const [a, b] of edges) {
    adj.get(a)?.add(b)
    adj.get(b)?.add(a)
  }
  return adj
}

function completeGraph(nodes: string[]): Adjacency {
  const edges: Array<[string, string]> = []
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i]
      const b = nodes[j]
      if (a !== undefined && b !== undefined) edges.push([a, b])
    }
  }
  return adjacencyFrom(nodes, edges)
}

function completeBipartite(left: string[], right: string[]): Adjacency {
  const edges: Array<[string, string]> = []
  for (const a of left) {
    for (const b of right) edges.push([a, b])
  }
  return adjacencyFrom([...left, ...right], edges)
}

describe('quickChecks', () => {
  it('K5: Euler decide não planaridade', () => {
    const adj = completeGraph(['a', 'b', 'c', 'd', 'e'])
    expect(countEdges(adj)).toBe(10)
    expect(trivialPlanarCheck(5, 10).applies).toBe(false)
    expect(eulerNonPlanarCheck(5, 10).applies).toBe(true)
    expect(eulerNonPlanarCheck(5, 10).reason).toContain('10 > 3·5 − 6 = 9')

    const outcome = evaluateQuickChecks(adj)
    expect(outcome.verdict).toBe('nonplanar')
    expect(outcome.kind).toBe('euler')
  })

  it('K3,3: cota de bipartidos decide não planaridade', () => {
    const adj = completeBipartite(['a', 'b', 'c'], ['d', 'e', 'f'])
    expect(countEdges(adj)).toBe(9)
    expect(isBipartite(adj)).toBe(true)
    expect(eulerNonPlanarCheck(6, 9).applies).toBe(false)
    expect(bipartiteNonPlanarCheck(6, 9, true).applies).toBe(true)

    const outcome = evaluateQuickChecks(adj)
    expect(outcome.verdict).toBe('nonplanar')
    expect(outcome.kind).toBe('bipartite')
  })

  it('K4: verificação trivial decide planaridade', () => {
    const adj = completeGraph(['a', 'b', 'c', 'd'])
    expect(trivialPlanarCheck(4, 6).applies).toBe(true)
    expect(evaluateQuickChecks(adj)).toMatchObject({ verdict: 'planar', kind: 'trivial' })
  })

  it('ciclo C6: verificação trivial decide planaridade', () => {
    const adj = adjacencyFrom(
      ['a', 'b', 'c', 'd', 'e', 'f'],
      [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
        ['d', 'e'],
        ['e', 'f'],
        ['f', 'a'],
      ],
    )
    expect(trivialPlanarCheck(6, 6).applies).toBe(true)
    expect(evaluateQuickChecks(adj)).toMatchObject({ verdict: 'planar', kind: 'trivial' })
  })

  it('deixa inconclusivo quando nenhuma condição se aplica', () => {
    // K3,3 com uma aresta subdividida: n = 7, m = 10 e não é mais bipartido.
    const adj = adjacencyFrom(
      ['a', 'b', 'c', 'd', 'e', 'f', 'x'],
      [
        ['a', 'x'],
        ['x', 'd'],
        ['a', 'e'],
        ['a', 'f'],
        ['b', 'd'],
        ['b', 'e'],
        ['b', 'f'],
        ['c', 'd'],
        ['c', 'e'],
        ['c', 'f'],
      ],
    )
    const outcome = evaluateQuickChecks(adj)
    expect(outcome.verdict).toBe('unknown')
    expect(outcome.kind).toBe('none')
  })
})
