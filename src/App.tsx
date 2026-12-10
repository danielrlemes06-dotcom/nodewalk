import { useEffect } from 'react'
import { GraphCanvas } from './components/GraphCanvas'
import { Toolbar } from './components/Toolbar'
import { useGraphEditor } from './hooks/useGraphEditor'

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  const tag = element?.tagName?.toLowerCase()
  return tag === 'input' || tag === 'textarea' || Boolean(element?.isContentEditable)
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
    handleNodeClickInEdgeMode,
    updatePendingEdgePointer,
    cancelPendingEdge,
    setEdgeWeight,
    setDirected,
    setWeighted,
    clearGraph,
    undo,
    redo,
  } = useGraphEditor()

  // Atalhos globais de teclado (desativados enquanto digita em inputs).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return

      const key = event.key.toLowerCase()
      const ctrlOrMeta = event.ctrlKey || event.metaKey

      // Desfazer / refazer
      if (ctrlOrMeta && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) {
          if (canRedo) redo()
        } else if (canUndo) {
          undo()
        }
        return
      }
      if (ctrlOrMeta && key === 'y') {
        event.preventDefault()
        if (canRedo) redo()
        return
      }

      // Não dispara atalhos de modo quando há modificadores (evita conflito com atalhos do SO).
      if (ctrlOrMeta || event.altKey) return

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
      if (key === 'escape') {
        // Cancela ação atual (ex.: criação de aresta pendente).
        if (pendingEdgeSourceId) {
          event.preventDefault()
          cancelPendingEdge()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canRedo, canUndo, cancelPendingEdge, pendingEdgeSourceId, redo, setMode, undo])

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      <header className="flex flex-col gap-3 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-slate-50">Nodewalk</h1>
          <span className="text-sm text-slate-400">
            {graph.nodes.length} nó(s) · {graph.edges.length} aresta(s)
          </span>
        </div>

        <Toolbar
          mode={mode}
          directed={graph.directed}
          weighted={graph.weighted}
          onModeChange={setMode}
          onToggleDirected={() => setDirected(!graph.directed)}
          onToggleWeighted={() => setWeighted(!graph.weighted)}
          onClearGraph={clearGraph}
        />
      </header>

      <main className="relative min-h-0 flex-1">
        <GraphCanvas
          graph={graph}
          mode={mode}
          selectedNodeId={selectedNodeId}
          selectedEdgeId={selectedEdgeId}
          draggingNodeId={draggingNodeId}
          pendingEdgeSourceId={pendingEdgeSourceId}
          pendingEdgePointer={pendingEdgePointer}
          onSelectNode={selectNode}
          onSelectEdge={selectEdge}
          onCreateNode={createNodeAt}
          onStartDragNode={startDraggingNode}
          onMoveDragNode={moveDraggedNode}
          onStopDragNode={stopDraggingNode}
          onDeleteSelected={deleteSelected}
          onNodeClickInEdgeMode={handleNodeClickInEdgeMode}
          onUpdatePendingEdgePointer={updatePendingEdgePointer}
          onCancelPendingEdge={cancelPendingEdge}
          onSetEdgeWeight={setEdgeWeight}
        />

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-400 backdrop-blur">
          <p>
            <span className="text-slate-300">Dica:</span>{' '}
            {mode === 'node' && 'clique no canvas para criar um nó.'}
            {mode === 'select' && 'arraste um nó para mover. Delete remove nó/aresta selecionada.'}
            {mode === 'edge' &&
              (pendingEdgeSourceId
                ? 'escolha o nó de destino (clique no vazio ou Esc para cancelar).'
                : 'clique em um nó e depois em outro para criar uma aresta.')}
          </p>
        </div>

        <div className="pointer-events-none absolute bottom-3 right-3 rounded-md border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-500 backdrop-blur">
          <p className="text-slate-400">Atalhos</p>
          <p>
            <span className="text-slate-300">N</span> nó · <span className="text-slate-300">E</span>{' '}
            aresta · <span className="text-slate-300">S</span> selecionar
          </p>
          <p>
            <span className="text-slate-300">Ctrl+Z</span> desfazer ·{' '}
            <span className="text-slate-300">Ctrl+Shift+Z</span> refazer
          </p>
          <p>
            <span className="text-slate-300">Esc</span> cancelar ação
          </p>
        </div>
      </main>
    </div>
  )
}

export default App
