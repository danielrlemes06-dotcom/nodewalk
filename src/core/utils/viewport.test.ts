import { describe, expect, it } from 'vitest'
import type { GraphNode } from '../types'
import {
  DEFAULT_VIEWPORT,
  MAX_VIEWPORT_SCALE,
  MIN_VIEWPORT_SCALE,
  clampViewportScale,
  fitViewportToBounds,
  getNodesBounds,
  graphToScreenPoint,
  panViewport,
  screenToGraphPoint,
  zoomViewportAt,
} from './viewport'

const viewport = { scale: 2, tx: -120, ty: 45 }

describe('screenToGraphPoint / graphToScreenPoint', () => {
  it('faz a ida e volta entre tela e grafo', () => {
    const screenPoint = { x: 340, y: 210 }
    const graphPoint = screenToGraphPoint(screenPoint, viewport)
    const back = graphToScreenPoint(graphPoint, viewport)

    expect(back.x).toBeCloseTo(screenPoint.x)
    expect(back.y).toBeCloseTo(screenPoint.y)
  })

  it('aplica escala e translação na conversão', () => {
    expect(screenToGraphPoint({ x: 80, y: 45 }, viewport)).toEqual({ x: 100, y: 0 })
  })

  it('usa escala segura quando a visão é inválida', () => {
    const invalid = { scale: 0, tx: 10, ty: 20 }
    expect(screenToGraphPoint({ x: 30, y: 40 }, invalid)).toEqual({ x: 20, y: 20 })
  })
})

describe('panViewport', () => {
  it('desloca a visão sem alterar a escala', () => {
    const moved = panViewport(viewport, 15, -25)

    expect(moved).toEqual({ scale: 2, tx: -105, ty: 20 })
  })

  it('mantém o ponto do grafo sob o mesmo deslocamento relativo', () => {
    const point = screenToGraphPoint({ x: 100, y: 100 }, viewport)
    const moved = panViewport(viewport, 30, 40)
    const onScreen = graphToScreenPoint(point, moved)

    expect(onScreen).toEqual({ x: 130, y: 140 })
  })
})

describe('zoomViewportAt', () => {
  it('mantém o ponto sob o cursor fixo ao ampliar', () => {
    const anchor = { x: 260, y: 180 }
    const graphPoint = screenToGraphPoint(anchor, viewport)
    const zoomed = zoomViewportAt(viewport, anchor, 1.5)
    const onScreen = graphToScreenPoint(graphPoint, zoomed)

    expect(onScreen.x).toBeCloseTo(anchor.x)
    expect(onScreen.y).toBeCloseTo(anchor.y)
    expect(zoomed.scale).toBeCloseTo(3)
  })

  it('respeita os limites mínimo e máximo de zoom', () => {
    const zoomedIn = zoomViewportAt({ scale: 3.5, tx: 0, ty: 0 }, { x: 0, y: 0 }, 4)
    const zoomedOut = zoomViewportAt({ scale: 0.3, tx: 0, ty: 0 }, { x: 0, y: 0 }, 0.1)

    expect(zoomedIn.scale).toBe(MAX_VIEWPORT_SCALE)
    expect(zoomedOut.scale).toBe(MIN_VIEWPORT_SCALE)
  })

  it('não altera a visão quando já está no limite', () => {
    const atLimit = { scale: MAX_VIEWPORT_SCALE, tx: 10, ty: 20 }
    expect(zoomViewportAt(atLimit, { x: 5, y: 5 }, 2)).toBe(atLimit)
  })
})

describe('getNodesBounds', () => {
  const nodes: GraphNode[] = [
    { id: 'a', label: 'A', x: 100, y: 50 },
    { id: 'b', label: 'B', x: 300, y: 250 },
  ]

  it('retorna null para grafo vazio', () => {
    expect(getNodesBounds([])).toBeNull()
  })

  it('calcula o retângulo com margem', () => {
    expect(getNodesBounds(nodes, 10)).toEqual({
      minX: 90,
      minY: 40,
      maxX: 310,
      maxY: 260,
    })
  })

  it('ignora nós com coordenadas inválidas', () => {
    expect(
      getNodesBounds([...nodes, { id: 'x', label: 'X', x: Number.NaN, y: 0 }]),
    ).toEqual({ minX: 100, minY: 50, maxX: 300, maxY: 250 })
  })
})

describe('fitViewportToBounds', () => {
  it('centraliza e encaixa o conteúdo no tamanho disponível', () => {
    const bounds = { minX: 100, minY: 50, maxX: 300, maxY: 250 }
    const fitted = fitViewportToBounds(bounds, { width: 1200, height: 800 }, 20)

    const topLeft = graphToScreenPoint({ x: bounds.minX, y: bounds.minY }, fitted)
    const bottomRight = graphToScreenPoint({ x: bounds.maxX, y: bounds.maxY }, fitted)

    expect(topLeft.x).toBeGreaterThanOrEqual(0)
    expect(topLeft.y).toBeGreaterThanOrEqual(0)
    expect(bottomRight.x).toBeLessThanOrEqual(1200)
    expect(bottomRight.y).toBeLessThanOrEqual(800)
    expect((topLeft.x + bottomRight.x) / 2).toBeCloseTo(600)
    expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(400)
  })

  it('respeita o zoom máximo para grafos muito pequenos', () => {
    const fitted = fitViewportToBounds(
      { minX: 0, minY: 0, maxX: 10, maxY: 10 },
      { width: 1200, height: 800 },
      0,
    )
    expect(fitted.scale).toBe(MAX_VIEWPORT_SCALE)
  })
})

describe('clampViewportScale', () => {
  it('limita valores fora do intervalo e normaliza inválidos', () => {
    expect(clampViewportScale(0.01)).toBe(MIN_VIEWPORT_SCALE)
    expect(clampViewportScale(99)).toBe(MAX_VIEWPORT_SCALE)
    expect(clampViewportScale(Number.NaN)).toBe(DEFAULT_VIEWPORT.scale)
  })
})
