import { useCallback, useMemo, useRef, useState } from 'react'
import type { Graph } from '../core/types'
import {
  addEdge,
  addNode,
  commitHistory,
  createEmptyGraph,
  createHistory,
  getNextNodeLabel,
  normalizeEdgesForUndirected,
  redoHistory,
  removeEdge,
  removeNode,
  undoHistory,
} from '../core/utils'

/** Modos de interação do editor. */
export type EditorMode = 'select' | 'node' | 'edge'

/** Estado interno de arraste (ref) para evitar commits de histórico a cada movimento. */
interface DragState {
  nodeId: string
  offsetX: number
  offsetY: number
  startGraph: Graph
  moved: boolean
}

/** Ponto no plano do SVG (usado para linha provisória de criação de aresta). */
export interface SvgPoint {
  x: number
  y: number
}

function updateEdgeWeight(graph: Graph, edgeId: string, weight: number): Graph {
  let changed = false
  const edges = graph.edges.map((edge) => {
    if (edge.id !== edgeId) return edge
    if (edge.weight === weight) return edge
    changed = true
    return { ...edge, weight }
  })
  return changed ? { ...graph, edges } : graph
}

export interface UseGraphEditor {
  graph: Graph
  mode: EditorMode
  selectedNodeId: string | null
  selectedEdgeId: string | null
  draggingNodeId: string | null
  pendingEdgeSourceId: string | null
  pendingEdgePointer: SvgPoint | null
  canUndo: boolean
  canRedo: boolean
  setMode: (mode: EditorMode) => void
  selectNode: (nodeId: string | null) => void
  selectEdge: (edgeId: string | null) => void
  createNodeAt: (x: number, y: number) => void
  startDraggingNode: (nodeId: string, pointerX: number, pointerY: number) => void
  moveDraggedNode: (pointerX: number, pointerY: number) => void
  stopDraggingNode: () => void
  deleteSelected: () => void
  clearSelection: () => void
  handleNodeClickInEdgeMode: (nodeId: string) => void
  updatePendingEdgePointer: (point: SvgPoint | null) => void
  cancelPendingEdge: () => void
  setEdgeWeight: (edgeId: string, weight: number) => void
  setDirected: (directed: boolean) => void
  setWeighted: (weighted: boolean) => void
  clearGraph: () => void
  loadGraph: (graph: Graph) => void
  undo: () => void
  redo: () => void
}

export function useGraphEditor(initialGraph?: Graph): UseGraphEditor {
  const [history, setHistory] = useState(() => createHistory(initialGraph ?? createEmptyGraph()))
  const [mode, setModeState] = useState<EditorMode>('node')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null)
  const [pendingEdgeSourceId, setPendingEdgeSourceId] = useState<string | null>(null)
  const [pendingEdgePointer, setPendingEdgePointer] = useState<SvgPoint | null>(null)
  const dragRef = useRef<DragState | null>(null)

  const graph = history.present

  const commitGraph = useCallback((updater: (current: Graph) => Graph) => {
    setHistory((current) => commitHistory(current, updater(current.present)))
  }, [])

  const cancelPendingEdge = useCallback(() => {
    setPendingEdgeSourceId(null)
    setPendingEdgePointer(null)
  }, [])

  const setMode = useCallback((nextMode: EditorMode) => {
    setModeState(nextMode)
    // Ao trocar de modo, cancela criação de aresta em andamento.
    setPendingEdgeSourceId(null)
    setPendingEdgePointer(null)
  }, [])

  const selectNode = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId)
    setSelectedEdgeId(null)
  }, [])

  const selectEdge = useCallback((edgeId: string | null) => {
    setSelectedEdgeId(edgeId)
    setSelectedNodeId(null)
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
  }, [])

  const createNodeAt = useCallback(
    (x: number, y: number) => {
      commitGraph((current) => {
        const label = getNextNodeLabel(current.nodes)
        return addNode(current, { x, y, label })
      })
    },
    [commitGraph],
  )

  const startDraggingNode = useCallback(
    (nodeId: string, pointerX: number, pointerY: number) => {
      // Seleciona o nó ao iniciar o arraste para dar feedback imediato.
      setSelectedNodeId(nodeId)
      setSelectedEdgeId(null)
      const node = graph.nodes.find((item) => item.id === nodeId)
      if (!node) {
        dragRef.current = null
        setDraggingNodeId(null)
        return
      }
      dragRef.current = {
        nodeId,
        offsetX: pointerX - node.x,
        offsetY: pointerY - node.y,
        startGraph: graph,
        moved: false,
      }
      setDraggingNodeId(nodeId)
    },
    [graph],
  )

  const moveDraggedNode = useCallback((pointerX: number, pointerY: number) => {
    const drag = dragRef.current
    if (!drag) return
    const nextX = pointerX - drag.offsetX
    const nextY = pointerY - drag.offsetY

    setHistory((currentHistory) => {
      const currentGraph = currentHistory.present
      const node = currentGraph.nodes.find((item) => item.id === drag.nodeId)
      if (!node) return currentHistory
      if (node.x === nextX && node.y === nextY) return currentHistory
      // Move o nó durante o arraste sem criar passo de histórico.
      return {
        ...currentHistory,
        present: {
          ...currentGraph,
          nodes: currentGraph.nodes.map((item) =>
            item.id === drag.nodeId ? { ...item, x: nextX, y: nextY } : item,
          ),
        },
      }
    })
    drag.moved = true
  }, [])

  const stopDraggingNode = useCallback(() => {
    const drag = dragRef.current
    dragRef.current = null
    setDraggingNodeId(null)
    if (!drag || !drag.moved) return

    setHistory((currentHistory) => {
      if (currentHistory.present === drag.startGraph) return currentHistory
      // Consolida o arraste inteiro em UM único passo de histórico.
      return commitHistory({ ...currentHistory, present: drag.startGraph }, currentHistory.present)
    })
  }, [])

  const deleteSelected = useCallback(() => {
    // Remove aresta selecionada (se houver); senão remove nó selecionado.
    if (selectedEdgeId) {
      commitGraph((current) => removeEdge(current, selectedEdgeId))
      setSelectedEdgeId(null)
      return
    }
    if (selectedNodeId) {
      const removedId = selectedNodeId
      commitGraph((current) => removeNode(current, selectedNodeId))
      setSelectedNodeId(null)
      // Se o nó removido era origem de uma aresta pendente, cancela a criação.
      setPendingEdgeSourceId((pending) => (pending === removedId ? null : pending))
      setPendingEdgePointer(null)
    }
  }, [commitGraph, selectedEdgeId, selectedNodeId])

  const handleNodeClickInEdgeMode = useCallback(
    (nodeId: string) => {
      setPendingEdgeSourceId((currentSource) => {
        // Primeiro clique: escolhe a origem.
        if (!currentSource) {
          setSelectedNodeId(nodeId)
          setSelectedEdgeId(null)
          return nodeId
        }

        // Segundo clique no mesmo nó: cancela.
        if (currentSource === nodeId) {
          setPendingEdgePointer(null)
          return null
        }

        // Segundo clique: tenta criar aresta source -> target.
        commitGraph((currentGraph) => {
          const isDuplicate = currentGraph.edges.some((edge) => {
            if (currentGraph.directed) {
              return edge.source === currentSource && edge.target === nodeId
            }
            // Em grafo não-direcionado, A-B e B-A são a mesma ligação.
            return (
              (edge.source === currentSource && edge.target === nodeId) ||
              (edge.source === nodeId && edge.target === currentSource)
            )
          })
          if (isDuplicate) return currentGraph

          const weight = currentGraph.weighted ? 1 : undefined
          return addEdge(currentGraph, { source: currentSource, target: nodeId, weight })
        })

        setPendingEdgePointer(null)
        return null
      })
    },
    [commitGraph],
  )

  const updatePendingEdgePointer = useCallback((point: SvgPoint | null) => {
    setPendingEdgePointer(point)
  }, [])

  const setEdgeWeight = useCallback(
    (edgeId: string, weight: number) => {
      if (!Number.isFinite(weight)) return
      commitGraph((current) => updateEdgeWeight(current, edgeId, weight))
    },
    [commitGraph],
  )

  const setDirected = useCallback(
    (directed: boolean) => {
      commitGraph((current) => {
        if (current.directed === directed) return current
        const next: Graph = { ...current, directed }
        // Ao virar não-direcionado, colapsa pares opostos duplicados.
        return directed ? next : normalizeEdgesForUndirected(next)
      })
    },
    [commitGraph],
  )

  const setWeighted = useCallback(
    (weighted: boolean) => {
      commitGraph((current) => {
        if (current.weighted === weighted) return current
        if (!weighted) {
          // Ao desligar pesos, remove o peso das arestas para manter o modelo consistente.
          return {
            ...current,
            weighted,
            edges: current.edges.map((edge) => {
              const { weight, ...rest } = edge
              void weight
              return rest
            }),
          }
        }
        // Ao ligar pesos, garante um valor padrão para arestas existentes.
        return {
          ...current,
          weighted,
          edges: current.edges.map((edge) => ({
            ...edge,
            weight: edge.weight ?? 1,
          })),
        }
      })
    },
    [commitGraph],
  )

  const clearGraph = useCallback(() => {
    commitGraph((current) => {
      const cleared = createEmptyGraph({ directed: current.directed, weighted: current.weighted })
      // Se já está vazio com as mesmas opções, não cria passo inútil.
      if (current.nodes.length === 0 && current.edges.length === 0) return current
      return cleared
    })
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
    setPendingEdgeSourceId(null)
    setPendingEdgePointer(null)
    dragRef.current = null
    setDraggingNodeId(null)
  }, [commitGraph])

  const loadGraph = useCallback((nextGraph: Graph) => {
    // Carrega um grafo pronto e reinicia histórico/interações.
    dragRef.current = null
    setHistory(createHistory(nextGraph))
    setModeState('select')
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
    setDraggingNodeId(null)
    setPendingEdgeSourceId(null)
    setPendingEdgePointer(null)
  }, [])

  const undo = useCallback(() => {
    dragRef.current = null
    setDraggingNodeId(null)
    setPendingEdgeSourceId(null)
    setPendingEdgePointer(null)
    setHistory((current) => undoHistory(current))
  }, [])

  const redo = useCallback(() => {
    dragRef.current = null
    setDraggingNodeId(null)
    setPendingEdgeSourceId(null)
    setPendingEdgePointer(null)
    setHistory((current) => redoHistory(current))
  }, [])

  return useMemo(
    () => ({
      graph,
      mode,
      selectedNodeId,
      selectedEdgeId,
      draggingNodeId,
      pendingEdgeSourceId,
      pendingEdgePointer,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      setMode,
      selectNode,
      selectEdge,
      createNodeAt,
      startDraggingNode,
      moveDraggedNode,
      stopDraggingNode,
      deleteSelected,
      clearSelection,
      handleNodeClickInEdgeMode,
      updatePendingEdgePointer,
      cancelPendingEdge,
      setEdgeWeight,
      setDirected,
      setWeighted,
      clearGraph,
      loadGraph,
      undo,
      redo,
    }),
    [
      graph,
      mode,
      selectedNodeId,
      selectedEdgeId,
      draggingNodeId,
      pendingEdgeSourceId,
      pendingEdgePointer,
      history.past.length,
      history.future.length,
      setMode,
      selectNode,
      selectEdge,
      createNodeAt,
      startDraggingNode,
      moveDraggedNode,
      stopDraggingNode,
      deleteSelected,
      clearSelection,
      handleNodeClickInEdgeMode,
      updatePendingEdgePointer,
      cancelPendingEdge,
      setEdgeWeight,
      setDirected,
      setWeighted,
      clearGraph,
      loadGraph,
      undo,
      redo,
    ],
  )
}



