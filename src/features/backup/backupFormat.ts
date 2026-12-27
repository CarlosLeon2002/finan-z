import type { AppState } from '../../types'
import { isISODateTime, isRecord, parseAppState } from '../../storage/schema'
import { APP_VERSION } from '../../lib/appVersion'

/**
 * Formato de respaldo `.txt`.
 *
 * El archivo tiene una parte legible (la que ya exporta la app) y un bloque
 * estructurado entre marcadores. La firma SHA-256 cubre el JSON exacto, así que
 * cualquier edición, corte o pegado incompleto se detecta antes de restaurar.
 *
 *   # FINANC-ING:BACKUP:1
 *   # GENERATED:2026-10-21T...
 *   # CHECKSUM:sha256:<64 hex>
 *   # PAYLOAD-BEGIN
 *   { "format": "financ-ing/backup", ... }
 *   # PAYLOAD-END
 */

export const BACKUP_MARKER = '# FINANC-ING:BACKUP:1'
/** Cabecera de la versión anterior: se acepta para no perder copias antiguas. */
export const LEGACY_BACKUP_MARKER = '# FINAN-Z:BACKUP:1'
export const BACKUP_CHECKSUM_PREFIX = '# CHECKSUM:sha256:'
export const BACKUP_GENERATED_PREFIX = '# GENERATED:'
export const BACKUP_BEGIN = '# PAYLOAD-BEGIN'
export const BACKUP_END = '# PAYLOAD-END'
export const BACKUP_FORMAT = 'financ-ing/backup'
const LEGACY_BACKUP_FORMAT = 'finan-z/backup'
export const BACKUP_FORMAT_VERSION = 1
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024

interface BackupEnvelope {
  format: typeof BACKUP_FORMAT
  formatVersion: typeof BACKUP_FORMAT_VERSION
  appVersion: string
  exportedAt: string
  state: AppState
}

export interface BackupPreview {
  state: AppState
  exportedAt: string
  appVersion: string
  checksum: string
  encrypted: boolean
}

const ENCRYPTED_FORMAT_VERSION = 2
const PBKDF2_ITERATIONS = 600_000

export type BackupErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'notBackup'
  | 'unsupported'
  | 'checksum'
  | 'corrupt'
  | 'schema'
  | 'encrypted'
  | 'password'

export class BackupError extends Error {
  readonly code: BackupErrorCode

  constructor(code: BackupErrorCode) {
    super(code)
    this.name = 'BackupError'
    this.code = code
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    // Sin Web Crypto no se puede verificar la firma: es más seguro no restaurar.
    throw new BackupError('unsupported')
  }
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  )
  return toHex(new Uint8Array(digest))
}

function buildEnvelope(state: AppState): BackupEnvelope {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    state,
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw new BackupError('unsupported')
  const material = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function buildEncryptedEnvelope(
  state: AppState,
  passphrase: string,
): Promise<Record<string, unknown>> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw new BackupError('unsupported')
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16))
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt)
  const cipher = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(JSON.stringify(state)),
  )
  return {
    format: BACKUP_FORMAT,
    formatVersion: ENCRYPTED_FORMAT_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    encrypted: true,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(cipher)),
  }
}

/** Bloque estructurado listo para anexar al final del reporte legible. */
export async function buildBackupBlock(state: AppState, passphrase?: string): Promise<string> {
  const envelope = passphrase
    ? await buildEncryptedEnvelope(state, passphrase)
    : buildEnvelope(state)
  const payload = JSON.stringify(envelope, null, 2)
  const checksum = await sha256(payload)

  return [
    BACKUP_MARKER,
    `${BACKUP_GENERATED_PREFIX}${envelope.exportedAt}`,
    `${BACKUP_CHECKSUM_PREFIX}${checksum}`,
    BACKUP_BEGIN,
    payload,
    BACKUP_END,
  ].join('\n')
}

/** Parsea y valida un respaldo completo. Lanza `BackupError` si no es válido. */
export async function parseBackupText(text: string, passphrase?: string): Promise<BackupPreview> {
  if (!text.trim()) throw new BackupError('empty')
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    throw new BackupError('tooLarge')
  }

  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const markers = new Set([BACKUP_MARKER, LEGACY_BACKUP_MARKER])
  const markerIndex = lines.findIndex((line) => markers.has(line.trim()))
  if (markerIndex < 0) throw new BackupError('notBackup')

  // Un archivo con dos cabeceras es ambiguo: no se intenta adivinar.
  const duplicateHeader = lines.some(
    (line, index) => index > markerIndex && markers.has(line.trim()),
  )
  if (duplicateHeader) throw new BackupError('corrupt')

  const beginIndex = lines.findIndex(
    (line, index) => index > markerIndex && line.trim() === BACKUP_BEGIN,
  )
  if (beginIndex < 0) throw new BackupError('corrupt')

  const endIndex = lines.findIndex(
    (line, index) => index > beginIndex && line.trim() === BACKUP_END,
  )
  if (endIndex < 0) throw new BackupError('corrupt')

  const metadata = lines.slice(markerIndex + 1, beginIndex)
  const checksumLine = metadata.find((line) => line.startsWith(BACKUP_CHECKSUM_PREFIX))
  if (!checksumLine) throw new BackupError('checksum')

  const expected = checksumLine.slice(BACKUP_CHECKSUM_PREFIX.length).trim().toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(expected)) throw new BackupError('checksum')

  const payload = lines.slice(beginIndex + 1, endIndex).join('\n')
  if (!payload.trim()) throw new BackupError('corrupt')

  const actual = await sha256(payload)
  if (!timingSafeEqual(actual, expected)) throw new BackupError('checksum')

  let parsed: unknown
  try {
    parsed = JSON.parse(payload)
  } catch {
    throw new BackupError('corrupt')
  }

  if (!isRecord(parsed)) throw new BackupError('corrupt')
  if (parsed.format !== BACKUP_FORMAT && parsed.format !== LEGACY_BACKUP_FORMAT) {
    throw new BackupError('notBackup')
  }
  if (
    typeof parsed.appVersion !== 'string' ||
    parsed.appVersion.length > 40 ||
    !isISODateTime(parsed.exportedAt)
  ) {
    throw new BackupError('corrupt')
  }

  // Copia cifrada (v2): sin contraseña no se puede ni mirar el contenido.
  if (parsed.encrypted === true) {
    if (parsed.formatVersion !== ENCRYPTED_FORMAT_VERSION) {
      throw new BackupError('unsupported')
    }
    if (
      typeof parsed.salt !== 'string' ||
      parsed.salt.length > 64 ||
      typeof parsed.iv !== 'string' ||
      parsed.iv.length > 64 ||
      typeof parsed.data !== 'string' ||
      parsed.data.length > MAX_BACKUP_BYTES
    ) {
      throw new BackupError('corrupt')
    }
    if (!passphrase) throw new BackupError('encrypted')

    let stateValue: unknown
    try {
      const subtle = globalThis.crypto?.subtle
      if (!subtle) throw new BackupError('unsupported')
      const key = await deriveKey(passphrase, base64ToBytes(parsed.salt))
      const plain = await subtle.decrypt(
        { name: 'AES-GCM', iv: base64ToBytes(parsed.iv) as BufferSource },
        key,
        base64ToBytes(parsed.data) as BufferSource,
      )
      stateValue = JSON.parse(new TextDecoder().decode(plain))
    } catch (error) {
      if (error instanceof BackupError) throw error
      throw new BackupError('password')
    }

    const decryptedResult = parseAppState(stateValue)
    if (!decryptedResult.ok) throw new BackupError('schema')
    return {
      state: decryptedResult.value,
      exportedAt: parsed.exportedAt,
      appVersion: parsed.appVersion,
      checksum: expected,
      encrypted: true,
    }
  }

  if (parsed.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new BackupError('unsupported')
  }

  const result = parseAppState(parsed.state)
  if (!result.ok) throw new BackupError('schema')

  return {
    state: result.value,
    exportedAt: parsed.exportedAt,
    appVersion: parsed.appVersion,
    checksum: expected,
    encrypted: false,
  }
}
