import type { AlgorithmStep, PriorityQueueStepEntry, QueueEntry } from '../core/types'

interface StepPanelProps {
  step: AlgorithmStep | null
  stepIndex: number
  totalSteps: number
}

function formatDistance(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  if (Number.isNaN(value)) return '-'
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

function EmptyState() {
  return (
    <div className="space-y-2 text-sm text-slate-400">
      <p className="font-medium text-slate-200">Nenhum passo ativo</p>
      <p>
        Quando um algoritmo for executado, esta área vai mostrar a explicação de cada passo e as
        estruturas (fila, pilha, distâncias).
      </p>
      <p className="text-slate-500">
        Dica: escolha um algoritmo e clique em <span className="text-slate-300">Executar</span>.
      </p>
    </div>
  )
}

function isPriorityQueueEntry(entry: QueueEntry): entry is PriorityQueueStepEntry {
  return typeof entry !== 'string'
}

function QueueView({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <span className="text-xs text-slate-500">(vazia)</span>
  }
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1 text-[10px] text-slate-500">
        <span>frente</span>
        <span className="flex-1" />
        <span>fim</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => (
          <div key={`${item}-${index}`} className="flex items-center gap-1.5">
            <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-sky-700/60 bg-sky-950/40 px-2 py-0.5 font-mono text-xs text-sky-100">
              {item}
            </span>
            {index < items.length - 1 && <span className="text-slate-600">→</span>}
          </div>
        ))}
      </div>
    </div>
  )
}

function PriorityQueueView({ entries }: { entries: PriorityQueueStepEntry[] }) {
  if (entries.length === 0) {
    return <span className="text-xs text-slate-500">(vazia)</span>
  }

  const sorted = [...entries].sort(
    (a, b) => a.distance - b.distance || a.nodeId.localeCompare(b.nodeId),
  )

  return (
    <div className="space-y-1">
      <div className="text-[10px] text-slate-500">menor distância no topo</div>
      <div className="flex flex-col gap-1">
        {sorted.map((entry, index) => {
          const isNext = index === 0
          return (
            <div
              key={entry.nodeId}
              className={`flex items-center justify-between rounded-md border px-2 py-1 font-mono text-xs ${
                isNext
                  ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-100'
                  : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {entry.nodeId}
                {isNext && (
                  <span className="text-[9px] uppercase tracking-wide text-cyan-300">próximo</span>
                )}
              </span>
              <span className="tabular-nums">{formatDistance(entry.distance)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function StackView({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <span className="text-xs text-slate-500">(vazia)</span>
  }
  // Topo da pilha = último elemento; renderiza vertical com topo em cima.
  const topToBottom = [...items].reverse()
  return (
    <div className="space-y-1">
      <div className="text-[10px] text-slate-500">topo</div>
      <div className="flex flex-col gap-1.5">
        {topToBottom.map((item, index) => {
          const isTop = index === 0
          return (
            <div
              key={`${item}-${index}`}
              className={`flex items-center justify-between rounded-md border px-2 py-1 font-mono text-xs ${
                isTop
                  ? 'border-amber-500/50 bg-amber-500/10 text-amber-100'
                  : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              <span>{item}</span>
              {isTop && <span className="text-[10px] uppercase tracking-wide text-amber-300">topo</span>}
            </div>
          )
        })}
      </div>
      <div className="text-[10px] text-slate-500">base</div>
    </div>
  )
}

function DistanceTable({
  distances,
  previous,
}: {
  distances: Record<string, number>
  previous: Record<string, string | null> | null
}) {
  const nodeIds = Array.from(
    new Set([...Object.keys(distances), ...(previous ? Object.keys(previous) : [])]),
  ).sort()

  if (nodeIds.length === 0) {
    return <span className="text-xs text-slate-500">Sem dados.</span>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="border-b border-slate-800 px-2 py-1 font-medium">Nó</th>
            <th className="border-b border-slate-800 px-2 py-1 font-medium">Distância</th>
            {previous && (
              <th className="border-b border-slate-800 px-2 py-1 font-medium">Predecessor</th>
            )}
          </tr>
        </thead>
        <tbody>
          {nodeIds.map((nodeId) => (
            <tr key={nodeId}>
              <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-200">
                {nodeId}
              </td>
              <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-300">
                {formatDistance(distances[nodeId] ?? Infinity)}
              </td>
              {previous && (
                <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-400">
                  {previous[nodeId] ?? '—'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function KeyValueTable({
  entries,
  keyLabel,
  valueLabel,
}: {
  entries: Array<[string, number]>
  keyLabel: string
  valueLabel: string
}) {
  if (entries.length === 0) {
    return <span className="text-xs text-slate-500">Sem dados.</span>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="border-b border-slate-800 px-2 py-1 font-medium">{keyLabel}</th>
            <th className="border-b border-slate-800 px-2 py-1 font-medium">{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key}>
              <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-200">{key}</td>
              <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-300">
                {formatDistance(value)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function getPreviousRecord(
  extra: Record<string, unknown> | undefined,
  key: string,
): Record<string, string | null> | null {
  if (!extra) return null
  const raw = extra[key]
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const result: Record<string, string | null> = {}
  for (const [entryKey, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === null || typeof value === 'string') result[entryKey] = value
  }
  return Object.keys(result).length > 0 ? result : null
}

function getNumberRecord(extra: Record<string, unknown> | undefined, key: string): Record<string, number> | null {
  if (!extra) return null
  const raw = extra[key]
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const entries = Object.entries(raw as Record<string, unknown>)
  const result: Record<string, number> = {}
  for (const [entryKey, value] of entries) {
    if (typeof value === 'number') result[entryKey] = value
  }
  return Object.keys(result).length > 0 ? result : null
}

export function StepPanel({ step, stepIndex, totalSteps }: StepPanelProps) {
  const levels = getNumberRecord(step?.structures?.extra, 'levels')
  const discovery = getNumberRecord(step?.structures?.extra, 'discovery')
  const finish = getNumberRecord(step?.structures?.extra, 'finish')
  const previous = getPreviousRecord(step?.structures?.extra, 'previous')
  const queueEntries = step?.structures?.queue
  const usesPriorityQueue =
    queueEntries !== undefined && (queueEntries.some(isPriorityQueueEntry) || previous !== null)

  // Mescla tempos de descoberta/término por nó para exibição.
  const dfsTimes = (() => {
    if (!discovery && !finish) return null
    const keys = Array.from(new Set([...(discovery ? Object.keys(discovery) : []), ...(finish ? Object.keys(finish) : [])])).sort()
    return keys.map((key) => ({
      key,
      discovery: discovery?.[key],
      finish: finish?.[key],
    }))
  })()

  return (
    <aside className="flex min-h-0 w-full flex-col border-t border-slate-800 bg-slate-950/70 lg:w-80 lg:border-t-0 lg:border-l">
      <div className="border-b border-slate-800 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Passo a passo</h2>
          <span className="text-xs tabular-nums text-slate-400">
            {stepIndex >= 0 ? stepIndex + 1 : 0}/{totalSteps}
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4">
        {!step ? (
          <EmptyState />
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                  {step.type}
                </span>
                {typeof step.line === 'number' && (
                  <span className="text-[11px] text-slate-500">linha {step.line}</span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-200">{step.message}</p>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Estruturas</h3>

              {queueEntries && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-300">
                    {usesPriorityQueue ? 'Fila de prioridade' : 'Fila'}
                  </p>
                  {usesPriorityQueue ? (
                    <PriorityQueueView entries={queueEntries.filter(isPriorityQueueEntry)} />
                  ) : (
                    <QueueView
                      items={queueEntries.filter((entry): entry is string => typeof entry === 'string')}
                    />
                  )}
                </div>
              )}

              {step.structures?.stack && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-300">Pilha</p>
                  <StackView items={step.structures.stack} />
                </div>
              )}

              {step.structures?.distances && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">Distâncias</p>
                  <DistanceTable distances={step.structures.distances} previous={previous} />
                </div>
              )}

              {levels && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">Nível (BFS)</p>
                  <KeyValueTable
                    entries={Object.entries(levels).sort(([a], [b]) => a.localeCompare(b))}
                    keyLabel="Nó"
                    valueLabel="Nível"
                  />
                </div>
              )}

              {dfsTimes && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">Tempos (DFS)</p>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="text-left text-slate-400">
                          <th className="border-b border-slate-800 px-2 py-1 font-medium">Nó</th>
                          <th className="border-b border-slate-800 px-2 py-1 font-medium">Descoberta</th>
                          <th className="border-b border-slate-800 px-2 py-1 font-medium">Término</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dfsTimes.map((row) => (
                          <tr key={row.key}>
                            <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-200">{row.key}</td>
                            <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-300">
                              {typeof row.discovery === 'number' ? row.discovery : '-'}
                            </td>
                            <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-300">
                              {typeof row.finish === 'number' ? row.finish : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {!step.structures?.queue &&
                !step.structures?.stack &&
                !step.structures?.distances &&
                !levels &&
                !dfsTimes && <p className="text-xs text-slate-500">Nenhuma estrutura auxiliar neste passo.</p>}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
