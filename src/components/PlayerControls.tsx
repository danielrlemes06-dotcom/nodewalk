import { useEffect } from 'react'
import type { PlayerSpeed } from '../core/player'

interface PlayerControlsProps {
  status: 'idle' | 'playing' | 'paused' | 'finished'
  speed: PlayerSpeed
  stepIndex: number
  totalSteps: number
  hasSteps: boolean
  onPlay: () => void
  onPause: () => void
  onNext: () => void
  onPrev: () => void
  onReset: () => void
  onSetSpeed: (speed: PlayerSpeed) => void
  onGoto: (index: number) => void
}

const SPEEDS: PlayerSpeed[] = [0.25, 0.5, 1, 2, 4]

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  const tag = element?.tagName?.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(element?.isContentEditable)
}

function formatSpeed(speed: PlayerSpeed): string {
  return `${speed}x`
}

export function PlayerControls({
  status,
  speed,
  stepIndex,
  totalSteps,
  hasSteps,
  onPlay,
  onPause,
  onNext,
  onPrev,
  onReset,
  onSetSpeed,
  onGoto,
}: PlayerControlsProps) {
  const isPlaying = status === 'playing'
  const canPlayPause = hasSteps
  const canStep = hasSteps
  const canReset = hasSteps && (stepIndex >= 0 || status !== 'idle')
  const progressValue = stepIndex < 0 ? 0 : stepIndex + 1
  const shownStep = stepIndex < 0 ? 0 : stepIndex + 1

  // Atalhos do player (não disparam enquanto digita em inputs).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.key === ' ') {
        event.preventDefault()
        if (!canPlayPause) return
        if (isPlaying) onPause()
        else onPlay()
        return
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault()
        if (canStep) onNext()
        return
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        if (canStep) onPrev()
        return
      }

      if (event.key.toLowerCase() === 'r') {
        event.preventDefault()
        if (canReset) onReset()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canPlayPause, canReset, canStep, isPlaying, onNext, onPause, onPlay, onPrev, onReset])

  return (
    <div className="shrink-0 border-t border-[var(--border-default)] bg-[var(--surface-app)] px-4 py-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (isPlaying ? onPause() : onPlay())}
            disabled={!canPlayPause}
            className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-sm font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            title={isPlaying ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)'}
          >
            {isPlaying ? 'Pausar' : status === 'finished' ? 'Repetir' : 'Play'}
          </button>
          <button
            type="button"
            onClick={onPrev}
            disabled={!canStep}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-3 py-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
            title="Passo anterior (←)"
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!canStep}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-3 py-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
            title="Próximo passo (→)"
          >
            Próximo
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={!canReset}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-3 py-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
            title="Reiniciar (R)"
          >
            Reiniciar
          </button>

          <label className="ml-1 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <span className="text-[var(--text-muted)]">Velocidade</span>
            <select
              value={speed}
              onChange={(event) => onSetSpeed(Number(event.target.value) as PlayerSpeed)}
              disabled={!hasSteps}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {SPEEDS.map((option) => (
                <option key={option} value={option}>
                  {formatSpeed(option)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-3">
          <input
            type="range"
            min={0}
            max={Math.max(totalSteps, 0)}
            value={progressValue}
            disabled={!hasSteps}
            onChange={(event) => {
              const raw = Number(event.target.value)
              // 0 = antes do primeiro passo (-1), 1..N = passos 0..N-1
              onGoto(raw - 1)
            }}
            className="h-2 min-w-0 flex-1 cursor-pointer accent-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Progresso da animação"
          />
          <span className="w-28 shrink-0 text-right text-xs tabular-nums text-[var(--text-muted)]">
            passo {shownStep} de {totalSteps}
          </span>
        </div>
      </div>
      {!hasSteps && (
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Execute um algoritmo para carregar os passos no player.
        </p>
      )}
    </div>
  )
}
