/** Paleta usada para colorir os conjuntos do Union-Find (repete após 8 cores). */
export const SET_PALETTE: string[] = [
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
  '#fb923c',
  '#facc15',
  '#4ade80',
  '#2dd4bf',
  '#f87171',
]

export function setColorAt(index: number): string {
  const size = SET_PALETTE.length
  const normalized = ((index % size) + size) % size
  return SET_PALETTE[normalized] ?? SET_PALETTE[0] ?? '#38bdf8'
}

/** Lê `structures.extra.sets` (snapshot do Union-Find) de forma tolerante. */
export function parseSets(extra: Record<string, unknown> | undefined): string[][] | null {
  if (!extra) return null
  const raw = extra.sets
  if (!Array.isArray(raw)) return null

  const groups: string[][] = []
  for (const group of raw) {
    if (!Array.isArray(group)) continue
    const ids = group.filter((id): id is string => typeof id === 'string')
    if (ids.length > 0) groups.push(ids)
  }

  return groups.length > 0 ? groups : null
}
