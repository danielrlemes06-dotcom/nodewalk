import type { AlgorithmStep, EdgeVisualState, Graph, GraphNode, NodeVisualState } from '../../types'
import type { AlgorithmDefinition } from '../types'
import { buildBaseStates, edgeLabel, labelOf, labelsOf, snapshotStep } from '../helpers'
import type { DmpEvent, DmpFaceInfo, DmpFragmentInfo } from './dmp'
import { analyzePlanarity, type BlockAnalysis } from './isPlanar'
import { findKuratowskiSubgraph, type KuratowskiEvent } from './kuratowski'
import { simpleEdgeKey, type SimpleUndirectedGraph } from './simpleGraph'

/** Pseudocódigo do DMP (referência para o campo `line` dos passos). */
export const PLANARITY_PSEUDOCODE: string[] = [
  'simplificar o grafo (ignorar direção, laços e arestas paralelas)',
  'aplicar as verificações rápidas em cada bloco (Euler/bipartido)',
  'encontrar um ciclo inicial e usá-lo como face interna e externa',
  'enquanto houver arestas não embutidas:',
  '  calcular os fragmentos (pontes) em relação ao subgrafo embutido',
  '  para cada fragmento, listar as faces admissíveis (contêm todos os contatos)',
  '  se algum fragmento não tem face admissível: retornar "não planar"',
  '  escolher um fragmento (preferindo o de uma única face admissível)',
  '  embutir um caminho entre dois contatos na face escolhida',
  '  dividir a face em duas',
  'retornar "planar"',
]

const FRAGMENT_PALETTE = [
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#34d399',
  '#fb7185',
  '#60a5fa',
  '#c084fc',
]

const MAX_STEPS = 300

interface BlockExtra {
  index: number
  vertices: string[]
  vertexLabels: string[]
  edgeIds: string[]
}

interface FaceExtra {
  index: number
  boundary: string[]
  boundaryLabels: string[]
}

interface FragmentExtra {
  index: number
  edgeIds: string[]
  edgeLabels: string[]
  contacts: string[]
  contactLabels: string[]
  admissibleFaces: number[]
  color: string
}

interface StepDetails {
  blockIndex?: number
  faces?: FaceExtra[]
  fragments?: FragmentExtra[]
  edgeColors?: Record<string, string>
  verdict?: 'planar' | 'nonplanar'
  verdictReason?: string
  kuratowskiType?: 'K5' | 'K3,3'
  branchVertices?: string[]
  branchLabels?: string[]
  extraction?: { testedEdgeId: string; removed: boolean; remainingEdgeIds: string[] }
  summarized?: boolean
}

function originalEdgeId(simple: SimpleUndirectedGraph, key: string): string | undefined {
  return simple.edgeIdByKey.get(key)
}

function blockExtra(
  simple: SimpleUndirectedGraph,
  block: BlockAnalysis['block'],
  index: number,
  graph: Graph,
): BlockExtra {
  return {
    index,
    vertices: [...block.vertices],
    vertexLabels: block.vertices.map((nodeId) => labelOf(graph.nodes, nodeId)),
    edgeIds: block.edges
      .map(([a, b]) => originalEdgeId(simple, simpleEdgeKey(a, b)))
      .filter((edgeId): edgeId is string => edgeId !== undefined),
  }
}

function faceExtras(faces: DmpFaceInfo[], graphNodes: GraphNode[]): FaceExtra[] {
  return faces.map((face) => ({
    index: face.index,
    boundary: [...face.boundary],
    boundaryLabels: face.boundary.map((nodeId) => labelOf(graphNodes, nodeId)),
  }))
}

function fragmentExtras(
  fragments: DmpFragmentInfo[],
  simple: SimpleUndirectedGraph,
  graph: Graph,
  edgeColors: Record<string, string>,
): FragmentExtra[] {
  return fragments.map((fragment) => {
    const color = FRAGMENT_PALETTE[fragment.index % FRAGMENT_PALETTE.length] ?? '#38bdf8'
    const edgeIds = fragment.edgeKeys
      .map((key) => originalEdgeId(simple, key))
      .filter((edgeId): edgeId is string => edgeId !== undefined)
    for (const edgeId of edgeIds) edgeColors[edgeId] = color
    return {
      index: fragment.index,
      edgeIds,
      edgeLabels: edgeIds.map((edgeId) => {
        const edge = graph.edges.find((candidate) => candidate.id === edgeId)
        return edge ? edgeLabel(graph.nodes, edge) : edgeId
      }),
      contacts: [...fragment.contacts],
      contactLabels: fragment.contacts.map((nodeId) => labelOf(graph.nodes, nodeId)),
      admissibleFaces: [...fragment.admissibleFaces],
      color,
    }
  })
}

function edgeIdOfPair(simple: SimpleUndirectedGraph, a: string, b: string): string | undefined {
  return originalEdgeId(simple, simpleEdgeKey(a, b))
}

function countEdgesOfBlock(block: BlockAnalysis['block']): number {
  return block.edges.length
}

export const planarityAlgorithm: AlgorithmDefinition = {
  id: 'planarity',
  name: 'Teste de planaridade',
  description:
    'Testa planaridade bloco a bloco com DMP e, quando não planar, extrai uma subdivisão de K5 ou K3,3 (Kuratowski).',
  summary:
    'O teste divide o grafo em blocos biconexos e aplica verificações rápidas antes do algoritmo DMP, que tenta embutir cada fragmento em uma face. Se o grafo não for planar, a extração gulosa encontra uma subdivisão de K5 ou K3,3, certificando a resposta pelo teorema de Kuratowski.',
  complexity: 'DMP O(m·(n + m)) por bloco; Kuratowski O(m²·(n + m))',
  pseudocode: PLANARITY_PSEUDOCODE,
  requires: {},
  run(graph): ReturnType<AlgorithmDefinition['run']> {
    const nodeIds = graph.nodes.map((node) => node.id)
    const edgeIds = graph.edges.map((edge) => edge.id)
    const { nodeStates, edgeStates } = buildBaseStates(nodeIds, edgeIds)
    const steps: AlgorithmStep[] = []

    const analysis = analyzePlanarity(graph)
    const simple = analysis.simple

    const ignoredEdgeIds = new Set([...simple.loopsIgnored, ...simple.parallelIgnored])
    for (const edgeId of ignoredEdgeIds) edgeStates[edgeId] = 'rejected'

    const blockExtras = analysis.blocks.map((block, index) =>
      blockExtra(simple, block, index, graph),
    )
    const baseExtra: Record<string, unknown> = {
      blocks: blockExtras,
      sets: analysis.blocks.map((block) => [...block.vertices]),
      setsLabel: 'Blocos biconexos',
      ignoredLoops: simple.loopsIgnored.length,
      ignoredParallel: simple.parallelIgnored.length,
    }

    let currentFaces: FaceExtra[] = []
    let currentFragments: FragmentExtra[] = []
    let currentEdgeColors: Record<string, string> = {}

    const push = (
      type: AlgorithmStep['type'],
      message: string,
      line: number,
      details: StepDetails = {},
    ): void => {
      const extra: Record<string, unknown> = {
        ...baseExtra,
        faces: details.faces ?? [],
        fragments: details.fragments ?? [],
        edgeColors: details.edgeColors ?? {},
        ...(details.blockIndex === undefined ? {} : { blockIndex: details.blockIndex }),
        ...(details.verdict === undefined ? {} : { verdict: details.verdict }),
        ...(details.verdictReason === undefined ? {} : { verdictReason: details.verdictReason }),
        ...(details.kuratowskiType === undefined ? {} : { kuratowskiType: details.kuratowskiType }),
        ...(details.branchVertices === undefined ? {} : { branchVertices: details.branchVertices }),
        ...(details.branchLabels === undefined ? {} : { branchLabels: details.branchLabels }),
        ...(details.extraction === undefined ? {} : { extraction: details.extraction }),
        ...(details.summarized === undefined ? {} : { summarized: details.summarized }),
      }
      steps.push(snapshotStep(type, nodeStates, edgeStates, message, line, { extra }))
    }

    const pushCurrent = (
      type: AlgorithmStep['type'],
      message: string,
      line: number,
      blockIndex: number,
    ): void => {
      push(type, message, line, {
        blockIndex,
        faces: currentFaces,
        fragments: currentFragments,
        edgeColors: { ...currentEdgeColors },
      })
    }

    // Passo inicial: simplificação e blocos.
    const ignoredParts: string[] = []
    if (simple.loopsIgnored.length > 0) {
      ignoredParts.push(`${simple.loopsIgnored.length} laço(s)`)
    }
    if (simple.parallelIgnored.length > 0) {
      ignoredParts.push(`${simple.parallelIgnored.length} aresta(s) paralela(s)`)
    }
    const initialParts: string[] = []
    if (graph.directed) {
      initialParts.push('Direção ignorada: as arestas são tratadas como não direcionadas.')
    }
    if (ignoredParts.length > 0) {
      initialParts.push(`Simplificação: ${ignoredParts.join(' e ')} ignorado(s).`)
    }
    initialParts.push(
      `Grafo simples: ${simple.nodeIds.length} vértice(s) e ${simple.edges.length} aresta(s).`,
    )
    initialParts.push(
      analysis.blocks.length === 0
        ? 'Nenhum bloco biconexo com arestas.'
        : `${analysis.blocks.length} bloco(s) biconexo(s) encontrado(s), cada um com uma cor.`,
    )
    push('visit', initialParts.join(' '), 1)

    if (analysis.blocks.length === 0) {
      for (const edgeId of edgeIds) edgeStates[edgeId] = 'selected'
      push('done', 'O grafo é planar', 11, {
        verdict: 'planar',
        verdictReason: 'O grafo não possui blocos com arestas.',
      })
      return steps
    }

    const replayBlock = (blockAnalysis: BlockAnalysis, blockIndex: number): boolean => {
      let pendingFragments: DmpFragmentInfo[] = []
      let pendingFaces: DmpFaceInfo[] = []
      let flushed = false

      const flushFragments = (): void => {
        if (pendingFragments.length === 0) return
        const colors: Record<string, string> = { ...currentEdgeColors }
        currentFragments = fragmentExtras(pendingFragments, simple, graph, colors)
        currentFaces = faceExtras(pendingFaces, graph.nodes)
        currentEdgeColors = colors
        for (const fragment of pendingFragments) {
          for (const key of fragment.edgeKeys) {
            const edgeId = originalEdgeId(simple, key)
            if (edgeId) edgeStates[edgeId] = 'queued'
          }
        }
        const summary = pendingFragments
          .map((fragment) => {
            const contacts = labelsOf(graph.nodes, fragment.contacts)
            const faces =
              fragment.admissibleFaces.length === 0
                ? 'nenhuma face'
                : `face(s) ${fragment.admissibleFaces.map((index) => index + 1).join(', ')}`
            return `contatos {${contacts}} → ${faces}`
          })
          .join('; ')
        pushCurrent(
          'visit',
          `Bloco ${blockIndex + 1}: ${pendingFragments.length} fragmento(s). ${summary}.`,
          6,
          blockIndex,
        )
        flushed = true
        pendingFragments = []
        pendingFaces = []
      }

      const handleEvent = (event: DmpEvent): boolean | null => {
        switch (event.type) {
          case 'cycle': {
            currentFaces = faceExtras(event.faces, graph.nodes)
            currentFragments = []
            currentEdgeColors = {}
            for (let index = 0; index < event.cycle.length; index += 1) {
              const a = event.cycle[index]
              const b = event.cycle[(index + 1) % event.cycle.length]
              if (a === undefined || b === undefined) continue
              const edgeId = edgeIdOfPair(simple, a, b)
              if (edgeId) edgeStates[edgeId] = 'selected'
            }
            pushCurrent(
              'visit',
              `Bloco ${blockIndex + 1}: ciclo inicial ${labelsOf(graph.nodes, event.cycle)}. Interior e exterior formam as duas faces iniciais.`,
              3,
              blockIndex,
            )
            return null
          }
          case 'fragments': {
            pendingFragments = [...event.fragments]
            pendingFaces = event.faces
            flushed = false
            return null
          }
          case 'admissible': {
            const position = pendingFragments.findIndex(
              (fragment) => fragment.index === event.fragment.index,
            )
            if (position !== -1) pendingFragments[position] = event.fragment
            return null
          }
          case 'chosen': {
            flushFragments()
            const chosenIds = event.fragment.edgeKeys
              .map((key) => originalEdgeId(simple, key))
              .filter((edgeId): edgeId is string => edgeId !== undefined)
            for (const edgeId of chosenIds) {
              edgeStates[edgeId] = 'active'
              delete currentEdgeColors[edgeId]
            }
            pushCurrent(
              'select-edge',
              `Bloco ${blockIndex + 1}: fragmento escolhido com contatos {${labelsOf(graph.nodes, event.fragment.contacts)}} na face ${event.face.index + 1}.`,
              8,
              blockIndex,
            )
            return null
          }
          case 'embedded': {
            for (let index = 0; index + 1 < event.path.length; index += 1) {
              const a = event.path[index]
              const b = event.path[index + 1]
              if (a === undefined || b === undefined) continue
              const edgeId = edgeIdOfPair(simple, a, b)
              if (edgeId) {
                edgeStates[edgeId] = 'selected'
                delete currentEdgeColors[edgeId]
              }
            }
            currentFaces = faceExtras(event.facesAfter, graph.nodes)
            currentFragments = []
            pushCurrent(
              'select-edge',
              `Caminho ${labelsOf(graph.nodes, event.path)} embutido na face ${event.face.index + 1}; a face foi dividida em duas.`,
              9,
              blockIndex,
            )
            return null
          }
          case 'failure': {
            if (!flushed) flushFragments()
            if (event.fragment) {
              for (const key of event.fragment.edgeKeys) {
                const edgeId = originalEdgeId(simple, key)
                if (edgeId) {
                  edgeStates[edgeId] = 'rejected'
                  delete currentEdgeColors[edgeId]
                }
              }
            }
            currentFragments = []
            pushCurrent('reject-edge', `Bloco ${blockIndex + 1}: ${event.reason}`, 7, blockIndex)
            return false
          }
          case 'planar': {
            return true
          }
        }
      }

      for (const event of blockAnalysis.dmpEvents) {
        const result = handleEvent(event)
        if (result !== null) return result
      }
      return true
    }

    let failedAnalysis: BlockAnalysis | undefined
    let failedBlockIndex = -1

    for (let index = 0; index < analysis.blockAnalyses.length; index += 1) {
      const blockAnalysis = analysis.blockAnalyses[index]
      if (!blockAnalysis) continue
      currentFaces = []
      currentFragments = []
      currentEdgeColors = {}
      const block = blockAnalysis.block

      if (blockAnalysis.decision === 'trivial') {
        for (const edgeId of blockExtra(simple, block, index, graph).edgeIds) {
          edgeStates[edgeId] = 'selected'
        }
        push(
          'visit',
          `Bloco ${index + 1} (${block.vertices.length} vértices, ${countEdgesOfBlock(block)} arestas): ${blockAnalysis.reason}`,
          2,
          { blockIndex: index },
        )
        continue
      }

      if (blockAnalysis.decision === 'euler' || blockAnalysis.decision === 'bipartite') {
        for (const edgeId of blockExtra(simple, block, index, graph).edgeIds) {
          edgeStates[edgeId] = 'active'
        }
        push('visit', `Bloco ${index + 1}: ${blockAnalysis.reason}`, 2, { blockIndex: index })
        failedAnalysis = blockAnalysis
        failedBlockIndex = index
        break
      }

      const planar = replayBlock(blockAnalysis, index)
      if (!planar) {
        failedAnalysis = blockAnalysis
        failedBlockIndex = index
        break
      }
    }

    if (!failedAnalysis) {
      for (const edgeId of edgeIds) edgeStates[edgeId] = 'selected'
      push('done', 'O grafo é planar', 11, {
        verdict: 'planar',
        verdictReason: analysis.reason,
      })
      return steps
    }

    // Veredito de não planaridade e extração do subgrafo de Kuratowski.
    push('visit', `O grafo não é planar: ${failedAnalysis.reason}`, 7, {
      blockIndex: failedBlockIndex,
      verdict: 'nonplanar',
      verdictReason: failedAnalysis.reason,
    })

    type TrialEvent = Extract<KuratowskiEvent, { type: 'trial' }>
    const kuratowskiEvents: TrialEvent[] = []
    const result = findKuratowskiSubgraph(graph, (event) => {
      if (event.type === 'trial') kuratowskiEvents.push(event)
    })

    const simpleOriginalIds = new Set(simple.edges.map((edge) => edge.originalEdgeId))
    for (const edgeId of edgeIds) {
      edgeStates[edgeId] = simpleOriginalIds.has(edgeId) ? 'selected' : 'rejected'
    }
    currentFaces = []
    currentFragments = []
    currentEdgeColors = {}

    const summarized = steps.length + kuratowskiEvents.length + 1 > MAX_STEPS
    const labelFor = (edgeId: string): string => {
      const edge = graph.edges.find((candidate) => candidate.id === edgeId)
      return edge ? edgeLabel(graph.nodes, edge) : edgeId
    }

    for (const event of kuratowskiEvents) {
      if (summarized && !event.removed) continue
      if (event.removed) {
        edgeStates[event.edgeId] = 'rejected'
        push(
          'reject-edge',
          `Aresta ${labelFor(event.edgeId)} removida: o grafo continua não planar.`,
          11,
          {
            verdict: 'nonplanar',
            verdictReason: failedAnalysis.reason,
            extraction: {
              testedEdgeId: event.edgeId,
              removed: true,
              remainingEdgeIds: event.remainingEdgeIds,
            },
            summarized,
          },
        )
      } else {
        edgeStates[event.edgeId] = 'selected'
        push(
          'visit',
          `Aresta ${labelFor(event.edgeId)} mantida: removê-la tornaria o grafo planar.`,
          11,
          {
            verdict: 'nonplanar',
            verdictReason: failedAnalysis.reason,
            extraction: {
              testedEdgeId: event.edgeId,
              removed: false,
              remainingEdgeIds: event.remainingEdgeIds,
            },
            summarized,
          },
        )
      }
    }

    if (!result) {
      push('done', 'O grafo não é planar', 11, {
        verdict: 'nonplanar',
        verdictReason: failedAnalysis.reason,
      })
      return steps
    }

    const resultEdgeIds = new Set(result.edgeIds)
    const finalEdgeStates: Record<string, EdgeVisualState> = {}
    for (const edgeId of edgeIds) {
      finalEdgeStates[edgeId] = resultEdgeIds.has(edgeId) ? 'path' : 'rejected'
    }
    const finalNodeStates: Record<string, NodeVisualState> = { ...nodeStates }
    for (const vertex of result.branchVertices) finalNodeStates[vertex] = 'active'

    steps.push(
      snapshotStep(
        'done',
        finalNodeStates,
        finalEdgeStates,
        `Subdivisão de ${result.type} encontrada (teorema de Kuratowski).`,
        11,
        {
          extra: {
            ...baseExtra,
            faces: [],
            fragments: [],
            edgeColors: {},
            verdict: 'nonplanar',
            verdictReason: failedAnalysis.reason,
            kuratowskiType: result.type,
            branchVertices: result.branchVertices,
            branchLabels: result.branchVertices.map((nodeId) => labelOf(graph.nodes, nodeId)),
            summarized,
          },
        },
      ),
    )

    return steps
  },
}
