/**
 * app/hooks/useRPC.ts
 *
 * Manages the Bare worklet lifecycle and provides a typed RPC interface
 * for communicating with backend/backend.mjs.
 *
 * Protocol: newline-delimited JSON over the BareKit IPC stream.
 *   Request:  { type: 'request',  id, method, params }
 *   Response: { type: 'response', id, result }
 *   Event:    { type: 'event',    name, data }
 */

import { useEffect, useRef, useCallback, useState } from 'react'
import { Worklet } from 'react-native-bare-kit'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const b4a = require('b4a') as { from: (s: string) => Uint8Array; toString: (b: Uint8Array) => string }

// Bundled worklet source (output of `npm run bundle-worklet`).
// The file exports a string containing the full Bare JS bundle.
const WORKLET_BUNDLE: string = require('../../backend/bundle.js')

type EventHandler = (data: unknown) => void
type PendingRequest = { resolve: (v: unknown) => void; reject: (e: Error) => void }

interface RPCHook {
  request: <T = unknown>(method: string, params?: object) => Promise<T>
  isReady: boolean
  peerCount: number
}

// Singleton worklet — shared across all hook instances in the same JS context
let workletInstance: InstanceType<typeof Worklet> | null = null
let workletReady = false
const pendingRequests = new Map<number, PendingRequest>()
const eventListeners = new Map<string, Set<EventHandler>>()
let requestIdCounter = 1
let lineBuffer = ''

function getStorageDir (): string {
  // React Native's document directory — persistent, backed up on iOS
  // Use require here to avoid a top-level import (FileSystem is large)
  try {
    const FS = require('expo-file-system')
    return (FS.documentDirectory ?? '') + 'fidel-vault'
  } catch {
    return 'fidel-vault'
  }
}

function getOrCreateWorklet (): InstanceType<typeof Worklet> {
  if (workletInstance) return workletInstance

  workletInstance = new Worklet()
  // react-native-bare-kit doesn't ship TS declarations for IPC; cast to any
  const IPC = workletInstance.IPC as any // eslint-disable-line @typescript-eslint/no-explicit-any

  IPC.on('data', (chunk: Uint8Array) => {
    lineBuffer += b4a.toString(chunk)
    const lines = lineBuffer.split('\n')
    lineBuffer = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.trim()) continue
      try { dispatch(JSON.parse(line)) } catch {}
    }
  })

  // Inject storageDir as a global before the bundle runs.
  // react-native-bare-kit's Worklet.start(filename, source) — no argv param.
  const storageDir = getStorageDir()
  const preamble = `globalThis.__fidelStorageDir = ${JSON.stringify(storageDir)};\n`
  workletInstance.start('/fidel-backend.js', preamble + WORKLET_BUNDLE)

  return workletInstance
}

function dispatch (msg: { type: string; id?: number; result?: unknown; name?: string; data?: unknown }) {
  if (msg.type === 'response' && msg.id !== undefined) {
    const pending = pendingRequests.get(msg.id)
    if (pending) {
      pendingRequests.delete(msg.id)
      pending.resolve(msg.result)
    }
  } else if (msg.type === 'event' && msg.name) {
    eventListeners.get(msg.name)?.forEach((fn) => fn(msg.data))
  }
}

function ipcRequest<T> (method: string, params: object = {}): Promise<T> {
  if (!workletInstance) return Promise.reject(new Error('Worklet not started'))
  return new Promise<T>((resolve, reject) => {
    const id = requestIdCounter++
    pendingRequests.set(id, { resolve: resolve as (v: unknown) => void, reject })
    ;(workletInstance!.IPC as any).write(b4a.from(JSON.stringify({ type: 'request', id, method, params }) + '\n'))
  })
}

export function useRPCEvent (event: string, handler: EventHandler) {
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  useEffect(() => {
    const fn: EventHandler = (data) => handlerRef.current(data)
    if (!eventListeners.has(event)) eventListeners.set(event, new Set())
    eventListeners.get(event)!.add(fn)
    return () => { eventListeners.get(event)?.delete(fn) }
  }, [event])
}

export function useRPC (): RPCHook {
  const [isReady, setIsReady] = useState(workletReady)
  const [peerCount, setPeerCount] = useState(0)

  useRPCEvent('worklet:ready', () => {
    workletReady = true
    setIsReady(true)
  })

  useRPCEvent('sync:peers', (data) => {
    setPeerCount((data as { count: number }).count)
  })

  useEffect(() => {
    getOrCreateWorklet()
    if (workletReady) setIsReady(true)
  }, [])

  const request = useCallback(
    <T = unknown>(method: string, params?: object) => ipcRequest<T>(method, params),
    []
  )

  return { request, isReady, peerCount }
}
