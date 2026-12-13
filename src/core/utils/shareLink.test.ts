import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Graph } from '../types'
import { encodeGraphShareHash, decodeGraphShareHash, SHARE_MAX_LENGTH } from './shareLink'

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

function makeGraph(): Graph {
  return {
    directed: true,
    weighted: true,
    nodes: [
      { id: 'a', label: 'A', x: 10, y: 20 },
      { id: 'b', label: 'B', x: 110, y: 20 },
    ],
    edges: [{ id: 'e-ab', source: 'a', target: 'b', weight: 3 }],
  }
}

/** Gerador determinístico para criar um grafo grande e pouco compressível. */
function makeLargeGraph(nodeCount: number): Graph {
  let seed = 42
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed
  }
  const nodes = Array.from({ length: nodeCount }, (_, index) => {
    const suffix = next().toString(36) + next().toString(36)
    return {
      id: `node-${index}-${suffix}`,
      label: `N${index}-${suffix}`,
      x: next() % 1200,
      y: next() % 800,
    }
  })
  return {
    directed: false,
    weighted: false,
    nodes,
    edges: nodes.slice(1).map((node, index) => ({
      id: `edge-${index}-${node.id}`,
      source: nodes[index]?.id ?? node.id,
      target: node.id,
    })),
  }
}

describe('encodeGraphShareHash / decodeGraphShareHash', () => {
  it('faz a ida e volta de um grafo comprimido', async () => {
    const graph = makeGraph()
    const encoded = await encodeGraphShareHash(graph)

    expect(encoded.compressed).toBe(true)
    expect(encoded.hash.startsWith('#g=c.')).toBe(true)
    expect(encoded.tooLong).toBe(false)

    const decoded = await decodeGraphShareHash(encoded.hash)
    expect(decoded).toEqual({ ok: true, graph })
  })

  it('faz a ida e volta sem compressão (fallback)', async () => {
    const graph = makeGraph()
    const encoded = await encodeGraphShareHash(graph, { compress: false })

    expect(encoded.compressed).toBe(false)
    expect(encoded.hash.startsWith('#g=u.')).toBe(true)

    const decoded = await decodeGraphShareHash(encoded.hash)
    expect(decoded).toEqual({ ok: true, graph })
  })

  it('aceita um hash sem o caractere #', async () => {
    const graph = makeGraph()
    const encoded = await encodeGraphShareHash(graph)
    const decoded = await decodeGraphShareHash(encoded.hash.slice(1))
    expect(decoded).toEqual({ ok: true, graph })
  })

  it('ignora hash inválido sem lançar erro', async () => {
    await expect(decodeGraphShareHash('#g=nao-e-base64')).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
    await expect(decodeGraphShareHash('#outra-coisa')).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
    await expect(decodeGraphShareHash('')).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('rejeita conteúdo base64 que não é um grafo válido', async () => {
    const hash = `#g=u.${btoa('{"version": 99}').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`
    await expect(decodeGraphShareHash(hash)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('avisa quando o grafo é grande demais para um link', async () => {
    const encoded = await encodeGraphShareHash(makeLargeGraph(4000))

    expect(encoded.length).toBeGreaterThan(SHARE_MAX_LENGTH)
    expect(encoded.tooLong).toBe(true)
  })
})

describe('decodeGraphShareHash - entradas inválidas', () => {
  it('rejeita hash vazio, sem payload ou com prefixo desconhecido', async () => {
    await expect(decodeGraphShareHash('#g=')).resolves.toEqual({ ok: false, reason: 'invalid' })
    await expect(decodeGraphShareHash('#g=x.abc')).resolves.toEqual({ ok: false, reason: 'invalid' })
    await expect(decodeGraphShareHash('#g=c.')).resolves.toEqual({ ok: false, reason: 'invalid' })
  })

  it('rejeita base64url com caracteres fora do alfabeto', async () => {
    await expect(decodeGraphShareHash('#g=u.@@@@')).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('rejeita hash comprimido truncado', async () => {
    const encoded = await encodeGraphShareHash(makeGraph())
    const truncated = encoded.hash.slice(0, Math.floor(encoded.hash.length / 2))

    await expect(decodeGraphShareHash(truncated)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('rejeita bytes que não são UTF-8 válido', async () => {
    const hash = `#g=u.${toBase64Url(new Uint8Array([0xff, 0xfe, 0xfd]))}`

    await expect(decodeGraphShareHash(hash)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('rejeita texto UTF-8 que não é JSON', async () => {
    const hash = `#g=u.${toBase64Url(new TextEncoder().encode('não é json'))}`

    await expect(decodeGraphShareHash(hash)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('aceita hash precedido de outros parâmetros na URL', async () => {
    const encoded = await encodeGraphShareHash(makeGraph())
    const decoded = await decodeGraphShareHash(`https://exemplo.test/pagina?x=1${encoded.hash}`)

    expect(decoded).toEqual({ ok: true, graph: makeGraph() })
  })
})

describe('fallbacks de compressão', () => {
  it('usa base64url do JSON quando CompressionStream não existe', async () => {
    vi.stubGlobal('CompressionStream', undefined)

    const encoded = await encodeGraphShareHash(makeGraph())

    expect(encoded.compressed).toBe(false)
    expect(encoded.hash.startsWith('#g=u.')).toBe(true)
  })

  it('informa "unsupported" ao decodificar hash comprimido sem DecompressionStream', async () => {
    const encoded = await encodeGraphShareHash(makeGraph())
    expect(encoded.compressed).toBe(true)

    vi.stubGlobal('DecompressionStream', undefined)

    await expect(decodeGraphShareHash(encoded.hash)).resolves.toEqual({
      ok: false,
      reason: 'unsupported',
    })
  })
})
