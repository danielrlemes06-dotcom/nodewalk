/**
 * Estado e reducer puros do player de animação.
 * O player apenas navega por uma lista de passos (AlgorithmStep[]) produzida pelo algoritmo.
 */

import type { AlgorithmStep } from '../types'

export type PlayerStatus = 'idle' | 'playing' | 'paused' | 'finished'
export type PlayerSpeed = 0.25 | 0.5 | 1 | 2 | 4

export interface PlayerState {
  /** Passos carregados (fonte da animação). */
  steps: AlgorithmStep[]
  /** Índice do passo atual (-1 = antes do primeiro passo). */
  index: number
  status: PlayerStatus
  speed: PlayerSpeed
}

export type PlayerAction =
  | { type: 'LOAD'; steps: AlgorithmStep[] }
  | { type: 'PLAY' }
  | { type: 'PAUSE' }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'RESET' }
  | { type: 'SET_SPEED'; speed: PlayerSpeed }
  | { type: 'GOTO'; index: number }
  | { type: 'TICK' }

export const INITIAL_PLAYER_STATE: PlayerState = {
  steps: [],
  index: -1,
  status: 'idle',
  speed: 1,
}

/** Intervalo base (ms) para velocidade 1x. */
export const BASE_TICK_MS = 800

/** Retorna o intervalo do tick em ms para a velocidade informada. */
export function getTickInterval(speed: PlayerSpeed): number {
  return BASE_TICK_MS / speed
}

function clampIndex(index: number, stepsLength: number): number {
  if (stepsLength <= 0) return -1
  return Math.min(Math.max(index, -1), stepsLength - 1)
}

/**
 * Indica se a animação está ativa (tocando ou com um passo carregado).
 * Enquanto verdadeiro, a edição do grafo deve ficar bloqueada.
 */
export function isPlayerReadOnly(state: PlayerState): boolean {
  return state.status === 'playing' || state.index > -1
}

function getNextIndex(state: PlayerState): { index: number; status: PlayerStatus } {
  const lastIndex = state.steps.length - 1
  if (state.steps.length === 0) {
    return { index: -1, status: 'idle' }
  }
  if (state.index >= lastIndex) {
    return { index: lastIndex, status: 'finished' }
  }
  const nextIndex = state.index + 1
  if (nextIndex >= lastIndex) {
    // Ao alcançar o último passo, a reprodução termina.
    return { index: lastIndex, status: 'finished' }
  }
  return { index: nextIndex, status: state.status === 'playing' ? 'playing' : 'paused' }
}

function getPrevIndex(state: PlayerState): { index: number; status: PlayerStatus } {
  if (state.steps.length === 0) {
    return { index: -1, status: 'idle' }
  }

  // Antes do primeiro passo não há para onde voltar: mantém o estado idle.
  if (state.index < 0) {
    return { index: -1, status: 'idle' }
  }

  // Se terminou, volta para o passo anterior (ou início) em modo pausado.
  if (state.status === 'finished') {
    const target = Math.max(state.index - 1, 0)
    return { index: target, status: 'paused' }
  }

  const prevIndex = Math.max(state.index - 1, -1)
  return {
    index: prevIndex,
    status: state.status === 'playing' ? 'playing' : 'paused',
  }
}

/**
 * Reducer puro do player.
 * Regras principais:
 * - NEXT no último passo => finished
 * - PLAY quando finished => reinicia do começo
 * - PREV quando finished => volta um passo e fica paused
 * - GOTO limita índice ao intervalo válido
 * - LOAD zera tudo
 */
export function playerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case 'LOAD': {
      return {
        steps: action.steps,
        index: -1,
        status: 'idle',
        speed: state.speed, // preserva a velocidade escolhida pelo usuário
      }
    }

    case 'PLAY': {
      if (state.steps.length === 0) {
        return { ...state, index: -1, status: 'idle' }
      }
      if (state.status === 'finished') {
        // Reinicia do começo.
        return { ...state, index: 0, status: 'playing' }
      }
      // Se estava antes do início, começa no primeiro passo.
      const startIndex = state.index < 0 ? 0 : state.index
      return { ...state, index: startIndex, status: 'playing' }
    }

    case 'PAUSE': {
      if (state.status !== 'playing') return state
      return { ...state, status: 'paused' }
    }

    case 'NEXT': {
      const next = getNextIndex(state)
      // Se já estava finished ou sem passos, mantém estado coerente.
      if (state.steps.length === 0) return { ...state, index: -1, status: 'idle' }
      if (state.status === 'finished') return { ...state, index: state.steps.length - 1, status: 'finished' }
      return { ...state, ...next }
    }

    case 'TICK': {
      // TICK só avança durante a reprodução.
      if (state.status !== 'playing') return state
      const next = getNextIndex(state)
      return { ...state, ...next }
    }

    case 'PREV': {
      const prev = getPrevIndex(state)
      return { ...state, ...prev }
    }

    case 'RESET': {
      return {
        ...state,
        index: -1,
        status: 'idle',
      }
    }

    case 'SET_SPEED': {
      if (state.speed === action.speed) return state
      return { ...state, speed: action.speed }
    }

    case 'GOTO': {
      if (state.steps.length === 0) {
        return { ...state, index: -1, status: 'idle' }
      }
      const index = clampIndex(action.index, state.steps.length)
      const lastIndex = state.steps.length - 1
      const status: PlayerStatus =
        index >= lastIndex ? 'finished' : state.status === 'playing' ? 'playing' : 'paused'
      return { ...state, index, status }
    }

    default: {
      return state
    }
  }
}
