import { useMemo, useState } from 'react'
import type { Graph } from '../core/types'
import type { AlgorithmDefinition } from '../core/algorithms'
import { validateAlgorithmRequirements } from '../core/algorithms'

interface AlgorithmPickerProps {
  algorithms: AlgorithmDefinition[]
  graph: Graph
  selectedAlgorithmId: string
  onSelectAlgorithm: (algorithmId: string) => void
  startNodeId: string | null
  targetNodeId: string | null
  disabled?: boolean
  onPickStartNode: () => void
  onClearStartNode: () => void
  onPickTargetNode: () => void
  onClearTargetNode: () => void
  onEnableWeights?: () => void
  onRun: (algorithm: AlgorithmDefinition, startNodeId?: string, targetNodeId?: string) => void
  onNotice?: (message: string) => void
}

export function AlgorithmPicker({
  algorithms,
  graph,
  selectedAlgorithmId,
  onSelectAlgorithm,
  startNodeId,
  targetNodeId,
  disabled = false,
  onPickStartNode,
  onClearStartNode,
  onPickTargetNode,
  onClearTargetNode,
  onEnableWeights,
  onRun,
  onNotice,
}: AlgorithmPickerProps) {
  const [messages, setMessages] = useState<string[]>([])

  const selectedAlgorithm = useMemo(
    () =>
      algorithms.find((algorithm) => algorithm.id === selectedAlgorithmId) ?? algorithms[0] ?? null,
    [algorithms, selectedAlgorithmId],
  )

  const startNodeLabel = useMemo(() => {
    if (!startNodeId) return null
    return graph.nodes.find((node) => node.id === startNodeId)?.label ?? startNodeId
  }, [graph.nodes, startNodeId])

  const targetNodeLabel = useMemo(() => {
    if (!targetNodeId) return null
    return graph.nodes.find((node) => node.id === targetNodeId)?.label ?? targetNodeId
  }, [graph.nodes, targetNodeId])

  const handleRun = () => {
    if (!selectedAlgorithm) {
      setMessages(['Nenhum algoritmo disponível.'])
      return
    }

    // Se o algoritmo exige nó inicial e o usuário não escolheu, usa o primeiro nó.
    let resolvedStartNodeId = startNodeId ?? undefined
    if (selectedAlgorithm.requires.startNode && !resolvedStartNodeId) {
      const firstNode = graph.nodes[0]
      if (firstNode) {
        resolvedStartNodeId = firstNode.id
        onNotice?.(`Nó inicial não escolhido. Usando ${firstNode.label} automaticamente.`)
      }
    }

    // Destino é opcional e só é considerado por algoritmos que o suportam.
    const resolvedTargetNodeId = selectedAlgorithm.requires.targetNode
      ? (targetNodeId ?? undefined)
      : undefined

    const validation = validateAlgorithmRequirements(selectedAlgorithm, graph, {
      startNode: resolvedStartNodeId,
      targetNode: resolvedTargetNodeId,
    })
    if (!validation.ok) {
      // Não bloqueia por falta de nó inicial quando já conseguimos resolver automaticamente;
      // mantém validação para outros casos (grafo vazio, tipo de grafo etc.).
      setMessages(validation.errors)
      return
    }
    setMessages([])
    onRun(selectedAlgorithm, resolvedStartNodeId, resolvedTargetNodeId)
  }

  const needsWeights = Boolean(selectedAlgorithm?.requires.weighted && !graph.weighted)

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--surface-panel)] p-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <span className="text-[var(--text-muted)]">Algoritmo</span>
          <select
            value={selectedAlgorithm?.id ?? ''}
            onChange={(event) => {
              onSelectAlgorithm(event.target.value)
              setMessages([])
            }}
            disabled={disabled || algorithms.length === 0}
            className="min-w-44 rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {algorithms.map((algorithm) => (
              <option key={algorithm.id} value={algorithm.id}>
                {algorithm.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={handleRun}
          disabled={disabled || !selectedAlgorithm}
          className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-sm font-medium text-emerald-200 transition-colors hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          title="Executar algoritmo e carregar passos no player"
        >
          Executar
        </button>
      </div>

      {selectedAlgorithm && (
        <p className="text-xs text-[var(--text-muted)]">{selectedAlgorithm.description}</p>
      )}

      {selectedAlgorithm?.requires.startNode && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Nó inicial:</span>
          <span className={startNodeLabel ? 'font-medium text-cyan-300' : 'text-amber-300'}>
            {startNodeLabel ?? 'nenhum selecionado (usará o primeiro nó)'}
          </span>
          <button
            type="button"
            onClick={onPickStartNode}
            disabled={disabled}
            className="rounded border border-[var(--border-strong)] bg-[var(--surface-input)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
            title="Clique em um nó no canvas para defini-lo como inicial"
          >
            Escolher no canvas
          </button>
          {startNodeId && (
            <button
              type="button"
              onClick={onClearStartNode}
              disabled={disabled}
              className="rounded border border-[var(--border-strong)] bg-transparent px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Limpar
            </button>
          )}
        </div>
      )}

      {selectedAlgorithm?.requires.targetNode && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Nó destino (opcional):</span>
          <span className={targetNodeLabel ? 'font-medium text-fuchsia-300' : 'text-[var(--text-muted)]'}>
            {targetNodeLabel ?? 'nenhum (mostra a árvore completa)'}
          </span>
          <button
            type="button"
            onClick={onPickTargetNode}
            disabled={disabled}
            className="rounded border border-fuchsia-500/30 bg-[var(--surface-input)] px-2 py-1 text-xs text-fuchsia-200 hover:bg-fuchsia-500/10 disabled:cursor-not-allowed disabled:opacity-40"
            title="Clique em um nó no canvas para defini-lo como destino"
          >
            Escolher no canvas
          </button>
          {targetNodeId && (
            <button
              type="button"
              onClick={onClearTargetNode}
              disabled={disabled}
              className="rounded border border-[var(--border-strong)] bg-transparent px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Limpar
            </button>
          )}
        </div>
      )}

      {messages.length > 0 && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
          <p className="font-medium">Não foi possível executar:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          {needsWeights && onEnableWeights && (
            <button
              type="button"
              onClick={() => {
                onEnableWeights()
                setMessages([])
              }}
              disabled={disabled}
              className="mt-2 rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              title="Ativar pesos neste grafo (as arestas existentes recebem peso 1)"
            >
              Ativar pesos
            </button>
          )}
        </div>
      )}
    </div>
  )
}
