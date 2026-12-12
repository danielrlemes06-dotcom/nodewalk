import { useMemo, useState } from 'react'
import type { Graph } from '../core/types'
import type { AlgorithmDefinition } from '../core/algorithms'
import { validateAlgorithmRequirements } from '../core/algorithms'

interface AlgorithmPickerProps {
  algorithms: AlgorithmDefinition[]
  graph: Graph
  startNodeId: string | null
  disabled?: boolean
  onPickStartNode: () => void
  onClearStartNode: () => void
  onRun: (algorithm: AlgorithmDefinition, startNodeId?: string) => void
  onNotice?: (message: string) => void
}

export function AlgorithmPicker({
  algorithms,
  graph,
  startNodeId,
  disabled = false,
  onPickStartNode,
  onClearStartNode,
  onRun,
  onNotice,
}: AlgorithmPickerProps) {
  const [selectedId, setSelectedId] = useState<string>(algorithms[0]?.id ?? '')
  const [messages, setMessages] = useState<string[]>([])

  const selectedAlgorithm = useMemo(
    () => algorithms.find((algorithm) => algorithm.id === selectedId) ?? algorithms[0] ?? null,
    [algorithms, selectedId],
  )

  const startNodeLabel = useMemo(() => {
    if (!startNodeId) return null
    return graph.nodes.find((node) => node.id === startNodeId)?.label ?? startNodeId
  }, [graph.nodes, startNodeId])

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

    const validation = validateAlgorithmRequirements(selectedAlgorithm, graph, {
      startNode: resolvedStartNodeId,
    })
    if (!validation.ok) {
      // Não bloqueia por falta de nó inicial quando já conseguimos resolver automaticamente;
      // mantém validação para outros casos (grafo vazio, tipo de grafo etc.).
      setMessages(validation.errors)
      return
    }
    setMessages([])
    onRun(selectedAlgorithm, resolvedStartNodeId)
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <span className="text-slate-400">Algoritmo</span>
          <select
            value={selectedAlgorithm?.id ?? ''}
            onChange={(event) => {
              setSelectedId(event.target.value)
              setMessages([])
            }}
            disabled={disabled || algorithms.length === 0}
            className="min-w-44 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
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
        <p className="text-xs text-slate-400">{selectedAlgorithm.description}</p>
      )}

      {selectedAlgorithm?.requires.startNode && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Nó inicial:</span>
          <span className={startNodeLabel ? 'font-medium text-cyan-300' : 'text-amber-300'}>
            {startNodeLabel ?? 'nenhum selecionado (usará o primeiro nó)'}
          </span>
          <button
            type="button"
            onClick={onPickStartNode}
            disabled={disabled}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            title="Clique em um nó no canvas para defini-lo como inicial"
          >
            Escolher no canvas
          </button>
          {startNodeId && (
            <button
              type="button"
              onClick={onClearStartNode}
              disabled={disabled}
              className="rounded border border-slate-700 bg-transparent px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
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
        </div>
      )}
    </div>
  )
}
