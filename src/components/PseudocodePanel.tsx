import { useEffect, useRef } from 'react'

interface PseudocodePanelProps {
  lines: string[]
  /** Linha do passo atual (1-based). Sem valor, nenhuma linha é destacada. */
  activeLine?: number
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function PseudocodePanel({ lines, activeLine }: PseudocodePanelProps) {
  const activeRef = useRef<HTMLLIElement | null>(null)
  const hasActiveLine =
    typeof activeLine === 'number' && Number.isInteger(activeLine) && activeLine >= 1 && activeLine <= lines.length

  useEffect(() => {
    if (!hasActiveLine) return
    activeRef.current?.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }, [activeLine, hasActiveLine])

  if (lines.length === 0) {
    return <p className="p-4 text-sm text-slate-400">Este algoritmo ainda não possui pseudocódigo.</p>
  }

  return (
    <div className="p-2">
      <ol className="space-y-0.5 font-mono text-[12px] leading-relaxed" aria-label="Pseudocódigo do algoritmo">
        {lines.map((line, index) => {
          const lineNumber = index + 1
          const isActive = hasActiveLine && lineNumber === activeLine
          return (
            <li
              key={`${lineNumber}-${line}`}
              ref={isActive ? activeRef : undefined}
              aria-current={isActive ? 'step' : undefined}
              className={[
                'flex gap-3 rounded-md border border-transparent px-2 py-1.5 transition-colors duration-200',
                isActive
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-100'
                  : 'text-slate-300 hover:bg-slate-800/40',
              ].join(' ')}
            >
              <span
                className={`w-6 shrink-0 select-none text-right tabular-nums ${
                  isActive ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {lineNumber}
              </span>
              <span className="min-w-0 whitespace-pre-wrap break-words">{line}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
