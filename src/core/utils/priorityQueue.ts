/**
 * Entrada genérica exposta por uma fila de prioridade.
 * `priority` é o valor que define a ordem (menor primeiro).
 */
export interface PriorityQueueEntry<T> {
  value: T
  priority: number
}

interface HeapEntry<T> extends PriorityQueueEntry<T> {
  id: string
}

/**
 * Fila de prioridade mínima (min-heap binário) genérica.
 *
 * Características:
 * - Menor prioridade sai primeiro.
 * - Empates são resolvidos de forma estável pelo `id` do item (ordem lexicográfica),
 *   garantindo resultados determinísticos.
 * - Inserir um item com id já presente atualiza sua prioridade (decrease/increase-key),
 *   sem criar duplicatas.
 */
export class MinPriorityQueue<T> {
  private readonly heap: Array<HeapEntry<T>> = []
  private readonly indexById = new Map<string, number>()
  private readonly getId: (value: T) => string

  constructor(getId: (value: T) => string) {
    this.getId = getId
  }

  get size(): number {
    return this.heap.length
  }

  isEmpty(): boolean {
    return this.heap.length === 0
  }

  has(id: string): boolean {
    return this.indexById.has(id)
  }

  /** Insere ou atualiza a prioridade de um item (identificado por `getId`). */
  insert(value: T, priority: number): void {
    const id = this.getId(value)
    const existingIndex = this.indexById.get(id)

    if (existingIndex !== undefined) {
      const entry = this.heap[existingIndex]
      if (!entry) return
      entry.priority = priority
      // Pode ser necessário subir ou descer dependendo da nova prioridade.
      this.siftUp(existingIndex)
      const nextIndex = this.indexById.get(id)
      if (nextIndex !== undefined) this.siftDown(nextIndex)
      return
    }

    const entry: HeapEntry<T> = { value, priority, id }
    this.heap.push(entry)
    const index = this.heap.length - 1
    this.indexById.set(id, index)
    this.siftUp(index)
  }

  /** Retorna o item de menor prioridade sem removê-lo. */
  peek(): PriorityQueueEntry<T> | undefined {
    const entry = this.heap[0]
    return entry ? { value: entry.value, priority: entry.priority } : undefined
  }

  /** Remove e retorna o item de menor prioridade. */
  pop(): PriorityQueueEntry<T> | undefined {
    const root = this.heap[0]
    if (!root) return undefined

    const last = this.heap.pop()
    this.indexById.delete(root.id)

    if (last && this.heap.length > 0) {
      this.heap[0] = last
      this.indexById.set(last.id, 0)
      this.siftDown(0)
    }

    return { value: root.value, priority: root.priority }
  }

  /** Retorna uma cópia ordenada das entradas (menor prioridade primeiro). */
  toSortedEntries(): PriorityQueueEntry<T>[] {
    return [...this.heap]
      .sort((a, b) => this.compare(a, b))
      .map((entry) => ({ value: entry.value, priority: entry.priority }))
  }

  private compare(a: HeapEntry<T>, b: HeapEntry<T>): number {
    if (a.priority !== b.priority) return a.priority - b.priority
    if (a.id < b.id) return -1
    if (a.id > b.id) return 1
    return 0
  }

  private siftUp(startIndex: number): void {
    let index = startIndex
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2)
      const current = this.heap[index]
      const parent = this.heap[parentIndex]
      if (!current || !parent || this.compare(current, parent) >= 0) break
      this.swap(index, parentIndex)
      index = parentIndex
    }
  }

  private siftDown(startIndex: number): void {
    let index = startIndex
    const length = this.heap.length

    while (true) {
      const leftIndex = index * 2 + 1
      const rightIndex = leftIndex + 1
      let smallestIndex = index

      const smallest = this.heap[smallestIndex]
      const left = this.heap[leftIndex]
      const right = this.heap[rightIndex]

      if (leftIndex < length && left && smallest && this.compare(left, smallest) < 0) {
        smallestIndex = leftIndex
      }

      const nextSmallest = this.heap[smallestIndex]
      if (rightIndex < length && right && nextSmallest && this.compare(right, nextSmallest) < 0) {
        smallestIndex = rightIndex
      }

      if (smallestIndex === index) break
      this.swap(index, smallestIndex)
      index = smallestIndex
    }
  }

  private swap(a: number, b: number): void {
    const entryA = this.heap[a]
    const entryB = this.heap[b]
    if (!entryA || !entryB) return

    this.heap[a] = entryB
    this.heap[b] = entryA
    this.indexById.set(entryA.id, b)
    this.indexById.set(entryB.id, a)
  }
}
