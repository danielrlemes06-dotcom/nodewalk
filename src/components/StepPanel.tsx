import type {
  AlgorithmStep,
  EdgeQueueStepEntry,
  PriorityQueueStepEntry,
  QueueEntry,
  TreeEdgeSummary,
} from '../core/types'
import { parseSets, setColorAt } from './setPalette'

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
  return typeof entry === 'object' && entry !== null && 'nodeId' in entry
}

function isEdgeQueueEntry(entry: QueueEntry): entry is EdgeQueueStepEntry {
  return typeof entry === 'object' && entry !== null && 'edgeId' in entry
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

function EdgeQueueView({ entries }: { entries: EdgeQueueStepEntry[] }) {
  if (entries.length === 0) {
    return <span className="text-xs text-slate-500">(vazia)</span>
  }

  const sorted = [...entries].sort(
    (a, b) => a.weight - b.weight || a.edgeId.localeCompare(b.edgeId),
  )

  return (
    <div className="space-y-1">
      <div className="text-[10px] text-slate-500">menor peso no topo</div>
      <div className="flex flex-col gap-1">
        {sorted.map((entry, index) => {
          const isNext = index === 0
          const sourceLabel = entry.sourceLabel ?? entry.source
          const targetLabel = entry.targetLabel ?? entry.target
          return (
            <div
              key={entry.edgeId}
              className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1 font-mono text-xs ${
                isNext
                  ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-100'
                  : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate">
                  {sourceLabel}–{targetLabel}
                </span>
                {isNext && (
                  <span className="shrink-0 text-[9px] uppercase tracking-wide text-cyan-300">
                    próxima
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">{formatDistance(entry.weight)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SetGroupsView({ groups }: { groups: string[][] }) {
  if (groups.length === 0) {
    return <span className="text-xs text-slate-500">(sem conjuntos)</span>
  }

  return (
    <div className="space-y-1.5">
      <div className="text-[10px] text-slate-500">conjuntos disjuntos (Union-Find)</div>
      <div className="flex flex-col gap-1.5">
        {groups.map((group, index) => {
          const color = setColorAt(index)
          return (
            <div
              key={group.join('-')}
              className="flex flex-wrap items-center gap-1 rounded-md border px-2 py-1"
              style={{ borderColor: `${color}66`, backgroundColor: `${color}14` }}
            >
              {group.map((nodeId) => (
                <span
                  key={nodeId}
                  className="rounded px-1.5 py-0.5 font-mono text-[11px] font-medium"
                  style={{ backgroundColor: `${color}33`, color }}
                >
                  {nodeId}
                </span>
              ))}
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

interface TreeSummary {
  totalWeight: number | null
  edges: TreeEdgeSummary[]
}

function getTreeSummary(extra: Record<string, unknown> | undefined): TreeSummary | null {
  if (!extra) return null
  const hasTotalWeight = typeof extra.totalWeight === 'number'
  const rawEdges = extra.treeEdges
  if (!hasTotalWeight && !Array.isArray(rawEdges)) return null

  const edges: TreeEdgeSummary[] = []
  if (Array.isArray(rawEdges)) {
    for (const item of rawEdges) {
      if (!item || typeof item !== 'object') continue
      const record = item as Record<string, unknown>
      if (typeof record.edgeId !== 'string' || typeof record.weight !== 'number') continue
      const source = typeof record.source === 'string' ? record.source : ''
      const target = typeof record.target === 'string' ? record.target : ''
      edges.push({
        edgeId: record.edgeId,
        source,
        target,
        weight: record.weight,
        ...(typeof record.sourceLabel === 'string' ? { sourceLabel: record.sourceLabel } : {}),
        ...(typeof record.targetLabel === 'string' ? { targetLabel: record.targetLabel } : {}),
      })
    }
  }

  return {
    totalWeight: hasTotalWeight ? (extra.totalWeight as number) : null,
    edges,
  }
}

interface PlanarityFragment {
  index: number
  edgeLabels: string[]
  contactLabels: string[]
  admissibleFaces: number[]
  color: string
}

interface PlanarityFace {
  index: number
  boundaryLabels: string[]
}

interface PlanarityVerdict {
  planar: boolean
  reason: string | null
  type: string | null
  branchLabels: string[]
}

function getStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function getPlanarityFragments(
  extra: Record<string, unknown> | undefined,
): PlanarityFragment[] | null {
  if (!extra) return null
  const raw = extra.fragments
  if (!Array.isArray(raw) || raw.length === 0) return null

  const fragments: PlanarityFragment[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    if (typeof record.index !== 'number') continue
    const admissibleFaces = Array.isArray(record.admissibleFaces)
      ? record.admissibleFaces.filter((value): value is number => typeof value === 'number')
      : []
    fragments.push({
      index: record.index,
      edgeLabels: getStringArray(record.edgeLabels),
      contactLabels: getStringArray(record.contactLabels),
      admissibleFaces,
      color: typeof record.color === 'string' ? record.color : '#38bdf8',
    })
  }

  return fragments.length > 0 ? fragments : null
}

function getPlanarityFaces(extra: Record<string, unknown> | undefined): PlanarityFace[] | null {
  if (!extra) return null
  const raw = extra.faces
  if (!Array.isArray(raw) || raw.length === 0) return null

  const faces: PlanarityFace[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    if (typeof record.index !== 'number') continue
    faces.push({ index: record.index, boundaryLabels: getStringArray(record.boundaryLabels) })
  }

  return faces.length > 0 ? faces : null
}

function getPlanarityVerdict(
  extra: Record<string, unknown> | undefined,
): PlanarityVerdict | null {
  if (!extra) return null
  const verdict = extra.verdict
  if (verdict !== 'planar' && verdict !== 'nonplanar') return null
  return {
    planar: verdict === 'planar',
    reason: typeof extra.verdictReason === 'string' ? extra.verdictReason : null,
    type:
      extra.kuratowskiType === 'K5' || extra.kuratowskiType === 'K3,3'
        ? extra.kuratowskiType
        : null,
    branchLabels: getStringArray(extra.branchLabels),
  }
}

function FragmentListView({ fragments }: { fragments: PlanarityFragment[] }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[10px] text-slate-500">fragmentos atuais (pontes)</div>
      <div className="flex flex-col gap-1.5">
        {fragments.map((fragment) => (
          <div
            key={fragment.index}
            className="rounded-md border px-2 py-1"
            style={{ borderColor: `${fragment.color}66`, backgroundColor: `${fragment.color}12` }}
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold" style={{ color: fragment.color }}>
                Fragmento {fragment.index + 1}
              </span>
              <span className="shrink-0 text-slate-400">
                faces:{' '}
                {fragment.admissibleFaces.length > 0
                  ? fragment.admissibleFaces.map((index) => index + 1).join(', ')
                  : 'nenhuma'}
              </span>
            </div>
            {fragment.edgeLabels.length > 0 && (
              <p className="font-mono text-[11px] text-slate-300">
                {fragment.edgeLabels.join(', ')}
              </p>
            )}
            <p className="text-[10px] text-slate-400">
              contatos: {fragment.contactLabels.join(', ') || '—'}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

function FaceListView({ faces }: { faces: PlanarityFace[] }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[10px] text-slate-500">faces atuais</div>
      <div className="flex flex-col gap-1">
        {faces.map((face) => (
          <div
            key={face.index}
            className="rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1 text-[11px] text-slate-300"
          >
            <span className="font-semibold text-slate-200">Face {face.index + 1}:</span>{' '}
            <span className="font-mono">{face.boundaryLabels.join(' → ')}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function VerdictBadge({ verdict }: { verdict: PlanarityVerdict }) {
  const planar = verdict.planar
  return (
    <div
      className={`rounded-md border px-3 py-2 ${
        planar
          ? 'border-emerald-500/40 bg-emerald-500/10'
          : 'border-rose-500/40 bg-rose-500/10'
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full ${
            planar ? 'bg-emerald-400' : 'bg-rose-400'
          }`}
        />
        <p className={`text-sm font-semibold ${planar ? 'text-emerald-200' : 'text-rose-200'}`}>
          {planar ? 'Planar' : 'Não planar'}
        </p>
        {!planar && verdict.type && (
          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-200">
            {verdict.type}
          </span>
        )}
      </div>
      {verdict.reason && <p className="mt-1 text-[11px] text-slate-300">{verdict.reason}</p>}
      {verdict.branchLabels.length > 0 && (
        <p className="mt-1 font-mono text-[10px] text-slate-400">
          vértices de ramificação: {verdict.branchLabels.join(', ')}
        </p>
      )}
    </div>
  )
}

export function StepPanel({ step, stepIndex, totalSteps }: StepPanelProps) {
  const levels = getNumberRecord(step?.structures?.extra, 'levels')
  const discovery = getNumberRecord(step?.structures?.extra, 'discovery')
  const finish = getNumberRecord(step?.structures?.extra, 'finish')
  const previous = getPreviousRecord(step?.structures?.extra, 'previous')
  const sets = parseSets(step?.structures?.extra)
  const setsLabel =
    typeof step?.structures?.extra?.setsLabel === 'string'
      ? step.structures.extra.setsLabel
      : 'Grupos (Union-Find)'
  const planarityFragments = getPlanarityFragments(step?.structures?.extra)
  const planarityFaces = getPlanarityFaces(step?.structures?.extra)
  const planarityVerdict = getPlanarityVerdict(step?.structures?.extra)
  const treeSummary = step?.type === 'done' ? getTreeSummary(step?.structures?.extra) : null
  const treeProgress = step && step.type !== 'done' ? getTreeSummary(step.structures?.extra) : null
  const queueEntries = step?.structures?.queue
  const queueKind = step?.structures?.queueKind
  const edgeQueueEntries = queueEntries?.filter(isEdgeQueueEntry) ?? []
  const priorityQueueEntries = queueEntries?.filter(isPriorityQueueEntry) ?? []
  const simpleQueueEntries =
    queueEntries?.filter((entry): entry is string => typeof entry === 'string') ?? []
  const usesEdgeQueue =
    queueKind === 'priority-edges' || (queueKind === undefined && edgeQueueEntries.length > 0)
  const usesPriorityQueue =
    queueKind === 'priority-nodes' ||
    (queueKind === undefined && (priorityQueueEntries.length > 0 || previous !== null))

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

            {planarityVerdict && <VerdictBadge verdict={planarityVerdict} />}

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Estruturas</h3>

              {planarityFragments && <FragmentListView fragments={planarityFragments} />}

              {planarityFaces && <FaceListView faces={planarityFaces} />}

              {queueEntries && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-300">
                    {usesEdgeQueue
                      ? 'Fila de prioridade (arestas)'
                      : usesPriorityQueue
                        ? 'Fila de prioridade'
                        : 'Fila'}
                  </p>
                  {usesEdgeQueue ? (
                    <EdgeQueueView entries={edgeQueueEntries} />
                  ) : usesPriorityQueue ? (
                    <PriorityQueueView entries={priorityQueueEntries} />
                  ) : (
                    <QueueView items={simpleQueueEntries} />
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

              {sets && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">{setsLabel}</p>
                  <SetGroupsView groups={sets} />
                </div>
              )}

              {treeProgress && treeProgress.totalWeight !== null && (
                <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-100">
                  <p>
                    Peso acumulado da árvore:{' '}
                    <span className="font-mono font-semibold">
                      {formatDistance(treeProgress.totalWeight)}
                    </span>
                  </p>
                  <p className="text-emerald-200/80">
                    Arestas na árvore: {treeProgress.edges.length}
                  </p>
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

              {treeSummary && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
                    Resumo da árvore
                  </p>
                  <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
                    <p>
                      Peso total:{' '}
                      <span className="font-mono font-semibold">
                        {treeSummary.totalWeight === null
                          ? '—'
                          : formatDistance(treeSummary.totalWeight)}
                      </span>
                    </p>
                    <p>
                      Arestas escolhidas:{' '}
                      <span className="font-mono font-semibold">{treeSummary.edges.length}</span>
                    </p>
                    {treeSummary.edges.length > 0 ? (
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 font-mono text-[11px]">
                        {treeSummary.edges.map((edge) => (
                          <li key={edge.edgeId}>
                            {(edge.sourceLabel ?? edge.source)}–
                            {(edge.targetLabel ?? edge.target)} (peso{' '}
                            {formatDistance(edge.weight)})
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-emerald-200/80">Nenhuma aresta escolhida.</p>
                    )}
                  </div>
                </div>
              )}

              {!step.structures?.queue &&
                !step.structures?.stack &&
                !step.structures?.distances &&
                !levels &&
                !dfsTimes &&
                !sets &&
                !planarityFragments &&
                !planarityFaces &&
                !treeSummary &&
                !treeProgress && (
                  <p className="text-xs text-slate-500">Nenhuma estrutura auxiliar neste passo.</p>
                )}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
