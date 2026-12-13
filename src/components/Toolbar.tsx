import type { EditorMode } from '../hooks/useGraphEditor'
import type { ExampleGraph } from '../data/examples'

interface ToolbarProps {
  mode: EditorMode
  directed: boolean
  weighted: boolean
  examples: ExampleGraph[]
  onModeChange: (mode: EditorMode) => void
  onToggleDirected: () => void
  onToggleWeighted: () => void
  onClearGraph: () => void
  onLoadExample: (example: ExampleGraph) => void
}

const MODE_OPTIONS: Array<{ value: EditorMode; label: string; title: string }> = [
  { value: 'select', label: 'Selecionar', title: 'Selecionar e mover nós' },
  { value: 'node', label: 'Nó', title: 'Clique no canvas para criar nós' },
  { value: 'edge', label: 'Aresta', title: 'Clique em um nó e depois em outro para criar aresta' },
]

export function Toolbar({
  mode,
  directed,
  weighted,
  examples,
  onModeChange,
  onToggleDirected,
  onToggleWeighted,
  onClearGraph,
  onLoadExample,
}: ToolbarProps) {
  const handleClear = () => {
    const confirmed = window.confirm('Limpar todo o grafo? Esta ação não pode ser desfeita.')
    if (confirmed) {
      onClearGraph()
    }
  }

  return (
    <div className="flex w-max min-w-full items-center gap-2">
      <div className="flex items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-input)] p-1">
        {MODE_OPTIONS.map((option) => {
          const isActive = mode === option.value
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onModeChange(option.value)}
              className={[
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150',
                isActive
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]',
              ].join(' ')}
              aria-pressed={isActive}
              title={option.title}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <div className="h-6 w-px bg-[var(--border-default)]" aria-hidden="true" />

      <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
        <span className="sr-only">Exemplos</span>
        <select
          defaultValue=""
          onChange={(event) => {
            const id = event.target.value
            const example = examples.find((item) => item.id === id)
            event.target.value = ''
            if (example) onLoadExample(example)
          }}
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:border-cyan-500"
          title="Carregar um grafo de exemplo"
        >
          <option value="">Exemplos...</option>
          {examples.map((example) => (
            <option key={example.id} value={example.id}>
              {example.name}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={onToggleDirected}
        className={[
          'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-150',
          directed
            ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
            : 'border-[var(--border-strong)] bg-[var(--surface-input)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]',
        ].join(' ')}
        aria-pressed={directed}
        title={directed ? 'Grafo direcionado (arestas com seta)' : 'Grafo não direcionado'}
      >
        {directed ? 'Direcionado' : 'Não direcionado'}
      </button>

      <button
        type="button"
        onClick={onToggleWeighted}
        className={[
          'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-150',
          weighted
            ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
            : 'border-[var(--border-strong)] bg-[var(--surface-input)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]',
        ].join(' ')}
        aria-pressed={weighted}
        title={weighted ? 'Mostrar e editar pesos das arestas' : 'Grafo sem pesos'}
      >
        {weighted ? 'Ponderado' : 'Não ponderado'}
      </button>

      <button
        type="button"
        onClick={handleClear}
        className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-sm font-medium text-rose-300 transition-colors duration-150 hover:bg-rose-500/20"
        title="Remover todos os nós e arestas"
      >
        Limpar tudo
      </button>
    </div>
  )
}
