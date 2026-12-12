/**
 * Estrutura Union-Find (conjuntos disjuntos) com:
 * - `find` com compressão de caminho;
 * - `union` por rank;
 * - `snapshot` para exibição estável na UI.
 *
 * Usada pelo algoritmo de Kruskal para detectar ciclos e mostrar os grupos.
 */
export class UnionFind {
  private readonly parent = new Map<string, string>()
  private readonly rank = new Map<string, number>()

  constructor(ids: Iterable<string> = []) {
    for (const id of ids) {
      this.parent.set(id, id)
      this.rank.set(id, 0)
    }
  }

  /** Um id desconhecido é tratado como um conjunto próprio (tolerante a dados externos). */
  private ensure(id: string): void {
    if (!this.parent.has(id)) {
      this.parent.set(id, id)
      this.rank.set(id, 0)
    }
  }

  has(id: string): boolean {
    return this.parent.has(id)
  }

  /** Raiz do conjunto do id, com compressão de caminho. */
  find(id: string): string {
    this.ensure(id)
    const parent = this.parent.get(id)
    if (parent === undefined || parent === id) return id

    const root = this.find(parent)
    this.parent.set(id, root)
    return root
  }

  /**
   * Une os conjuntos de `a` e `b` por rank.
   * Retorna `true` se os conjuntos eram diferentes (união efetiva).
   */
  union(a: string, b: string): boolean {
    const rootA = this.find(a)
    const rootB = this.find(b)
    if (rootA === rootB) return false

    const rankA = this.rank.get(rootA) ?? 0
    const rankB = this.rank.get(rootB) ?? 0

    if (rankA < rankB) {
      this.parent.set(rootA, rootB)
    } else if (rankA > rankB) {
      this.parent.set(rootB, rootA)
    } else {
      this.parent.set(rootB, rootA)
      this.rank.set(rootA, rankA + 1)
    }

    return true
  }

  connected(a: string, b: string): boolean {
    return this.find(a) === this.find(b)
  }

  /**
   * Snapshot dos conjuntos atuais.
   * Cada grupo é ordenado por id e os grupos são ordenados pelo menor id,
   * garantindo renderização determinística.
   */
  snapshot(): string[][] {
    const groupsByRoot = new Map<string, string[]>()
    for (const id of this.parent.keys()) {
      const root = this.find(id)
      const group = groupsByRoot.get(root)
      if (group) {
        group.push(id)
      } else {
        groupsByRoot.set(root, [id])
      }
    }

    const groups = [...groupsByRoot.values()].map((group) =>
      [...group].sort((a, b) => a.localeCompare(b)),
    )
    groups.sort((a, b) => (a[0] ?? '').localeCompare(b[0] ?? ''))
    return groups
  }

  /** Quantidade de conjuntos (componentes) no estado atual. */
  get componentCount(): number {
    return this.snapshot().length
  }
}
