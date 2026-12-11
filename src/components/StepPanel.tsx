import type { AlgorithmStep } from '../core/types'

interface StepPanelProps {
  step: AlgorithmStep | null
  stepIndex: number
  totalSteps: number
}

function formatDistance(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  if (Number.isNaN(value)) return '-'
  // Mostra inteiro sem casas desnecessárias.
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
        Dica: nos próximos dias você poderá escolher um algoritmo e pressionar <span className="text-slate-300">Play</span>.
      </p>
    </div>
  )
}

function Chips({ items, emptyLabel }: { items: string[]; emptyLabel: string }) {
  if (items.length === 0) {
    return <span className="text-xs text-slate-500">{emptyLabel}</span>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, index) => (
        <span
          key={`${item}-${index}`}
          className="inline-flex min-w-6 items-center justify-center rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-200"
        >
          {item}
        </span>
      ))}
    </div>
  )
}

function DistancesTable({ distances }: { distances: Record<string, number> }) {
  const entries = Object.entries(distances).sort(([a], [b]) => a.localeCompare(b))
  if (entries.length === 0) {
    return <span className="text-xs text-slate-500">Sem distâncias.</span>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="border-b border-slate-800 px-2 py-1 font-medium">Nó</th>
            <th className="border-b border-slate-800 px-2 py-1 font-medium">Distância</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([nodeId, distance]) => (
            <tr key={nodeId}>
              <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-200">{nodeId}</td>
              <td className="border-b border-slate-900 px-2 py-1 font-mono text-slate-300">
                {formatDistance(distance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function StepPanel({ step, stepIndex, totalSteps }: StepPanelProps) {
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

              {step.structures?.queue && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">Fila</p>
                  <Chips items={step.structures.queue} emptyLabel="(vazia)" />
                </div>
              )}

              {step.structures?.stack && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">Pilha</p>
                  <Chips items={step.structures.stack} emptyLabel="(vazia)" />
                </div>
              )}

              {step.structures?.distances && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">Distâncias</p>
                  <DistancesTable distances={step.structures.distances} />
                </div>
              )}

              {!step.structures?.queue && !step.structures?.stack && !step.structures?.distances && (
                <p className="text-xs text-slate-500">Nenhuma estrutura auxiliar neste passo.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
