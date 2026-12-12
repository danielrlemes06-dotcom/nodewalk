import type { AlgorithmDefinition } from '../core/algorithms'

interface AboutPanelProps {
  algorithm: AlgorithmDefinition | null
}

interface RequirementBadge {
  label: string
  active: boolean
  description: string
}

function requirementBadges(algorithm: AlgorithmDefinition): RequirementBadge[] {
  const requires = algorithm.requires
  return [
    {
      label: requires.directed ? 'Direcionado' : 'Direção livre',
      active: Boolean(requires.directed),
      description: requires.directed
        ? 'Exige um grafo direcionado.'
        : 'Aceita grafos direcionados e não direcionados.',
    },
    {
      label: requires.weighted ? 'Ponderado' : 'Pesos opcionais',
      active: Boolean(requires.weighted),
      description: requires.weighted
        ? 'As arestas precisam ter pesos válidos.'
        : 'Ignora os pesos das arestas.',
    },
    {
      label: requires.startNode ? 'Nó inicial' : 'Sem nó inicial',
      active: Boolean(requires.startNode),
      description: requires.startNode
        ? 'É preciso escolher (ou aceitar o primeiro nó) como início.'
        : 'Não depende de um nó inicial.',
    },
    {
      label: requires.targetNode ? 'Destino opcional' : 'Sem destino',
      active: Boolean(requires.targetNode),
      description: requires.targetNode
        ? 'Permite escolher um destino para destacar o caminho até ele.'
        : 'Não usa um nó destino.',
    },
  ]
}

export function AboutPanel({ algorithm }: AboutPanelProps) {
  if (!algorithm) {
    return <p className="p-4 text-sm text-slate-400">Nenhum algoritmo selecionado.</p>
  }

  return (
    <div className="space-y-4 p-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-slate-100">{algorithm.name}</h2>
        <p className="text-sm leading-relaxed text-slate-300">{algorithm.summary}</p>
      </div>

      <div className="rounded-md border border-slate-700 bg-slate-800/50 px-3 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Complexidade
        </p>
        <p className="mt-1 font-mono text-sm text-cyan-200">{algorithm.complexity}</p>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Requisitos
        </h3>
        <div className="flex flex-col gap-2">
          {requirementBadges(algorithm).map((badge) => (
            <div key={badge.label} className="flex items-start gap-2 text-xs">
              <span
                className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-medium ${
                  badge.active
                    ? 'bg-cyan-500/15 text-cyan-200'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {badge.label}
              </span>
              <span className="text-slate-400">{badge.description}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
