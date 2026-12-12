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
]

