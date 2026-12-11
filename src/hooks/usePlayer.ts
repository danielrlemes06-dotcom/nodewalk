import { useCallback, useEffect, useMemo, useReducer } from 'react'
import type { AlgorithmStep } from '../core/types'
import {
  getTickInterval,
  INITIAL_PLAYER_STATE,
  playerReducer,
} from '../core/player'
import type { PlayerSpeed, PlayerState } from '../core/player'

export interface UsePlayer {
  state: PlayerState
  currentStep: AlgorithmStep | null
  load: (steps: AlgorithmStep[]) => void
  play: () => void
  pause: () => void
  next: () => void
  prev: () => void
  reset: () => void
  setSpeed: (speed: PlayerSpeed) => void
  goto: (index: number) => void
}

export function usePlayer(): UsePlayer {
  const [state, dispatch] = useReducer(playerReducer, INITIAL_PLAYER_STATE)

  // Dispara TICK enquanto estiver tocando. O cleanup evita timers vazando
  // ao pausar, trocar velocidade, trocar status ou desmontar.
  useEffect(() => {
    if (state.status !== 'playing') return

    const intervalId = window.setInterval(() => {
      dispatch({ type: 'TICK' })
    }, getTickInterval(state.speed))

    return () => {
      window.clearInterval(intervalId)
    }
  }, [state.status, state.speed])

  const load = useCallback((steps: AlgorithmStep[]) => {
    dispatch({ type: 'LOAD', steps })
  }, [])

  const play = useCallback(() => {
    dispatch({ type: 'PLAY' })
  }, [])

  const pause = useCallback(() => {
    dispatch({ type: 'PAUSE' })
  }, [])

  const next = useCallback(() => {
    dispatch({ type: 'NEXT' })
  }, [])

  const prev = useCallback(() => {
    dispatch({ type: 'PREV' })
  }, [])

  const reset = useCallback(() => {
    dispatch({ type: 'RESET' })
  }, [])

  const setSpeed = useCallback((speed: PlayerSpeed) => {
    dispatch({ type: 'SET_SPEED', speed })
  }, [])

  const goto = useCallback((index: number) => {
    dispatch({ type: 'GOTO', index })
  }, [])

  const currentStep = useMemo(() => {
    if (state.index < 0 || state.index >= state.steps.length) return null
    return state.steps[state.index] ?? null
  }, [state.index, state.steps])

  return {
    state,
    currentStep,
    load,
    play,
    pause,
    next,
    prev,
    reset,
    setSpeed,
    goto,
  }
}
