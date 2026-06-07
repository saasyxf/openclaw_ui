const DB_NAME = 'openclaw_web_device'
const DB_VERSION = 1
const STORE_NAME = 'identity'
const IDENTITY_KEY = 'device'

export interface DeviceIdentity {
  id: string
  publicKeyRaw: string
  keyPair: CryptoKeyPair
}

interface StoredIdentity {
  version: 1
  deviceId: string
  publicKeyRaw: string
  jwkPublic: JsonWebKey
  jwkPrivate: JsonWebKey
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function idbGet<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const req = tx.objectStore(STORE_NAME).get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

function idbPut(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const req = tx.objectStore(STORE_NAME).put(value, key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

function bufToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function exportPublicKeyRaw(key: CryptoKey): Promise<ArrayBuffer> {
  const spki = await crypto.subtle.exportKey('spki', key)
  return spki.slice(12)
}

async function fingerprintKey(key: CryptoKey): Promise<string> {
  const raw = await exportPublicKeyRaw(key)
  const hash = await crypto.subtle.digest('SHA-256', raw)
  return bufToHex(hash)
}

export async function getOrCreateDeviceIdentity(): Promise<DeviceIdentity> {
  const db = await openDB()
  const stored = await idbGet<StoredIdentity>(db, IDENTITY_KEY)

  if (stored?.version === 1) {
    try {
      const privateKey = await crypto.subtle.importKey(
        'jwk',
        stored.jwkPrivate,
        { name: 'Ed25519' },
        true,
        ['sign'],
      )
      const publicKey = await crypto.subtle.importKey(
        'jwk',
        stored.jwkPublic,
        { name: 'Ed25519' },
        true,
        ['verify'],
      )
      db.close()
      return {
        id: stored.deviceId,
        publicKeyRaw: stored.publicKeyRaw,
        keyPair: { privateKey, publicKey },
      }
    } catch {
      /* regenerate */
    }
  }

  const keyPair = (await crypto.subtle.generateKey('Ed25519', true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair
  const raw = await exportPublicKeyRaw(keyPair.publicKey)
  const publicKeyRaw = bufToBase64Url(raw)
  const deviceId = await fingerprintKey(keyPair.publicKey)
  const jwkPublic = await crypto.subtle.exportKey('jwk', keyPair.publicKey)
  const jwkPrivate = await crypto.subtle.exportKey('jwk', keyPair.privateKey)

  await idbPut(db, IDENTITY_KEY, {
    version: 1,
    deviceId,
    publicKeyRaw,
    jwkPublic,
    jwkPrivate,
  } satisfies StoredIdentity)
  db.close()

  return { id: deviceId, publicKeyRaw, keyPair }
}

export function buildDeviceAuthPayload(params: {
  deviceId: string
  clientId: string
  clientMode: string
  role: string
  scopes: string[]
  signedAtMs: number
  token: string | null
  nonce?: string | null
}): string {
  const version = params.nonce ? 'v2' : 'v1'
  const scopes = params.scopes.join(',')
  const token = params.token ?? ''
  const base = [
    version,
    params.deviceId,
    params.clientId,
    params.clientMode,
    params.role,
    scopes,
    String(params.signedAtMs),
    token,
  ]
  if (version === 'v2') base.push(params.nonce ?? '')
  return base.join('|')
}

export async function signPayload(privateKey: CryptoKey, payload: string): Promise<string> {
  const data = new TextEncoder().encode(payload)
  const sig = await crypto.subtle.sign('Ed25519', privateKey, data)
  return bufToBase64Url(sig)
}
