import { describe, expect, it } from 'vitest'
import { createEmptyGraph } from './graph'
import {
  commitHistory,
  createHistory,
  getNextNodeLabel,
  HISTORY_LIMIT,
  indexToLabel,
  normalizeEdgesForUndirected,
  redoHistory,
  screenToSvgPoint,
  undoHistory,
} from './editor'
import type { Graph } from '../types'

describe('labels automáticos', () => {
  it('gera sequência A..Z, A1..', () => {
    expect(indexToLabel(0)).toBe('A')
    expect(indexToLabel(25)).toBe('Z')
    expect(indexToLabel(26)).toBe('A1')
    expect(indexToLabel(27)).toBe('B1')
    expect(indexToLabel(52)).toBe('A2')
  })

  it('pula labels já usados', () => {
    const nodes = [
      { id: '1', x: 0, y: 0, label: 'A' },
      { id: '2', x: 0, y: 0, label: 'B' },
      { id: '3', x: 0, y: 0, label: 'D' },
    ]
    expect(getNextNodeLabel(nodes)).toBe('C')
  })
})

describe('histórico (undo/redo)', () => {
  it('desfaz e refaz ações', () => {
    let h = createHistory(0)
    h = commitHistory(h, 1)
    h = commitHistory(h, 2)

    expect(h.present).toBe(2)
    h = undoHistory(h)
    expect(h.present).toBe(1)
    h = undoHistory(h)
    expect(h.present).toBe(0)
    h = redoHistory(h)
    expect(h.present).toBe(1)
  })

  it('descarta o futuro ao fazer nova ação após desfazer', () => {
    let h = createHistory('a')
    h = commitHistory(h, 'b')
    h = commitHistory(h, 'c')
    h = undoHistory(h) // present = b, future = [c]
    h = commitHistory(h, 'd') // deve descartar c

    expect(h.present).toBe('d')
    expect(h.future).toEqual([])
    h = redoHistory(h)
    expect(h.present).toBe('d')
  })

  it('respeita o limite de histórico', () => {
    let h = createHistory(0)
    for (let i = 1; i <= HISTORY_LIMIT + 10; i += 1) {
      h = commitHistory(h, i)
    }

    expect(h.past.length).toBe(HISTORY_LIMIT)
    expect(h.present).toBe(HISTORY_LIMIT + 10)
    // O mais antigo deve ser 10 (0..9 foram descartados)
    expect(h.past[0]).toBe(10)
  })
})

describe('normalização de arestas ao trocar para não-direcionado', () => {
  it('remove arestas opostas duplicadas mantendo uma', () => {
    const graph: Graph = {
      ...createEmptyGraph({ directed: true, weighted: true }),
      nodes: [
        { id: 'a', x: 0, y: 0, label: 'A' },
        { id: 'b', x: 1, y: 1, label: 'B' },
        { id: 'c', x: 2, y: 2, label: 'C' },
      ],
      edges: [
        { id: 'e1', source: 'a', target: 'b', weight: 1 },
        { id: 'e2', source: 'b', target: 'a', weight: 2 }, // duplicata oposta
        { id: 'e3', source: 'b', target: 'c', weight: 3 },
      ],
    }

    const normalized = normalizeEdgesForUndirected(graph)

    expect(normalized.edges.map((e) => e.id)).toEqual(['e1', 'e3'])
  })

  it('não altera grafo sem duplicatas opostas', () => {
    const graph: Graph = {
      ...createEmptyGraph({ directed: false, weighted: false }),
      nodes: [
        { id: 'a', x: 0, y: 0, label: 'A' },
        { id: 'b', x: 1, y: 1, label: 'B' },
      ],
      edges: [{ id: 'e1', source: 'a', target: 'b' }],
    }

    expect(normalizeEdgesForUndirected(graph)).toBe(graph)
  })
})

describe('screenToSvgPoint (conversão de coordenadas)', () => {
  it('converte ponto da tela para coordenadas do SVG com viewBox', () => {
    const point = screenToSvgPoint(
      150,
      100,
      { left: 100, top: 50, width: 200, height: 100 },
      { x: 0, y: 0, width: 1200, height: 800 },
    )

    expect(point.x).toBeCloseTo(300)
    expect(point.y).toBeCloseTo(400)
  })

  it('considera offset do viewBox', () => {
    const point = screenToSvgPoint(
      100,
      50,
      { left: 100, top: 50, width: 200, height: 100 },
      { x: 100, y: 200, width: 400, height: 200 },
    )

    expect(point).toEqual({ x: 100, y: 200 })
  })
})
