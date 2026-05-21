// backend/bundle.js
// Self-contained Fidel worklet — uses only Bare built-in modules (crypto, fs, path).
// No bare-pack step required. Implements RFC 6238 TOTP from scratch.

module.exports = `
(function () {
  'use strict'

  // ─── Built-in Bare modules ─────────────────────────────────────────────────
  const { createHmac } = require('crypto')
  const fs   = require('fs')
  const path = require('path')

  // ─── IPC protocol: newline-delimited JSON ──────────────────────────────────
  const { IPC } = BareKit

  function send (obj) {
    IPC.write(Buffer.from(JSON.stringify(obj) + '\\n'))
  }
  function sendResponse (id, result) { send({ type: 'response', id, result }) }
  function sendEvent (name, data)    { send({ type: 'event', name, data }) }

  let _buf = ''
  IPC.on('data', (chunk) => {
    _buf += chunk.toString()
    const lines = _buf.split('\\n')
    _buf = lines.pop()
    for (const line of lines) {
      if (!line.trim()) continue
      try { handleMessage(JSON.parse(line)) } catch (e) {
        sendEvent('error', { message: e.message })
      }
    }
  })

  // ─── Request router ────────────────────────────────────────────────────────
  const handlers = {}
  function respond (method, fn) { handlers[method] = fn }
  async function handleMessage (msg) {
    if (msg.type !== 'request') return
    const fn = handlers[msg.method]
    if (!fn) return sendResponse(msg.id, { ok: false, error: 'Unknown method: ' + msg.method })
    try   { sendResponse(msg.id, await fn(msg.params || {})) }
    catch (e) { sendResponse(msg.id, { ok: false, error: e.message }) }
  }

  // ─── Storage ───────────────────────────────────────────────────────────────
  const storageDir = (globalThis.__fidelStorageDir || '.') + '/fidel-vault'
  const dbPath = storageDir + '/accounts.json'

  function ensureDir () {
    if (!fs.existsSync(storageDir)) fs.mkdirSync(storageDir, { recursive: true })
  }

  function loadAccounts () {
    try {
      if (!fs.existsSync(dbPath)) return {}
      return JSON.parse(fs.readFileSync(dbPath, 'utf8'))
    } catch { return {} }
  }

  function saveAccounts (db) {
    ensureDir()
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2))
  }

  // ─── TOTP — RFC 6238 ──────────────────────────────────────────────────────
  function base32Decode (s) {
    const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
    s = s.replace(/\\s/g, '').replace(/=+$/, '').toUpperCase()
    let bits = 0, value = 0
    const out = []
    for (const ch of s) {
      const idx = CHARS.indexOf(ch)
      if (idx < 0) continue
      value = (value << 5) | idx
      bits += 5
      if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8 }
    }
    return Buffer.from(out)
  }

  function generateTOTP (secret, step = 30, digits = 6) {
    const key     = base32Decode(secret)
    const counter = Math.floor(Date.now() / 1000 / step)
    const buf     = Buffer.alloc(8)
    buf.writeBigInt64BE(BigInt(counter))
    const hash   = createHmac('sha1', key).update(buf).digest()
    const offset = hash[hash.length - 1] & 0x0f
    const code   = (
      ((hash[offset]     & 0x7f) << 24) |
      ((hash[offset + 1] & 0xff) << 16) |
      ((hash[offset + 2] & 0xff) <<  8) |
       (hash[offset + 3] & 0xff)
    ) % Math.pow(10, digits)
    const remaining = step - (Math.floor(Date.now() / 1000) % step)
    return {
      code: code.toString().padStart(digits, '0'),
      remaining,
      period: step,
    }
  }

  // ─── Handlers ──────────────────────────────────────────────────────────────
  respond('vault:init', async () => {
    try { ensureDir(); return { ok: true } }
    catch (e) { return { ok: false, error: e.message } }
  })

  respond('account:add', async ({ issuer, account, secret, digits = 6, period = 30 }) => {
    if (!issuer || !account || !secret)
      return { ok: false, error: 'issuer, account, and secret are required' }
    try { base32Decode(secret) } catch {
      return { ok: false, error: 'Invalid base32 secret' }
    }
    // Quick smoke-test that HMAC runs without throwing
    try { generateTOTP(secret, period, digits) } catch (e) {
      return { ok: false, error: 'Invalid TOTP secret: ' + e.message }
    }
    const rand = Math.random().toString(36).slice(2, 10)
    const id   = Date.now().toString(36) + rand
    const db   = loadAccounts()
    db[id] = { id, issuer: issuer.trim(), account: account.trim(),
               secret: secret.replace(/\\s/g, '').toUpperCase(),
               digits, period, addedAt: Date.now() }
    saveAccounts(db)
    const { secret: _s, ...safe } = db[id]
    return { ok: true, account: safe }
  })

  respond('account:list', async () => {
    const db = loadAccounts()
    const accounts = Object.values(db).map(({ secret, ...a }) => a)
    return { ok: true, accounts }
  })

  respond('account:delete', async ({ id }) => {
    const db = loadAccounts()
    delete db[id]
    saveAccounts(db)
    return { ok: true }
  })

  respond('account:getCodes', async () => {
    const db = loadAccounts()
    const codes = {}
    for (const [id, a] of Object.entries(db)) {
      try { codes[id] = generateTOTP(a.secret, a.period, a.digits) }
      catch { codes[id] = { code: '------', remaining: 30, period: 30 } }
    }
    return { ok: true, codes }
  })

  respond('account:getCode', async ({ id }) => {
    const db = loadAccounts()
    const a  = db[id]
    if (!a) return { ok: false, error: 'Account not found' }
    return { ok: true, ...generateTOTP(a.secret, a.period, a.digits) }
  })

  respond('sync:status',       async () => ({ ok: true, peerCount: 0, synced: false }))
  respond('sync:createInvite', async () => ({ ok: false, error: 'P2P sync coming soon' }))
  respond('sync:acceptInvite', async () => ({ ok: false, error: 'P2P sync coming soon' }))

  // ─── Ready ─────────────────────────────────────────────────────────────────
  sendEvent('worklet:ready', { version: '1.0.0' })
})()
`
