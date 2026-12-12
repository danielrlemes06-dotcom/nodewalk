import { describe, expect, it } from 'vitest'
import {
  completeBipartite,
  completeGraph,
  cubeGraph,
  cycleGraph,
  makeGraph,
  octahedronGraph,
  pathGraph,
  petersenGraph,
  subdivide,
  type Pair,
} from './graphFixtures'
import { analyzePlanarity, isPlanar } from './isPlanar'
import type { Graph } from '../../types'

function twoK4SharingVertex(): Graph {
  const first = completeGraph(['a', 'b', 'c', 's'])
  const second = completeGraph(['d', 'e', 'f', 's'])
  const edges: Pair[] = [
    ...first.edges.map((edge) => [edge.source, edge.target] as Pair),
    ...second.edges.map((edge) => [edge.source, edge.target] as Pair),
  ]
  return makeGraph(['a', 'b', 'c', 'd', 'e', 'f', 's'], edges)
}

function k5PlusTriangle(): Graph {
  const k5 = completeGraph(['a', 'b', 'c', 'd', 'e'])
  const edges: Pair[] = [
    ...k5.edges.map((edge) => [edge.source, edge.target] as Pair),
    ['e', 't1'],
    ['t1', 't2'],
    ['t2', 't3'],
    ['t3', 't1'],
  ]
  return makeGraph(['a', 'b', 'c', 'd', 'e', 't1', 't2', 't3'], edges)
}

describe('isPlanar: grafos planares', () => {
  const planarGraphs: Array<[string, () => Graph]> = [
    ['K1', () => makeGraph(['a'], [])],
    ['K2', () => makeGraph(['a', 'b'], [['a', 'b']])],
    ['K3', () => completeGraph(['a', 'b', 'c'])],
    ['K4', () => completeGraph(['a', 'b', 'c', 'd'])],
    ['ciclo C6', () => cycleGraph(['a', 'b', 'c', 'd', 'e', 'f'])],
    ['árvore (caminho)', () => pathGraph(['a', 'b', 'c', 'd', 'e'])],
    [
      'roda W5 (C5 + centro)',
      () => {
        const rim = ['a', 'b', 'c', 'd', 'e']
        const edges: Pair[] = rim.map((node, index) => [
          node,
          rim[(index + 1) % rim.length] ?? node,
        ])
        for (const node of rim) edges.push(['h', node])
        return makeGraph([...rim, 'h'], edges)
      },
    ],
    ['cubo Q3', () => cubeGraph()],
    ['K2,3', () => completeBipartite(['a', 'b'], ['x', 'y', 'z'])],
    ['K4 com aresta subdividida', () => subdivide(completeGraph(['a', 'b', 'c', 'd']), 'e1', 'x')],
    ['dois K4 unidos por articulação', () => twoK4SharingVertex()],
    ['octaedro (exige DMP)', () => octahedronGraph()],
  ]

  for (const [name, build] of planarGraphs) {
    it(`${name} é planar`, () => {
      expect(isPlanar(build())).toBe(true)
    })
  }

  it('grafo desconexo com duas componentes planares é planar', () => {
    const k4 = completeGraph(['a', 'b', 'c', 'd'])
    const c4 = cycleGraph(['p', 'q', 'r', 's'])
    const graph = makeGraph(
      ['a', 'b', 'c', 'd', 'p', 'q', 'r', 's'],
      [
        ...k4.edges.map((edge) => [edge.source, edge.target] as Pair),
        ...c4.edges.map((edge) => [edge.source, edge.target] as Pair),
      ],
    )

    const analysis = analyzePlanarity(graph)
    expect(analysis.planar).toBe(true)
    expect(analysis.blocks).toHaveLength(2)
  })

  it('identifica os blocos e os pontos de articulação', () => {
    const analysis = analyzePlanarity(twoK4SharingVertex())
    expect(analysis.planar).toBe(true)
    expect(analysis.blocks).toHaveLength(2)
    expect(analysis.articulationPoints).toEqual(['s'])
    expect(analysis.blockAnalyses.every((block) => block.planar)).toBe(true)
  })
})

describe('isPlanar: grafos não planares', () => {
  const nonPlanarGraphs: Array<[string, () => Graph]> = [
    ['K5', () => completeGraph(['a', 'b', 'c', 'd', 'e'])],
    ['K3,3', () => completeBipartite(['a', 'b', 'c'], ['x', 'y', 'z'])],
    ['K6', () => completeGraph(['a', 'b', 'c', 'd', 'e', 'f'])],
    [
      'K5 com aresta subdividida',
      () => subdivide(completeGraph(['a', 'b', 'c', 'd', 'e']), 'e1', 'x'),
    ],
    [
      'K3,3 com aresta subdividida',
      () => subdivide(completeBipartite(['a', 'b', 'c'], ['x', 'y', 'z']), 'e1', 'w'),
    ],
    ['Petersen (exige DMP)', () => petersenGraph()],
    ['K5 com triângulo pendurado', () => k5PlusTriangle()],
  ]

  for (const [name, build] of nonPlanarGraphs) {
    it(`${name} não é planar`, () => {
      expect(isPlanar(build())).toBe(false)
    })
  }

  it('K5 é decidido pela desigualdade de Euler', () => {
    const analysis = analyzePlanarity(completeGraph(['a', 'b', 'c', 'd', 'e']))
    expect(analysis.planar).toBe(false)
    expect(analysis.blockAnalyses[0]?.decision).toBe('euler')
    expect(analysis.blockAnalyses[0]?.reason).toContain('Euler')
  })

  it('K3,3 é decidido pela cota de grafos bipartidos', () => {
    const analysis = analyzePlanarity(completeBipartite(['a', 'b', 'c'], ['x', 'y', 'z']))
    expect(analysis.planar).toBe(false)
    expect(analysis.blockAnalyses[0]?.decision).toBe('bipartite')
    expect(analysis.blockAnalyses[0]?.reason).toContain('bipartido')
  })

  it('Petersen é decidido pelo DMP', () => {
    const analysis = analyzePlanarity(petersenGraph())
    expect(analysis.planar).toBe(false)
    expect(analysis.blockAnalyses[0]?.decision).toBe('dmp')
    expect(analysis.blockAnalyses[0]?.dmpEvents.some((event) => event.type === 'failure')).toBe(
      true,
    )
  })

  it('ignora direção, laços e arestas paralelas', () => {
    const k5 = completeGraph(['a', 'b', 'c', 'd', 'e'])
    const graph: Graph = {
      ...k5,
      directed: true,
      edges: [
        ...k5.edges,
        { id: 'loop', source: 'a', target: 'a' },
        { id: 'parallel', source: 'b', target: 'a' },
      ],
    }
    expect(isPlanar(graph)).toBe(false)
  })

  it('laços e paralelas não tornam um grafo planar em não planar', () => {
    const k4 = completeGraph(['a', 'b', 'c', 'd'])
    const graph: Graph = {
      ...k4,
      edges: [
        ...k4.edges,
        { id: 'loop', source: 'a', target: 'a' },
        { id: 'parallel', source: 'b', target: 'a' },
      ],
    }
    expect(isPlanar(graph)).toBe(true)
  })
})
