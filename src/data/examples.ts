import type { Graph } from '../core/types'

export interface ExampleGraph {
  id: string
  name: string
  description: string
  graph: Graph
}

function node(id: string, label: string, x: number, y: number) {
  return { id, label, x, y }
}

function edge(id: string, source: string, target: string, weight?: number) {
  return weight === undefined ? { id, source, target } : { id, source, target, weight }
}

const binaryTree: Graph = {
  directed: false,
  weighted: false,
  nodes: [
    node('n1', 'A', 600, 120),
    node('n2', 'B', 360, 260),
    node('n3', 'C', 840, 260),
    node('n4', 'D', 220, 430),
    node('n5', 'E', 500, 430),
    node('n6', 'F', 700, 430),
    node('n7', 'G', 980, 430),
  ],
  edges: [
    edge('e1', 'n1', 'n2'),
    edge('e2', 'n1', 'n3'),
    edge('e3', 'n2', 'n4'),
    edge('e4', 'n2', 'n5'),
    edge('e5', 'n3', 'n6'),
    edge('e6', 'n3', 'n7'),
  ],
}

const grid3x3: Graph = {
  directed: false,
  weighted: false,
  nodes: [
    node('g1', 'A', 300, 180),
    node('g2', 'B', 600, 180),
    node('g3', 'C', 900, 180),
    node('g4', 'D', 300, 400),
    node('g5', 'E', 600, 400),
    node('g6', 'F', 900, 400),
    node('g7', 'G', 300, 620),
    node('g8', 'H', 600, 620),
    node('g9', 'I', 900, 620),
  ],
  edges: [
    edge('ge1', 'g1', 'g2'),
    edge('ge2', 'g2', 'g3'),
    edge('ge3', 'g4', 'g5'),
    edge('ge4', 'g5', 'g6'),
    edge('ge5', 'g7', 'g8'),
    edge('ge6', 'g8', 'g9'),
    edge('ge7', 'g1', 'g4'),
    edge('ge8', 'g2', 'g5'),
    edge('ge9', 'g3', 'g6'),
    edge('ge10', 'g4', 'g7'),
    edge('ge11', 'g5', 'g8'),
    edge('ge12', 'g6', 'g9'),
  ],
}

const cycleWithBranches: Graph = {
  directed: false,
  weighted: false,
  nodes: [
    node('c1', 'A', 600, 150),
    node('c2', 'B', 820, 260),
    node('c3', 'C', 820, 500),
    node('c4', 'D', 600, 620),
    node('c5', 'E', 380, 500),
    node('c6', 'F', 380, 260),
    node('c7', 'G', 600, 360),
    node('c8', 'H', 1020, 380),
  ],
  edges: [
    edge('ce1', 'c1', 'c2'),
    edge('ce2', 'c2', 'c3'),
    edge('ce3', 'c3', 'c4'),
    edge('ce4', 'c4', 'c5'),
    edge('ce5', 'c5', 'c6'),
    edge('ce6', 'c6', 'c1'),
    edge('ce7', 'c1', 'c7'),
    edge('ce8', 'c4', 'c7'),
    edge('ce9', 'c2', 'c8'),
    edge('ce10', 'c3', 'c8'),
  ],
}

const weightedCityMap: Graph = {
  directed: false,
  weighted: true,
  nodes: [
    node('ci1', 'A', 140, 380),
    node('ci2', 'B', 300, 200),
    node('ci3', 'C', 470, 160),
    node('ci4', 'D', 650, 250),
    node('ci5', 'E', 300, 560),
    node('ci6', 'F', 520, 520),
    node('ci7', 'G', 760, 520),
    node('ci8', 'H', 980, 350),
  ],
  edges: [
    edge('cie1', 'ci1', 'ci2', 1),
    edge('cie2', 'ci2', 'ci3', 1),
    edge('cie3', 'ci3', 'ci4', 1),
    edge('cie4', 'ci4', 'ci8', 1),
    edge('cie5', 'ci1', 'ci8', 10),
    edge('cie6', 'ci1', 'ci5', 4),
    edge('cie7', 'ci5', 'ci6', 1),
    edge('cie8', 'ci6', 'ci7', 1),
    edge('cie9', 'ci7', 'ci8', 2),
    edge('cie10', 'ci2', 'ci6', 5),
    edge('cie11', 'ci3', 'ci7', 6),
    edge('cie12', 'ci4', 'ci6', 3),
  ],
}

const directedWeightedNetwork: Graph = {
  directed: true,
  weighted: true,
  nodes: [
    node('rw1', 'A', 140, 400),
    node('rw2', 'B', 360, 220),
    node('rw3', 'C', 360, 580),
    node('rw4', 'D', 620, 250),
    node('rw5', 'E', 820, 360),
    node('rw6', 'F', 620, 620),
    node('rw7', 'G', 1010, 500),
  ],
  edges: [
    edge('rwe1', 'rw1', 'rw2', 4),
    edge('rwe2', 'rw1', 'rw3', 1),
    edge('rwe3', 'rw3', 'rw2', 2),
    edge('rwe4', 'rw2', 'rw4', 5),
    edge('rwe5', 'rw3', 'rw4', 8),
    edge('rwe6', 'rw4', 'rw5', 3),
    edge('rwe7', 'rw5', 'rw6', 1),
    edge('rwe8', 'rw3', 'rw6', 9),
    edge('rwe9', 'rw6', 'rw7', 2),
    edge('rwe10', 'rw1', 'rw7', 20),
  ],
}

const directedUnreachable: Graph = {
  directed: true,
  weighted: false,
  nodes: [
    node('d1', 'A', 220, 220),
    node('d2', 'B', 480, 140),
    node('d3', 'C', 480, 320),
    node('d4', 'D', 740, 140),
    node('d5', 'E', 740, 320),
    node('d6', 'F', 960, 520),
    node('d7', 'G', 720, 560),
  ],
  edges: [
    edge('de1', 'd1', 'd2'),
    edge('de2', 'd1', 'd3'),
    edge('de3', 'd2', 'd4'),
    edge('de4', 'd3', 'd5'),
    edge('de5', 'd4', 'd5'),
    edge('de6', 'd6', 'd7'),
  ],
}

const cableNetwork: Graph = {
  directed: false,
  weighted: true,
  nodes: [
    node('cb1', 'A', 300, 180),
    node('cb2', 'B', 600, 150),
    node('cb3', 'C', 900, 180),
    node('cb4', 'D', 300, 400),
    node('cb5', 'E', 600, 400),
    node('cb6', 'F', 900, 400),
    node('cb7', 'G', 300, 620),
    node('cb8', 'H', 600, 620),
    node('cb9', 'I', 900, 620),
  ],
  edges: [
    edge('cbe1', 'cb1', 'cb2', 4),
    edge('cbe2', 'cb1', 'cb4', 8),
    edge('cbe3', 'cb2', 'cb3', 11),
    edge('cbe4', 'cb2', 'cb5', 7),
    edge('cbe5', 'cb3', 'cb6', 2),
    edge('cbe6', 'cb4', 'cb5', 9),
    edge('cbe7', 'cb4', 'cb7', 6),
    edge('cbe8', 'cb5', 'cb6', 10),
    edge('cbe9', 'cb5', 'cb8', 1),
    edge('cbe10', 'cb6', 'cb9', 3),
    edge('cbe11', 'cb7', 'cb8', 5),
    edge('cbe12', 'cb8', 'cb9', 12),
    edge('cbe13', 'cb1', 'cb5', 14),
    edge('cbe14', 'cb2', 'cb4', 15),
    edge('cbe15', 'cb3', 'cb5', 13),
  ],
}

const equalWeightGraph: Graph = {
  directed: false,
  weighted: true,
  nodes: [
    node('eq1', 'A', 300, 200),
    node('eq2', 'B', 600, 200),
    node('eq3', 'C', 300, 420),
    node('eq4', 'D', 600, 420),
    node('eq5', 'E', 450, 610),
    node('eq6', 'F', 900, 350),
  ],
  edges: [
    edge('eqe1', 'eq1', 'eq2', 5),
    edge('eqe2', 'eq1', 'eq3', 5),
    edge('eqe3', 'eq2', 'eq4', 5),
    edge('eqe4', 'eq3', 'eq4', 5),
    edge('eqe5', 'eq3', 'eq5', 5),
    edge('eqe6', 'eq4', 'eq5', 5),
    edge('eqe7', 'eq2', 'eq6', 5),
    edge('eqe8', 'eq4', 'eq6', 5),
  ],
}

export const EXAMPLE_GRAPHS: ExampleGraph[] = [
  {
    id: 'binary-tree',
    name: 'Árvore binária',
    description: '7 nós, não direcionado',
    graph: binaryTree,
  },
  {
    id: 'grid-3x3',
    name: 'Grade 3x3',
    description: '9 nós, não direcionado',
    graph: grid3x3,
  },
  {
    id: 'cycle-branches',
    name: 'Ciclo com ramificações',
    description: '8 nós, não direcionado',
    graph: cycleWithBranches,
  },
  {
    id: 'directed-unreachable',
    name: 'Grafo direcionado com nós inalcançáveis',
    description: '7 nós, direcionado',
    graph: directedUnreachable,
  },
  {
    id: 'weighted-city-map',
    name: 'Mapa de cidades',
    description: '8 nós, ponderado, não direcionado',
    graph: weightedCityMap,
  },
  {
    id: 'directed-weighted-network',
    name: 'Rede direcionada ponderada',
    description: '7 nós, direcionado e ponderado',
    graph: directedWeightedNetwork,
  },
  {
    id: 'cable-network',
    name: 'Rede de cabos',
    description: '9 nós, ponderado, vários ciclos (Prim/Kruskal)',
    graph: cableNetwork,
  },
  {
    id: 'equal-weight-graph',
    name: 'Grafo com pesos iguais',
    description: '6 nós, todas as arestas com o mesmo peso (desempate)',
    graph: equalWeightGraph,
  },
]

