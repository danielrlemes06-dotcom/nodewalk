import { describe, expect, it } from 'vitest'
import { MinPriorityQueue } from './priorityQueue'

interface Item {
  id: string
  label: string
}

function item(id: string): Item {
  return { id, label: `Item ${id}` }
}

describe('MinPriorityQueue', () => {
  it('extrai sempre a menor prioridade', () => {
    const queue = new MinPriorityQueue<Item>((value) => value.id)
    queue.insert(item('a'), 5)
    queue.insert(item('b'), 1)
    queue.insert(item('c'), 3)

    expect(queue.pop()?.priority).toBe(1)
    expect(queue.pop()?.priority).toBe(3)
    expect(queue.pop()?.priority).toBe(5)
    expect(queue.pop()).toBeUndefined()
  })

  it('desempata de forma estável pelo id quando as prioridades são iguais', () => {
    const queue = new MinPriorityQueue<Item>((value) => value.id)
    queue.insert(item('c'), 1)
    queue.insert(item('a'), 1)
    queue.insert(item('b'), 1)

    expect([queue.pop()?.value.id, queue.pop()?.value.id, queue.pop()?.value.id]).toEqual([
      'a',
      'b',
      'c',
    ])
  })

  it('atualiza a prioridade de um id já presente sem duplicar', () => {
    const queue = new MinPriorityQueue<Item>((value) => value.id)
    queue.insert(item('a'), 10)
    queue.insert(item('b'), 5)
    queue.insert(item('a'), 1)

    expect(queue.size).toBe(2)
    expect(queue.peek()).toEqual({ value: item('a'), priority: 1 })
    expect(queue.pop()?.value.id).toBe('a')
    expect(queue.pop()?.value.id).toBe('b')
  })

  it('também atualiza corretamente ao aumentar a prioridade', () => {
    const queue = new MinPriorityQueue<Item>((value) => value.id)
    queue.insert(item('a'), 1)
    queue.insert(item('b'), 2)
    queue.insert(item('a'), 10)

    expect(queue.pop()?.value.id).toBe('b')
    expect(queue.pop()?.value.id).toBe('a')
  })

  it('toSortedEntries devolve cópia ordenada sem alterar a fila', () => {
    const queue = new MinPriorityQueue<Item>((value) => value.id)
    queue.insert(item('b'), 2)
    queue.insert(item('a'), 2)
    queue.insert(item('c'), 1)

    expect(queue.toSortedEntries().map((entry) => entry.value.id)).toEqual(['c', 'a', 'b'])
    expect(queue.size).toBe(3)
    expect(queue.peek()?.value.id).toBe('c')
  })

  it('começa vazia e responde a peek/pop sem erro', () => {
    const queue = new MinPriorityQueue<Item>((value) => value.id)
    expect(queue.isEmpty()).toBe(true)
    expect(queue.size).toBe(0)
    expect(queue.peek()).toBeUndefined()
    expect(queue.pop()).toBeUndefined()
  })
})
