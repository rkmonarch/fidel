/**
 * backend/backend.mjs
 * Fidel — Bare Worklet
 *
 * Runs in the Bare JS runtime (separate thread from React Native).
 * Communicates with the RN UI via a JSON request/response protocol
 * over the BareKit IPC stream.
 *
 * Responsibilities:
 *   - Manage the Autopass encrypted vault (add/list/delete TOTP accounts)
 *   - Generate TOTP codes via otplib (RFC 6238)
 *   - Handle P2P sync: create invite, accept invite, live replication
 *   - Emit push events to UI (sync status, peer count, worklet ready)
 */

import Autopass from 'autopass'
import Corestore from 'corestore'
import b4a from 'b4a'
import goodbye from 'graceful-goodbye'
import { authenticator } from 'otplib'
import path from 'bare-path'
import fs from 'bare-fs'

// ─── IPC Protocol ─────────────────────────────────────────────────────────────
// Messages are newline-delimited JSON over the BareKit IPC stream.
// Request:  { type: 'request',  id: number, method: string, params: object }
// Response: { type: 'response', id: number, result: object }
// Event:    { type: 'event',    name: string, data: object }

const { IPC } = BareKit

let buffer = ''

IPC.on('data', (chunk) => {
  buffer += b4a.toString(chunk)
  const lines = buffer.split('\n')
  buffer = lines.pop() // last element may be incomplete
  for (const line of lines) {
    if (!line.trim()) continue
    try {
      handleMessage(JSON.parse(line))
    } catch (err) {
      sendEvent('error', { message: err.message })
    }
  }
})

function send (obj) {
  IPC.write(b4a.from(JSON.stringify(obj) + '\n'))
}

function sendResponse (id, result) {
  send({ type: 'response', id, result })
}

function sendEvent (name, data) {
  send({ type: 'event', name, data })
}

// ─── Request Router ───────────────────────────────────────────────────────────

const handlers = {}

function respond (method, fn) {
  handlers[method] = fn
}

async function handleMessage (msg) {
  if (msg.type !== 'request') return
  const handler = handlers[msg.method]
  if (!handler) {
    sendResponse(msg.id, { ok: false, error: `Unknown method: ${msg.method}` })
    return
  }
  try {
    const result = await handler(msg.params || {})
    sendResponse(msg.id, result)
  } catch (err) {
    sendResponse(msg.id, { ok: false, error: err.message })
  }
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ACCOUNTS_PREFIX = 'fidel/account/'

// ─── Storage Path ─────────────────────────────────────────────────────────────
// Passed from the RN side as the first argument, or falls back to cwd.

const storageDir = (Bare.argv && Bare.argv[0]) || path.join('.', 'fidel-vault')

if (!fs.existsSync(storageDir)) {
  fs.mkdirSync(storageDir, { recursive: true })
}

// ─── State ────────────────────────────────────────────────────────────────────

let store = null
let vault = null
const peers = new Set()

// ─── Vault Init ───────────────────────────────────────────────────────────────

async function initVault () {
  store = new Corestore(path.join(storageDir, 'corestore'))
  await store.ready()

  vault = new Autopass(store)
  await vault.ready()

  vault.on('update', () => {
    sendEvent('sync:update', { peerCount: peers.size })
  })

  vault.on('peer-add', (peer) => {
    peers.add(peer)
    sendEvent('sync:peers', { count: peers.size })
  })

  vault.on('peer-remove', (peer) => {
    peers.delete(peer)
    sendEvent('sync:peers', { count: peers.size })
  })
}

// ─── TOTP Helpers ─────────────────────────────────────────────────────────────

authenticator.options = {
  step: 30,
  digits: 6,
  algorithm: 'sha1',
  window: 1,
}

function generateCode (secret) {
  try {
    return {
      code: authenticator.generate(secret),
      remaining: authenticator.timeRemaining(),
      period: authenticator.options.step,
    }
  } catch {
    return { code: '------', remaining: 30, period: 30 }
  }
}

// ─── Account Helpers ──────────────────────────────────────────────────────────

function accountKey (id) {
  return ACCOUNTS_PREFIX + id
}

async function putAccount (account) {
  await vault.put(accountKey(account.id), b4a.from(JSON.stringify(account)))
}

async function getAccount (id) {
  const entry = await vault.get(accountKey(id))
  if (!entry) return null
  return JSON.parse(b4a.toString(entry.value))
}

async function getAllAccounts () {
  const accounts = []
  for await (const entry of vault.list({ gt: ACCOUNTS_PREFIX, lt: ACCOUNTS_PREFIX + '\xFF' })) {
    try {
      accounts.push(JSON.parse(b4a.toString(entry.value)))
    } catch {}
  }
  return accounts
}

function safeAccount (a) {
  const { secret, ...rest } = a
  return rest
}

// ─── RPC Handlers ─────────────────────────────────────────────────────────────

respond('vault:init', async ({ storageDir: dir }) => {
  try {
    if (dir && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    await initVault()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

respond('account:add', async ({ issuer, account, secret, algorithm = 'SHA1', digits = 6, period = 30 }) => {
  if (!secret || !issuer || !account) {
    return { ok: false, error: 'issuer, account, and secret are required' }
  }
  try {
    authenticator.generate(secret.replace(/\s/g, '').toUpperCase())
  } catch {
    return { ok: false, error: 'Invalid TOTP secret — check the base32 encoding' }
  }

  const rand = Math.random().toString(36).slice(2, 10)
  const id = `${Date.now().toString(36)}${rand}`
  const entry = {
    id,
    issuer: issuer.trim(),
    account: account.trim(),
    secret: secret.replace(/\s/g, '').toUpperCase(),
    algorithm,
    digits,
    period,
    addedAt: Date.now(),
  }

  await putAccount(entry)
  return { ok: true, account: safeAccount(entry) }
})

respond('account:list', async () => {
  const accounts = await getAllAccounts()
  return { ok: true, accounts: accounts.map(safeAccount) }
})

respond('account:delete', async ({ id }) => {
  await vault.del(accountKey(id))
  return { ok: true }
})

respond('account:getCode', async ({ id }) => {
  const account = await getAccount(id)
  if (!account) return { ok: false, error: 'Account not found' }
  return { ok: true, ...generateCode(account.secret) }
})

// Batch fetch — called every second by the UI polling loop
respond('account:getCodes', async () => {
  const accounts = await getAllAccounts()
  const codes = {}
  for (const a of accounts) {
    codes[a.id] = generateCode(a.secret)
  }
  return { ok: true, codes }
})

// ─── Sync / Pairing ───────────────────────────────────────────────────────────

respond('sync:createInvite', async () => {
  const secret = await vault.createPairingSecret()
  return { ok: true, invite: b4a.toString(secret, 'hex') }
})

respond('sync:acceptInvite', async ({ invite }) => {
  await vault.pair(b4a.from(invite, 'hex'))
  return { ok: true }
})

respond('sync:status', async () => {
  return {
    ok: true,
    peerCount: peers.size,
    synced: vault?.core?.length > 0,
  }
})

// ─── Graceful Shutdown ────────────────────────────────────────────────────────

goodbye(async () => {
  if (vault) await vault.close()
  if (store) await store.close()
})

// ─── Ready ────────────────────────────────────────────────────────────────────

sendEvent('worklet:ready', { version: '1.0.0' })
