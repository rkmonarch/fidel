/**
 * src/hooks/useVault.ts
 *
 * Manages TOTP accounts entirely within React Native.
 *   - Storage: expo-secure-store (encrypted, biometric-protected on device)
 *   - TOTP:    Pure JS SHA-1 + HMAC — no native modules, works in Hermes
 *
 * Module-level singleton: all useVault() instances share state so adding an
 * account in /add immediately reflects on the home screen without re-mounting.
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import * as SecureStore from 'expo-secure-store'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Account {
  id: string
  issuer: string
  account: string
  secret: string
  digits: number
  period: number
  addedAt: number
}

export type SafeAccount = Omit<Account, 'secret'>

export interface CodeInfo {
  code: string
  remaining: number
  period: number
}

// ─── Pure-JS SHA-1 ───────────────────────────────────────────────────────────

function rotL (n: number, s: number): number {
  return (n << s) | (n >>> (32 - s))
}

function sha1 (msg: Uint8Array): Uint8Array {
  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE
  let h3 = 0x10325476, h4 = 0xC3D2E1F0

  const bitLen = msg.length * 8
  const padLen = msg.length % 64 < 56 ? 56 - (msg.length % 64) : 120 - (msg.length % 64)
  const buf = new Uint8Array(msg.length + padLen + 8)
  buf.set(msg)
  buf[msg.length] = 0x80
  const dv = new DataView(buf.buffer)
  dv.setUint32(buf.length - 8, Math.floor(bitLen / 0x100000000))
  dv.setUint32(buf.length - 4, bitLen >>> 0)

  for (let i = 0; i < buf.length; i += 64) {
    const w = new Uint32Array(80)
    const chunk = new DataView(buf.buffer, i, 64)
    for (let j = 0; j < 16; j++) w[j] = chunk.getUint32(j * 4)
    for (let j = 16; j < 80; j++) w[j] = rotL(w[j-3] ^ w[j-8] ^ w[j-14] ^ w[j-16], 1)

    let a = h0, b = h1, c = h2, d = h3, e = h4
    for (let j = 0; j < 80; j++) {
      let f: number, k: number
      if      (j < 20) { f = (b & c) | (~b & d);           k = 0x5A827999 }
      else if (j < 40) { f = b ^ c ^ d;                    k = 0x6ED9EBA1 }
      else if (j < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC }
      else             { f = b ^ c ^ d;                    k = 0xCA62C1D6 }
      const t = (rotL(a, 5) + f + e + k + w[j]) | 0
      e = d; d = c; c = rotL(b, 30); b = a; a = t
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0
    h3 = (h3 + d) | 0; h4 = (h4 + e) | 0
  }

  const out = new Uint8Array(20)
  const ov = new DataView(out.buffer)
  ov.setUint32(0, h0 >>> 0); ov.setUint32(4,  h1 >>> 0)
  ov.setUint32(8, h2 >>> 0); ov.setUint32(12, h3 >>> 0)
  ov.setUint32(16, h4 >>> 0)
  return out
}

function hmacSha1 (key: Uint8Array, data: Uint8Array): Uint8Array {
  const BLOCK = 64
  const k = key.length > BLOCK ? sha1(key) : key
  const kp = new Uint8Array(BLOCK)
  kp.set(k)
  const ipad = kp.map(b => b ^ 0x36)
  const opad = kp.map(b => b ^ 0x5c)
  const inner = new Uint8Array(BLOCK + data.length)
  inner.set(ipad); inner.set(data, BLOCK)
  const outer = new Uint8Array(BLOCK + 20)
  outer.set(opad); outer.set(sha1(inner), BLOCK)
  return sha1(outer)
}

// ─── TOTP — RFC 6238 ─────────────────────────────────────────────────────────

function base32Decode (s: string): Uint8Array {
  const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  s = s.replace(/\s/g, '').replace(/=+$/, '').toUpperCase()
  let bits = 0, value = 0
  const out: number[] = []
  for (const ch of s) {
    const idx = CHARS.indexOf(ch)
    if (idx < 0) continue
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8 }
  }
  return new Uint8Array(out)
}

export function generateTOTP (secret: string, period = 30, digits = 6): CodeInfo {
  const key = base32Decode(secret)
  const now = Math.floor(Date.now() / 1000)
  const counter = Math.floor(now / period)
  const remaining = period - (now % period)

  const counterBuf = new Uint8Array(8)
  let c = counter
  for (let i = 7; i >= 0; i--) {
    counterBuf[i] = c & 0xff
    c = Math.floor(c / 256)
  }

  const hash = hmacSha1(key, counterBuf)
  const offset = hash[hash.length - 1] & 0x0f
  const code = (
    ((hash[offset]     & 0x7f) * 16777216) +
    ((hash[offset + 1] & 0xff) *    65536) +
    ((hash[offset + 2] & 0xff) *      256) +
     (hash[offset + 3] & 0xff)
  ) % Math.pow(10, digits)

  return {
    code: code.toString().padStart(digits, '0'),
    remaining,
    period,
  }
}

// ─── Secure Storage ───────────────────────────────────────────────────────────

const STORE_KEY = 'fidel_accounts_v1'

async function loadAccounts (): Promise<Account[]> {
  try {
    const raw = await SecureStore.getItemAsync(STORE_KEY)
    if (!raw) return []
    return JSON.parse(raw) as Account[]
  } catch {
    return []
  }
}

async function saveAccounts (accounts: Account[]): Promise<void> {
  await SecureStore.setItemAsync(STORE_KEY, JSON.stringify(accounts))
}

// ─── Module-level singleton store ─────────────────────────────────────────────
// All useVault() instances share the same state so cross-screen updates
// (e.g. adding in /add and seeing it on home) work without re-mounting.

type Listener = () => void
let _accounts: Account[] = []
let _isReady = false
const _listeners = new Set<Listener>()
let _loadPromise: Promise<void> | null = null

function notify () { _listeners.forEach(fn => fn()) }

function setAccounts (accounts: Account[]) {
  _accounts = accounts
  notify()
}

function ensureLoaded (): Promise<void> {
  if (_loadPromise) return _loadPromise
  _loadPromise = loadAccounts().then(accts => {
    _accounts = accts
    _isReady = true
    notify()
  })
  return _loadPromise
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

type CodeMap = Record<string, CodeInfo>

interface VaultHook {
  accounts: SafeAccount[]
  codes: CodeMap
  isReady: boolean
  addAccount: (params: {
    issuer: string
    account: string
    secret: string
    digits?: number
    period?: number
  }) => Promise<{ ok: boolean; error?: string }>
  deleteAccount: (id: string) => Promise<void>
}

export function useVault (): VaultHook {
  const [, forceUpdate] = useState(0)
  const [codes, setCodes] = useState<CodeMap>({})
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Subscribe to module-level state changes
  useEffect(() => {
    const listener: Listener = () => forceUpdate(n => n + 1)
    _listeners.add(listener)
    ensureLoaded()
    return () => { _listeners.delete(listener) }
  }, [])

  // 1-second polling loop for live codes
  useEffect(() => {
    if (!_isReady) return

    function tick () {
      const next: CodeMap = {}
      for (const a of _accounts) {
        try {
          next[a.id] = generateTOTP(a.secret, a.period, a.digits)
        } catch {
          next[a.id] = { code: '------', remaining: 30, period: 30 }
        }
      }
      setCodes(next)
    }

    tick()
    pollRef.current = setInterval(tick, 1000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [_isReady, _accounts.length])  // eslint-disable-line react-hooks/exhaustive-deps

  const addAccount = useCallback(async ({
    issuer, account, secret, digits = 6, period = 30,
  }: {
    issuer: string; account: string; secret: string; digits?: number; period?: number
  }) => {
    if (!issuer.trim() || !account.trim() || !secret.trim()) {
      return { ok: false, error: 'Service name, account, and secret are required' }
    }

    try {
      generateTOTP(secret, period, digits)
    } catch {
      return { ok: false, error: 'Invalid TOTP secret — check the base32 key' }
    }

    const rand = Math.random().toString(36).slice(2, 10)
    const id = Date.now().toString(36) + rand

    const newAccount: Account = {
      id,
      issuer: issuer.trim(),
      account: account.trim(),
      secret: secret.replace(/\s/g, '').toUpperCase(),
      digits,
      period,
      addedAt: Date.now(),
    }

    const updated = [..._accounts, newAccount]
    await saveAccounts(updated)
    setAccounts(updated)

    return { ok: true }
  }, [])

  const deleteAccount = useCallback(async (id: string) => {
    const updated = _accounts.filter(a => a.id !== id)
    await saveAccounts(updated)
    setAccounts(updated)
  }, [])

  const safeAccounts: SafeAccount[] = _accounts.map(({ secret: _s, ...a }) => a)

  return { accounts: safeAccounts, codes, isReady: _isReady, addAccount, deleteAccount }
}
