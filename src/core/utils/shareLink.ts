import type { Graph } from '../types'
import { parseGraphFile, toGraphFile } from './graphFile'

/** Limite aproximado para compartilhar um grafo por link. */
export const SHARE_MAX_LENGTH = 8192
export const SHARE_HASH_PREFIX = '#g='

const COMPRESSED_PREFIX = 'c.'
const UNCOMPRESSED_PREFIX = 'u.'

export interface EncodedShareLink {
  hash: string
  compressed: boolean
  length: number
  tooLong: boolean
}

export type ShareDecodeResult =
  | { ok: true; graph: Graph }
  | { ok: false; reason: 'invalid' | 'unsupported' }

export interface ShareEncodeOptions {
  /** Força o modo sem compressão (usado nos testes e como fallback). */
  compress?: boolean
}

function canCompress(): boolean {
  return typeof CompressionStream !== 'undefined'
}

function canDecompress(): boolean {
  return typeof DecompressionStream !== 'undefined'
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null
  if (value.length === 0) return new Uint8Array()
  const padding = value.length % 4 === 0 ? '' : '='.repeat(4 - (value.length % 4))
  try {
    const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/') + padding)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return bytes
  } catch {
    return null
  }
}

async function gzipBytes(bytes: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

async function gunzipBytes(bytes: Uint8Array): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))
    const buffer = await new Response(stream).arrayBuffer()
    return new Uint8Array(buffer)
  } catch {
    return null
  }
}

/**
 * Codifica o grafo em um hash de URL (`#g=...`).
 * Usa gzip + base64url quando o navegador oferece CompressionStream;
 * caso contrário, cai para JSON compacto + base64url.
 */
export async function encodeGraphShareHash(
  graph: Graph,
  options: ShareEncodeOptions = {},
): Promise<EncodedShareLink> {
  const json = JSON.stringify(toGraphFile(graph))
  const rawBytes = new TextEncoder().encode(json)
  const shouldCompress = options.compress ?? canCompress()

  let payload = rawBytes
  let compressed = false
  if (shouldCompress && canCompress()) {
    try {
      payload = await gzipBytes(rawBytes)
      compressed = true
    } catch {
      payload = rawBytes
      compressed = false
    }
  }

  const prefix = compressed ? COMPRESSED_PREFIX : UNCOMPRESSED_PREFIX
  const hash = `${SHARE_HASH_PREFIX}${prefix}${bytesToBase64Url(payload)}`

  return {
    hash,
    compressed,
    length: hash.length,
    tooLong: hash.length > SHARE_MAX_LENGTH,
  }
}

function extractPayload(hash: string): string | null {
  const hashIndex = hash.indexOf('#')
  const fragment = hashIndex >= 0 ? hash.slice(hashIndex + 1) : hash
  if (!fragment.startsWith('g=')) return null
  const payload = fragment.slice(2)
  return payload.length > 0 ? payload : null
}

/** Decodifica um hash `#g=...`; qualquer problema retorna `ok: false` sem lançar. */
export async function decodeGraphShareHash(hash: string): Promise<ShareDecodeResult> {
  const payload = extractPayload(hash)
  if (!payload) return { ok: false, reason: 'invalid' }

  let rawBytes: Uint8Array<ArrayBuffer> | null
  if (payload.startsWith(COMPRESSED_PREFIX)) {
    if (!canDecompress()) return { ok: false, reason: 'unsupported' }
    const compressedBytes = base64UrlToBytes(payload.slice(COMPRESSED_PREFIX.length))
    if (!compressedBytes) return { ok: false, reason: 'invalid' }
    rawBytes = await gunzipBytes(compressedBytes)
  } else if (payload.startsWith(UNCOMPRESSED_PREFIX)) {
    rawBytes = base64UrlToBytes(payload.slice(UNCOMPRESSED_PREFIX.length))
  } else {
    return { ok: false, reason: 'invalid' }
  }

  if (!rawBytes) return { ok: false, reason: 'invalid' }

  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(rawBytes)
  } catch {
    return { ok: false, reason: 'invalid' }
  }

  let value: unknown
  try {
    value = JSON.parse(text) as unknown
  } catch {
    return { ok: false, reason: 'invalid' }
  }

  const parsed = parseGraphFile(value)
  return parsed.ok ? { ok: true, graph: parsed.graph } : { ok: false, reason: 'invalid' }
}
