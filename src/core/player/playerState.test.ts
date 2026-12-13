import { describe, expect, it } from 'vitest'
import type { AlgorithmStep } from '../types'
import {
  BASE_TICK_MS,
  getTickInterval,
  INITIAL_PLAYER_STATE,
  isPlayerReadOnly,
  playerReducer,
} from './playerState'
import type { PlayerState } from './playerState'

function makeStep(n: number, type: AlgorithmStep['type'] = 'visit'): AlgorithmStep {
  return {
    type,
    nodeStates: { a: n === 0 ? 'active' : 'visited' },
    edgeStates: {},
    structures: { queue: [`n${n}`], distances: { a: n } },
    message: `Passo ${n}`,
    line: n + 1,
  }
}

function makeSteps(count: number): AlgorithmStep[] {
  return Array.from({ length: count }, (_, i) => makeStep(i, i === count - 1 ? 'done' : 'visit'))
}

function run(state: PlayerState, ...actions: Parameters<typeof playerReducer>[1][]): PlayerState {
  return actions.reduce((s, a) => playerReducer(s, a), state)
}

describe('getTickInterval', () => {
  it('usa base de 800ms para velocidade 1', () => {
    expect(BASE_TICK_MS).toBe(800)
    expect(getTickInterval(1)).toBe(800)
  })

  it('calcula intervalos para todas as velocidades', () => {
    expect(getTickInterval(0.25)).toBe(3200)
    expect(getTickInterval(0.5)).toBe(1600)
    expect(getTickInterval(2)).toBe(400)
    expect(getTickInterval(4)).toBe(200)
  })
})

describe('playerReducer - LOAD', () => {
  it('carrega passos e zera o estado', () => {
    const dirty: PlayerState = { steps: makeSteps(2), index: 1, status: 'finished', speed: 2 }
    const loaded = playerReducer(dirty, { type: 'LOAD', steps: makeSteps(3) })

    expect(loaded.steps).toHaveLength(3)
    expect(loaded.index).toBe(-1)
    expect(loaded.status).toBe('idle')
    expect(loaded.speed).toBe(2) // preserva preferência de velocidade
  })

  it('carrega lista vazia', () => {
    const loaded = playerReducer(INITIAL_PLAYER_STATE, { type: 'LOAD', steps: [] })
    expect(loaded).toEqual({ ...INITIAL_PLAYER_STATE, steps: [] })
  })
})

describe('playerReducer - PLAY/PAUSE', () => {
  it('PLAY inicia no primeiro passo quando está idle', () => {
    const state = run(INITIAL_PLAYER_STATE, { type: 'LOAD', steps: makeSteps(3) }, { type: 'PLAY' })
    expect(state.index).toBe(0)
    expect(state.status).toBe('playing')
  })

  it('PLAY quando finished reinicia do começo', () => {
    const steps = makeSteps(3)
    const finished: PlayerState = { steps, index: 2, status: 'finished', speed: 1 }
    const next = playerReducer(finished, { type: 'PLAY' })
    expect(next.index).toBe(0)
    expect(next.status).toBe('playing')
  })

  it('PAUSE pausa apenas quando está tocando', () => {
    const playing: PlayerState = { steps: makeSteps(2), index: 0, status: 'playing', speed: 1 }
    const paused = playerReducer(playing, { type: 'PAUSE' })
    expect(paused.status).toBe('paused')
    expect(paused.index).toBe(0)

    const idle = playerReducer({ ...playing, status: 'idle' }, { type: 'PAUSE' })
    expect(idle.status).toBe('idle')
  })

  it('PLAY em lista vazia mantém idle', () => {
    const state = playerReducer(INITIAL_PLAYER_STATE, { type: 'PLAY' })
    expect(state.status).toBe('idle')
    expect(state.index).toBe(-1)
  })
})

describe('playerReducer - NEXT/TICK', () => {
  it('NEXT avança um passo', () => {
    const state = run(INITIAL_PLAYER_STATE, { type: 'LOAD', steps: makeSteps(3) }, { type: 'NEXT' })
    expect(state.index).toBe(0)
    expect(state.status).toBe('paused')
  })

  it('NEXT no último passo muda para finished', () => {
    const steps = makeSteps(2)
    const atLast: PlayerState = { steps, index: 0, status: 'paused', speed: 1 }
    const next = playerReducer(atLast, { type: 'NEXT' })
    expect(next.index).toBe(1)
    expect(next.status).toBe('finished')
  })

  it('NEXT quando já está finished não passa do fim', () => {
    const steps = makeSteps(2)
    const finished: PlayerState = { steps, index: 1, status: 'finished', speed: 1 }
    const next = playerReducer(finished, { type: 'NEXT' })
    expect(next).toEqual(finished)
  })

  it('TICK avança apenas durante playing', () => {
    const playing: PlayerState = { steps: makeSteps(3), index: 0, status: 'playing', speed: 1 }
    const ticked = playerReducer(playing, { type: 'TICK' })
    expect(ticked.index).toBe(1)
    expect(ticked.status).toBe('playing')

    const paused: PlayerState = { ...playing, status: 'paused' }
    expect(playerReducer(paused, { type: 'TICK' })).toEqual(paused)
  })

  it('TICK no último passo finaliza', () => {
    const steps = makeSteps(3)
    const playingNearEnd: PlayerState = { steps, index: 1, status: 'playing', speed: 1 }
    const next = playerReducer(playingNearEnd, { type: 'TICK' })
    expect(next.index).toBe(2)
    expect(next.status).toBe('finished')
  })
})

describe('playerReducer - PREV', () => {
  it('PREV volta um passo', () => {
    const state: PlayerState = { steps: makeSteps(3), index: 2, status: 'paused', speed: 1 }
    const prev = playerReducer(state, { type: 'PREV' })
    expect(prev.index).toBe(1)
    expect(prev.status).toBe('paused')
  })

  it('PREV a partir de finished volta para paused', () => {
    const steps = makeSteps(3)
    const finished: PlayerState = { steps, index: 2, status: 'finished', speed: 1 }
    const prev = playerReducer(finished, { type: 'PREV' })
    expect(prev.index).toBe(1)
    expect(prev.status).toBe('paused')
  })

  it('PREV no início vai para antes do primeiro passo', () => {
    const state: PlayerState = { steps: makeSteps(3), index: 0, status: 'paused', speed: 1 }
    const prev = playerReducer(state, { type: 'PREV' })
    expect(prev.index).toBe(-1)
    expect(prev.status).toBe('paused')
  })

  it('PREV em lista vazia mantém idle', () => {
    const prev = playerReducer(INITIAL_PLAYER_STATE, { type: 'PREV' })
    expect(prev.index).toBe(-1)
    expect(prev.status).toBe('idle')
  })

  it('PREV antes do primeiro passo mantém idle (sem passo atual)', () => {
    const loaded = playerReducer(INITIAL_PLAYER_STATE, { type: 'LOAD', steps: makeSteps(3) })
    const prev = playerReducer(loaded, { type: 'PREV' })

    expect(prev.index).toBe(-1)
    expect(prev.status).toBe('idle')
    expect(prev.steps).toHaveLength(3)
  })
})

describe('playerReducer - RESET', () => {
  it('reseta para antes do primeiro passo mantendo passos e velocidade', () => {
    const state: PlayerState = { steps: makeSteps(3), index: 2, status: 'finished', speed: 4 }
    const reset = playerReducer(state, { type: 'RESET' })
    expect(reset.index).toBe(-1)
    expect(reset.status).toBe('idle')
    expect(reset.steps).toHaveLength(3)
    expect(reset.speed).toBe(4)
  })
})

describe('playerReducer - SET_SPEED', () => {
  it('muda a velocidade', () => {
    const state: PlayerState = { steps: makeSteps(2), index: 0, status: 'playing', speed: 1 }
    const next = playerReducer(state, { type: 'SET_SPEED', speed: 2 })
    expect(next.speed).toBe(2)
    expect(next.status).toBe('playing')
    expect(next.index).toBe(0)
  })

  it('permite mudar velocidade durante o play', () => {
    const playing: PlayerState = { steps: makeSteps(3), index: 1, status: 'playing', speed: 1 }
    const faster = playerReducer(playing, { type: 'SET_SPEED', speed: 4 })
    expect(faster.status).toBe('playing')
    expect(faster.speed).toBe(4)
    // continua tocando e TICK respeita o estado
    const ticked = playerReducer(faster, { type: 'TICK' })
    expect(ticked.index).toBe(2)
    expect(ticked.status).toBe('finished')
  })
})

describe('playerReducer - GOTO', () => {
  it('vai para um índice válido', () => {
    const state: PlayerState = { steps: makeSteps(5), index: 0, status: 'paused', speed: 1 }
    const next = playerReducer(state, { type: 'GOTO', index: 3 })
    expect(next.index).toBe(3)
    expect(next.status).toBe('paused')
  })

  it('limita índice ao intervalo válido', () => {
    const state: PlayerState = { steps: makeSteps(3), index: 0, status: 'paused', speed: 1 }
    expect(playerReducer(state, { type: 'GOTO', index: 99 }).index).toBe(2)
    expect(playerReducer(state, { type: 'GOTO', index: -10 }).index).toBe(-1)
  })

  it('GOTO para último passo marca finished', () => {
    const state: PlayerState = { steps: makeSteps(3), index: 0, status: 'paused', speed: 1 }
    const next = playerReducer(state, { type: 'GOTO', index: 2 })
    expect(next.status).toBe('finished')
  })

  it('GOTO em lista vazia fica idle', () => {
    const next = playerReducer(INITIAL_PLAYER_STATE, { type: 'GOTO', index: 2 })
    expect(next.index).toBe(-1)
    expect(next.status).toBe('idle')
  })
})

describe('casos de borda', () => {
  it('funciona com lista de um único passo', () => {
    const steps = makeSteps(1)
    let state = run(INITIAL_PLAYER_STATE, { type: 'LOAD', steps })
    state = playerReducer(state, { type: 'PLAY' })
    expect(state).toEqual({ steps, index: 0, status: 'playing', speed: 1 })
    state = playerReducer(state, { type: 'TICK' })
    expect(state.index).toBe(0)
    expect(state.status).toBe('finished')
  })

  it('PLAY a partir de paused retoma do índice atual', () => {
    const state: PlayerState = { steps: makeSteps(4), index: 2, status: 'paused', speed: 1 }
    const next = playerReducer(state, { type: 'PLAY' })
    expect(next.index).toBe(2)
    expect(next.status).toBe('playing')
  })
})

describe('isPlayerReadOnly', () => {
  it('libera a edição no estado inicial', () => {
    expect(isPlayerReadOnly(INITIAL_PLAYER_STATE)).toBe(false)
  })

  it('bloqueia a edição quando há um passo carregado', () => {
    const state = run(
      INITIAL_PLAYER_STATE,
      { type: 'LOAD', steps: makeSteps(3) },
      { type: 'NEXT' },
    )
    expect(state.index).toBe(0)
    expect(isPlayerReadOnly(state)).toBe(true)
  })

  it('bloqueia durante a reprodução mesmo antes do primeiro passo', () => {
    const state: PlayerState = { steps: makeSteps(2), index: -1, status: 'playing', speed: 1 }
    expect(isPlayerReadOnly(state)).toBe(true)
  })

  it('continua bloqueado ao pausar ou finalizar', () => {
    const paused: PlayerState = { steps: makeSteps(2), index: 1, status: 'paused', speed: 1 }
    const finished: PlayerState = { steps: makeSteps(2), index: 1, status: 'finished', speed: 1 }

    expect(isPlayerReadOnly(paused)).toBe(true)
    expect(isPlayerReadOnly(finished)).toBe(true)
  })

  it('libera após RESET, mesmo mantendo os passos em memória', () => {
    const loaded = run(INITIAL_PLAYER_STATE, { type: 'LOAD', steps: makeSteps(3) }, { type: 'PLAY' })
    const reset = playerReducer(loaded, { type: 'RESET' })

    expect(reset.steps).toHaveLength(3)
    expect(isPlayerReadOnly(reset)).toBe(false)
  })

  it('volta a liberar depois de descartar os passos', () => {
    const loaded = run(INITIAL_PLAYER_STATE, { type: 'LOAD', steps: makeSteps(3) }, { type: 'NEXT' })
    const discarded = run(loaded, { type: 'RESET' }, { type: 'LOAD', steps: [] })

    expect(discarded.steps).toEqual([])
    expect(isPlayerReadOnly(discarded)).toBe(false)
  })
})
