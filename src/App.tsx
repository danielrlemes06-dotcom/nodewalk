import { useCallback, useEffect, useMemo, useState } from 'react'
import { GraphCanvas } from './components/GraphCanvas'
import { PlayerControls } from './components/PlayerControls'
import { StepPanel } from './components/StepPanel'
import { Toolbar } from './components/Toolbar'
import { AlgorithmPicker } from './components/AlgorithmPicker'
import { useGraphEditor } from './hooks/useGraphEditor'
import { usePlayer } from './hooks/usePlayer'
import { algorithms } from './core/algorithms'
import { EXAMPLE_GRAPHS } from './data/examples'
import type { AlgorithmDefinition } from './core/algorithms'
import type { ExampleGraph } from './data/examples'

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  const tag = element?.tagName?.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(element?.isContentEditable)
}

function App() {
  const {
    graph,
    mode,
    selectedNodeId,
    selectedEdgeId,
    draggingNodeId,
    pendingEdgeSourceId,
    pendingEdgePointer,
    canUndo,
    canRedo,
    setMode,
    selectNode,
    selectEdge,
    createNodeAt,
    startDraggingNode,
    moveDraggedNode,
    stopDraggingNode,
    deleteSelected,
    handleNodeClickInEdgeMode: handleNodeClickInEdgeModeRaw,
    updatePendingEdgePointer,
    cancelPendingEdge,
    setEdgeWeight,
    setDirected,
    setWeighted,
    clearGraph,
    loadGraph,
    undo,
    redo,
  } = useGraphEditor()

  const {
    state: playerState,
    currentStep,
    load,
    play,
    pause,
    next,
    prev,
    reset,
    setSpeed,
    goto,
  } = usePlayer()

  const [startNodeId, setStartNodeId] = useState<string | null>(null)
  const [targetNodeId, setTargetNodeId] = useState<string | null>(null)
  const [pickingNodeRole, setPickingNodeRole] = useState<'start' | 'target' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const hasSteps = playerState.steps.length > 0
  const isAnimating = playerState.status === 'playing' || playerState.index > -1
  const isReadOnly = isAnimating

  // Se o usuário editar o grafo, descarta passos carregados para não animar grafo desatualizado.
  const discardStepsIfNeeded = useCallback(() => {
    if (hasSteps) {
      load([])
    }
  }, [hasSteps, load])

  const guardEdit = useCallback(
    <Args extends unknown[]>(fn: (...args: Args) => void) =>
      (...args: Args) => {
        if (isReadOnly) return
        discardStepsIfNeeded()
        fn(...args)
      },
    [discardStepsIfNeeded, isReadOnly],
  )

  // Wrappers de edição (bloqueiam em read-only e descartam passos carregados).
  const handleCreateNode = useMemo(() => guardEdit(createNodeAt), [guardEdit, createNodeAt])
  const handleStartDragNode = useMemo(() => guardEdit(startDraggingNode), [guardEdit, startDraggingNode])
  const handleMoveDragNode = useMemo(() => guardEdit(moveDraggedNode), [guardEdit, moveDraggedNode])
  const handleStopDragNode = useMemo(() => guardEdit(stopDraggingNode), [guardEdit, stopDraggingNode])
  const handleDeleteSelected = useMemo(() => guardEdit(deleteSelected), [guardEdit, deleteSelected])
  const handleNodeClickInEdgeMode = useMemo(
    () => guardEdit(handleNodeClickInEdgeModeRaw),
    [guardEdit, handleNodeClickInEdgeModeRaw],
  )
  const handleSetEdgeWeight = useMemo(() => guardEdit(setEdgeWeight), [guardEdit, setEdgeWeight])

  const handleSetDirected = useCallback(() => {
    if (isReadOnly) return
    discardStepsIfNeeded()
    setDirected(!graph.directed)
  }, [discardStepsIfNeeded, graph.directed, isReadOnly, setDirected])

  const handleSetWeighted = useCallback(() => {
    if (isReadOnly) return
    discardStepsIfNeeded()
    setWeighted(!graph.weighted)
  }, [discardStepsIfNeeded, graph.weighted, isReadOnly, setWeighted])

  const handleClearGraph = useCallback(() => {
    if (isReadOnly) return
    discardStepsIfNeeded()
    clearGraph()
    setStartNodeId(null)
    setTargetNodeId(null)
    setPickingNodeRole(null)
    setNotice(null)
  }, [clearGraph, discardStepsIfNeeded, isReadOnly])

  // Início/destino só valem enquanto existirem no grafo atual (evita referências órfãs).
  const validStartNodeId =
    startNodeId && graph.nodes.some((node) => node.id === startNodeId) ? startNodeId : null
  const validTargetNodeId =
    targetNodeId && graph.nodes.some((node) => node.id === targetNodeId) ? targetNodeId : null

  const handleEnableWeights = useCallback(() => {
    if (isReadOnly || graph.weighted) return
    discardStepsIfNeeded()
    setWeighted(true)
  }, [discardStepsIfNeeded, graph.weighted, isReadOnly, setWeighted])

  const handleLoadExample = useCallback(
    (example: ExampleGraph) => {
      if (isReadOnly) return
      const hasContent = graph.nodes.length > 0 || graph.edges.length > 0
      if (hasContent) {
        const confirmed = window.confirm(
          `Carregar o exemplo "${example.name}"? O grafo atual será substituído.`,
        )
        if (!confirmed) return
      }

      loadGraph(example.graph)
      load([])
      reset()
      setStartNodeId(null)
      setTargetNodeId(null)
      setPickingNodeRole(null)
      setNotice(`Exemplo "${example.name}" carregado.`)
    },
    [graph.edges.length, graph.nodes.length, isReadOnly, load, loadGraph, reset],
  )

  const handleBackToEdit = useCallback(() => {
    reset()
    load([])
    setPickingNodeRole(null)
    setNotice(null)
  }, [load, reset])

  const handleRunAlgorithm = useCallback(
    (
      algorithm: AlgorithmDefinition,
      resolvedStartNodeId?: string,
      resolvedTargetNodeId?: string,
    ) => {
      const startNode = resolvedStartNodeId ?? validStartNodeId ?? undefined
      if (resolvedStartNodeId && resolvedStartNodeId !== validStartNodeId) {
        setStartNodeId(resolvedStartNodeId)
      }
      const targetNode = algorithm.requires.targetNode
        ? (resolvedTargetNodeId ?? validTargetNodeId ?? undefined)
        : undefined
      if (
        algorithm.requires.targetNode &&
        resolvedTargetNodeId &&
        resolvedTargetNodeId !== validTargetNodeId
      ) {
        setTargetNodeId(resolvedTargetNodeId)
      }
      const steps = algorithm.run(graph, { startNode, targetNode })
      load(steps)
      // Começa no primeiro passo para feedback imediato.
      goto(0)
    },
    [goto, graph, load, validStartNodeId, validTargetNodeId],
  )

  // Clique no canvas para escolher nó inicial/destino (quando solicitado pelo picker).
  const handleSelectNode = useCallback(
    (nodeId: string | null) => {
      if (pickingNodeRole && nodeId) {
        if (pickingNodeRole === 'start') setStartNodeId(nodeId)
        else setTargetNodeId(nodeId)
        setPickingNodeRole(null)
        setNotice(null)
      }
      selectNode(nodeId)
    },
    [pickingNodeRole, selectNode],
  )

  // Atalhos globais de teclado (desativados enquanto digita em inputs).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      const key = event.key.toLowerCase()
      const ctrlOrMeta = event.ctrlKey || event.metaKey

      // Desfazer / refazer (somente no modo edição).
      if (ctrlOrMeta && key === 'z') {
        if (isReadOnly) return
        event.preventDefault()
        if (event.shiftKey) {
          if (canRedo) redo()
        } else if (canUndo) {
          undo()
        }
        return
      }
      if (ctrlOrMeta && key === 'y') {
        if (isReadOnly) return
        event.preventDefault()
        if (canRedo) redo()
        return
      }

      if (ctrlOrMeta || event.altKey) return

      // Atalhos de modo só fazem sentido na edição.
      if (!isReadOnly) {
        if (key === 'n') {
          event.preventDefault()
          setMode('node')
          return
        }
        if (key === 'e') {
          event.preventDefault()
          setMode('edge')
          return
        }
        if (key === 's') {
          event.preventDefault()
          setMode('select')
          return
        }
        if (key === 'escape' && pickingNodeRole) {
          event.preventDefault()
          setPickingNodeRole(null)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canRedo, canUndo, isReadOnly, pickingNodeRole, redo, setMode, undo])

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      <header className="flex flex-col gap-3 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur xl:flex-row xl:items-start xl:justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-slate-50">Nodewalk</h1>
          <span className="text-sm text-slate-400">
            {graph.nodes.length} nó(s) · {graph.edges.length} aresta(s)
          </span>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
          <div className={isReadOnly ? 'pointer-events-none opacity-50' : ''}>
            <Toolbar
              mode={mode}
              directed={graph.directed}
              weighted={graph.weighted}
              examples={EXAMPLE_GRAPHS}
              onModeChange={setMode}
              onToggleDirected={handleSetDirected}
              onToggleWeighted={handleSetWeighted}
              onClearGraph={handleClearGraph}
              onLoadExample={handleLoadExample}
            />
          </div>

          <AlgorithmPicker
            algorithms={algorithms}
            graph={graph}
            startNodeId={validStartNodeId}
            targetNodeId={validTargetNodeId}
            disabled={isReadOnly}
            onPickStartNode={() => {
              setPickingNodeRole('start')
              setMode('select')
            }}
            onClearStartNode={() => setStartNodeId(null)}
            onPickTargetNode={() => {
              setPickingNodeRole('target')
              setMode('select')
            }}
            onClearTargetNode={() => setTargetNodeId(null)}
            onEnableWeights={handleEnableWeights}
            onRun={handleRunAlgorithm}
            onNotice={setNotice}
          />
        </div>
      </header>

      {notice && !isReadOnly && (
        <div className="flex items-center justify-between gap-3 border-b border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100">
          <p>{notice}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 rounded border border-cyan-400/30 px-2 py-0.5 text-xs text-cyan-100 hover:bg-cyan-400/10"
          >
            Fechar
          </button>
        </div>
      )}

      {isReadOnly && (
        <div className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-100">
          <p>
            Modo visualização: a animação está ativa. A edição do grafo está bloqueada para evitar
            inconsistências.
          </p>
          <button
            type="button"
            onClick={handleBackToEdit}
            className="shrink-0 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-100 hover:bg-amber-400/20"
          >
            Voltar a editar
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <main className="relative min-h-[320px] min-w-0 flex-1">
            <GraphCanvas
              graph={graph}
              mode={mode}
              selectedNodeId={selectedNodeId}
              selectedEdgeId={selectedEdgeId}
              draggingNodeId={draggingNodeId}
              pendingEdgeSourceId={pendingEdgeSourceId}
              pendingEdgePointer={pendingEdgePointer}
              activeStep={currentStep}
              readOnly={isReadOnly}
              startNodeId={validStartNodeId}
              targetNodeId={validTargetNodeId}
              onSelectNode={handleSelectNode}
              onSelectEdge={selectEdge}
              onCreateNode={handleCreateNode}
              onStartDragNode={handleStartDragNode}
              onMoveDragNode={handleMoveDragNode}
              onStopDragNode={handleStopDragNode}
              onDeleteSelected={handleDeleteSelected}
              onNodeClickInEdgeMode={handleNodeClickInEdgeMode}
              onUpdatePendingEdgePointer={updatePendingEdgePointer}
              onCancelPendingEdge={cancelPendingEdge}
              onSetEdgeWeight={handleSetEdgeWeight}
            />

            {!isReadOnly && (
              <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-400 backdrop-blur">
                <p>
                  <span className="text-slate-300">Dica:</span>{' '}
                  {pickingNodeRole === 'start'
                    ? 'clique em um nó para defini-lo como nó inicial.'
                    : pickingNodeRole === 'target'
                      ? 'clique em um nó para defini-lo como nó destino.'
                      : mode === 'node'
                      ? 'clique no canvas para criar um nó.'
                      : mode === 'select'
                        ? 'arraste um nó para mover. Delete remove nó/aresta selecionada.'
                        : pendingEdgeSourceId
                          ? 'escolha o nó de destino (clique no vazio ou Esc para cancelar).'
                          : 'clique em um nó e depois em outro para criar uma aresta.'}
                </p>
              </div>
            )}
          </main>

          <StepPanel step={currentStep} stepIndex={playerState.index} totalSteps={playerState.steps.length} />
        </div>

        <PlayerControls
          status={playerState.status}
          speed={playerState.speed}
          stepIndex={playerState.index}
          totalSteps={playerState.steps.length}
          hasSteps={hasSteps}
          onPlay={play}
          onPause={pause}
          onNext={next}
          onPrev={prev}
          onReset={reset}
          onSetSpeed={setSpeed}
          onGoto={goto}
        />
      </div>
    </div>
  )
}

export default App
