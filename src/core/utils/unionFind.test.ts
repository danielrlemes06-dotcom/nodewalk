import { describe, expect, it } from 'vitest'
import { UnionFind } from './unionFind'

describe('UnionFind', () => {
  it('começa com cada id em seu próprio conjunto', () => {
    const uf = new UnionFind(['c', 'a', 'b'])

    expect(uf.componentCount).toBe(3)
    expect(uf.snapshot()).toEqual([['a'], ['b'], ['c']])
    expect(uf.connected('a', 'b')).toBe(false)
  })

  it('une conjuntos e responde a connected', () => {
    const uf = new UnionFind(['a', 'b', 'c'])

    expect(uf.union('a', 'b')).toBe(true)
    expect(uf.connected('a', 'b')).toBe(true)
    expect(uf.connected('a', 'c')).toBe(false)
    expect(uf.snapshot()).toEqual([['a', 'b'], ['c']])
    expect(uf.componentCount).toBe(2)
  })

  it('retorna false ao unir ids já conectados (mesmo conjunto)', () => {
    const uf = new UnionFind(['a', 'b', 'c'])
    uf.union('a', 'b')
    uf.union('b', 'c')

    expect(uf.union('a', 'c')).toBe(false)
    expect(uf.snapshot()).toEqual([['a', 'b', 'c']])
  })

  it('mantém transitividade e compressão de caminho', () => {
    const uf = new UnionFind(['a', 'b', 'c', 'd'])
    uf.union('a', 'b')
    uf.union('c', 'd')
    uf.union('b', 'c')

    for (const id of ['a', 'b', 'c', 'd']) {
      expect(uf.find(id)).toBe(uf.find('a'))
    }
    expect(uf.connected('d', 'a')).toBe(true)
    expect(uf.componentCount).toBe(1)
  })

  it('snapshot é estável: grupos e ids ordenados', () => {
    const uf = new UnionFind(['d', 'c', 'b', 'a'])
    uf.union('d', 'b')
    uf.union('a', 'c')

    expect(uf.snapshot()).toEqual([
      ['a', 'c'],
      ['b', 'd'],
    ])
  })

  it('tolera ids desconhecidos sem quebrar', () => {
    const uf = new UnionFind(['a'])
    expect(uf.find('x')).toBe('x')
    expect(uf.union('a', 'x')).toBe(true)
    expect(uf.connected('a', 'x')).toBe(true)
    expect(uf.snapshot()).toEqual([['a', 'x']])
  })
})
