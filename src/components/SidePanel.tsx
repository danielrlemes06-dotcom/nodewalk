import type { AlgorithmDefinition } from '../core/algorithms'
import type { AlgorithmStep } from '../core/types'
import { AboutPanel } from './AboutPanel'
import { PseudocodePanel } from './PseudocodePanel'
import { StepPanel } from './StepPanel'

export type SidePanelTab = 'step' | 'pseudocode' | 'about'

interface SidePanelProps {
  tab: SidePanelTab
  onTabChange: (tab: SidePanelTab) => void
  algorithm: AlgorithmDefinition | null
  step: AlgorithmStep | null
  stepIndex: number
  totalSteps: number
}

const TABS: Array<{ id: SidePanelTab; label: string }> = [
  { id: 'step', label: 'Passo atual' },
  { id: 'pseudocode', label: 'Pseudocódigo' },
  { id: 'about', label: 'Sobre' },
]

export function SidePanel({
  tab,
  onTabChange,
  algorithm,
  step,
  stepIndex,
  totalSteps,
}: SidePanelProps) {
  return (
    <aside className="flex min-h-[22rem] w-full flex-col border-t border-[var(--border-default)] bg-[var(--surface-panel)] lg:min-h-0 lg:w-[26rem] lg:border-t-0 lg:border-l">
      <div className="border-b border-[var(--border-default)] px-2 pt-2">
        <div
          role="tablist"
          aria-label="Painel lateral"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {TABS.map((item) => {
            const isActive = item.id === tab
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`side-panel-${item.id}`}
                onClick={() => onTabChange(item.id)}
                className={[
                  'shrink-0 rounded-t-md border-b-2 px-3 py-2 text-xs font-medium transition-colors duration-150',
                  isActive
                    ? 'border-cyan-400 bg-cyan-500/10 text-cyan-200'
                    : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-secondary)]',
                ].join(' ')}
              >
                {item.label}
              </button>
            )
          })}
          <span className="ml-auto shrink-0 pl-2 pr-1 text-[11px] tabular-nums text-[var(--text-muted)]">
            {stepIndex >= 0 ? stepIndex + 1 : 0}/{totalSteps}
          </span>
        </div>
      </div>

      <div
        id={`side-panel-${tab}`}
        role="tabpanel"
        className="min-h-0 flex-1 overflow-auto"
      >
        {tab === 'step' && <StepPanel step={step} />}
        {tab === 'pseudocode' && (
          <PseudocodePanel lines={algorithm?.pseudocode ?? []} activeLine={step?.line} />
        )}
        {tab === 'about' && <AboutPanel algorithm={algorithm} />}
      </div>
    </aside>
  )
}
