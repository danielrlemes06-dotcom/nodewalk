import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { FileMenu } from './components/FileMenu'
import { GraphCanvas } from './components/GraphCanvas'
import type { GraphCanvasHandle } from './components/GraphCanvas'
import { PlayerControls } from './components/PlayerControls'
import { SidePanel } from './components/SidePanel'
import type { SidePanelTab } from './components/SidePanel'
import { Toolbar } from './components/Toolbar'
import { AlgorithmPicker } from './components/AlgorithmPicker'
import { useGraphEditor } from './hooks/useGraphEditor'
import { usePlayer } from './hooks/usePlayer'
import { useTheme } from './hooks/useTheme'
import { algorithms } from './core/algorithms'
import { isPlayerReadOnly } from './core/player'
import { parseGraphFileText, serializeGraphFile } from './core/utils/graphFile'
import {
  SHARE_MAX_LENGTH,
  decodeGraphShareHash,
  encodeGraphShareHash,
} from './core/utils/shareLink'
import { EXAMPLE_GRAPHS } from './data/examples'
import type { AlgorithmDefinition } from './core/algorithms'
import type { ExampleGraph } from './data/examples'

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.42 7.42 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  )
}

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  const tag = element?.tagName?.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(element?.isContentEditable)
}

const THEME_BUTTON_CLASS =
  'rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)]'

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
  const [selectedAlgorithmId, setSelectedAlgorithmId] = useState(algorithms[0]?.id ?? '')
  const [sideTab, setSideTab] = useState<SidePanelTab>('step')
  const [importErrors, setImportErrors] = useState<string[]>([])
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const canvasRef = useRef<GraphCanvasHandle | null>(null)
  const { theme, toggleTheme } = useTheme()

  const selectedAlgorithm = useMemo(
    () => algorithms.find((algorithm) => algorithm.id === selectedAlgorithmId) ?? algorithms[0] ?? null,
    [selectedAlgorithmId],
  )

  const hasSteps = playerState.steps.length > 0
  const isReadOnly = isPlayerReadOnly(playerState)
  const isEmptyGraph = graph.nodes.length === 0 && graph.edges.length === 0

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

  const handleExportGraph = useCallback(() => {
    if (isReadOnly) return
    const blob = new Blob([serializeGraphFile(graph)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'nodewalk-grafo.json'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    setImportErrors([])
    setNotice('Grafo exportado como nodewalk-grafo.json.')
  }, [graph, isReadOnly])

  const handleImportFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget
      const file = input.files?.[0] ?? null
      // Permite selecionar o mesmo arquivo novamente depois de corrigir o conteúdo.
      input.value = ''
      if (!file || isReadOnly) return

      let parsed
      try {
        parsed = parseGraphFileText(await file.text())
      } catch {
        setImportErrors(['Não foi possível ler o arquivo. Verifique o acesso e tente novamente.'])
        setNotice(null)
        return
      }

      if (!parsed.ok) {
        setImportErrors(parsed.errors)
        setNotice(null)
        return
      }

      const hasContent = graph.nodes.length > 0 || graph.edges.length > 0
      if (hasContent) {
        const confirmed = window.confirm(
          'Importar este grafo? O grafo atual será substituído.',
        )
        if (!confirmed) return
      }

      loadGraph(parsed.graph)
      load([])
      reset()
      setStartNodeId(null)
      setTargetNodeId(null)
      setPickingNodeRole(null)
      setImportErrors([])
      setNotice(`Grafo importado de "${file.name}".`)
    },
    [graph.edges.length, graph.nodes.length, isReadOnly, load, loadGraph, reset],
  )

  const handleCopyLink = useCallback(async () => {
    if (isEmptyGraph) {
      setNotice('O grafo está vazio; adicione nós antes de compartilhar.')
      return
    }

    try {
      const encoded = await encodeGraphShareHash(graph)
      const url = `${window.location.origin}${window.location.pathname}${window.location.search}${encoded.hash}`

      if (encoded.tooLong || url.length > SHARE_MAX_LENGTH) {
        setNotice(
          'O grafo é grande demais para um link (mais de 8 KB). Exporte como JSON.',
        )
        return
      }

      try {
        await navigator.clipboard.writeText(url)
        setNotice('Link copiado para a área de transferência.')
      } catch {
        window.prompt('Copie o link do grafo:', url)
        setNotice('Link gerado. Copie manualmente na janela exibida.')
      }
    } catch {
      setNotice('Não foi possível gerar o link de compartilhamento.')
    }
  }, [graph, isEmptyGraph])

  const handleExportPng = useCallback(async () => {
    const result = await canvasRef.current?.exportPng()
    if (!result) return
    setNotice(
      result.ok
        ? 'Imagem PNG exportada como nodewalk-grafo.png.'
        : result.error,
    )
  }, [])

  // Carrega o grafo compartilhado no hash da URL; hash inválido é ignorado.
  useEffect(() => {
    const hash = window.location.hash
    if (!hash.startsWith('#g=')) return

    let cancelled = false
    void decodeGraphShareHash(hash).then((result) => {
      if (cancelled || !result.ok) return
      loadGraph(result.graph)
      load([])
      reset()
      setStartNodeId(null)
      setTargetNodeId(null)
      setPickingNodeRole(null)
      setImportErrors([])
      setNotice('Grafo carregado a partir do link compartilhado.')
    })

    return () => {
      cancelled = true
    }
  }, [load, loadGraph, reset])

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
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--surface-app)] text-[var(--text-primary)]">
      <header className="shrink-0 border-b border-[var(--border-default)] bg-[var(--surface-app)] px-3 py-2 sm:px-4 sm:py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">Nodewalk</h1>
            <span className="text-sm text-[var(--text-muted)]">
              {graph.nodes.length} nó(s) · {graph.edges.length} aresta(s)
            </span>
            <a
              href="https://github.com/danielrlemes06-dotcom/nodewalk"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              title="Abrir o repositório do Nodewalk no GitHub"
            >
              <GitHubIcon />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <FileMenu
              onExportJson={handleExportGraph}
              onImportJson={() => fileInputRef.current?.click()}
              onCopyLink={() => {
                void handleCopyLink()
              }}
              onExportPng={() => {
                void handleExportPng()
              }}
              exportJsonDisabled={isReadOnly}
              importJsonDisabled={isReadOnly}
              copyLinkDisabled={isEmptyGraph}
              exportPngDisabled={graph.nodes.length === 0}
            />
            <button
              type="button"
              onClick={toggleTheme}
              className={THEME_BUTTON_CLASS}
              aria-label={theme === 'dark' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'}
              title={theme === 'dark' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
              aria-hidden="true"
              tabIndex={-1}
            />
          </div>
        </div>

        <div className="mt-3 flex min-w-0 flex-col gap-3 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1 overflow-x-auto pb-1">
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
          </div>

          <div className="min-w-0 shrink-0">
            <AlgorithmPicker
              algorithms={algorithms}
              graph={graph}
              selectedAlgorithmId={selectedAlgorithmId}
              onSelectAlgorithm={setSelectedAlgorithmId}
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
        </div>
      </header>

      {importErrors.length > 0 && (
        <div
          role="alert"
          className="flex shrink-0 items-start justify-between gap-3 border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-200"
        >
          <div>
            <p className="font-medium">Não foi possível importar o grafo:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
              {importErrors.map((message, index) => (
                <li key={`${index}-${message}`}>{message}</li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => setImportErrors([])}
            className="shrink-0 rounded border border-rose-400/30 px-2 py-0.5 text-xs text-rose-200 hover:bg-rose-400/10"
          >
            Fechar
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center justify-between gap-3 border-b border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100"
        >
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
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-100">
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

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          <main className="relative h-[55vh] min-h-[320px] shrink-0 lg:h-auto lg:min-h-0 lg:flex-1">
            <GraphCanvas
              ref={canvasRef}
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

            {!isReadOnly && graph.nodes.length > 0 && (
              <div className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-8rem)] rounded-md border border-[var(--border-default)] bg-[var(--surface-panel)] px-3 py-2 text-xs text-[var(--text-muted)] backdrop-blur">
                <p>
                  <span className="text-[var(--text-secondary)]">Dica:</span>{' '}
                  {pickingNodeRole === 'start'
                    ? 'clique em um nó para defini-lo como nó inicial.'
                    : pickingNodeRole === 'target'
                      ? 'clique em um nó para defini-lo como nó destino.'
                      : mode === 'node'
                      ? 'clique no canvas para criar um nó.'
                      : mode === 'select'
                        ? 'arraste um nó para mover ou o fundo para deslocar a visão. Delete remove a seleção.'
                        : pendingEdgeSourceId
                          ? 'escolha o nó de destino (clique no vazio ou Esc para cancelar).'
                          : 'clique em um nó e depois em outro para criar uma aresta.'}
                </p>
              </div>
            )}

            {!isReadOnly && isEmptyGraph && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div className="pointer-events-auto w-full max-w-sm rounded-xl border border-[var(--border-default)] bg-[var(--surface-panel)] p-5 text-center shadow-xl">
                  <p className="text-base font-semibold text-[var(--text-primary)]">Comece por aqui</p>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Clique para criar nós ou carregue um exemplo.
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    {EXAMPLE_GRAPHS.slice(0, 3).map((example) => (
                      <button
                        key={example.id}
                        type="button"
                        onClick={() => handleLoadExample(example)}
                        className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--surface-elevated)]"
                      >
                        <span className="block font-medium text-[var(--text-primary)]">
                          {example.name}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)]">
                          {example.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </main>

          <SidePanel
            tab={sideTab}
            onTabChange={setSideTab}
            algorithm={selectedAlgorithm}
            step={currentStep}
            stepIndex={playerState.index}
            totalSteps={playerState.steps.length}
          />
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
