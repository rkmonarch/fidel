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
import b4a from 'b4a'
import * as FileSystem from 'expo-file-system'

// Dynamic require of the bundled worklet (output of `npm run bundle-worklet`)
// Falls back to a minimal stub if the bundle hasn't been built yet.
let WORKLET_BUNDLE: string
try {
  WORKLET_BUNDLE = require('../../backend/bundle.js') as string
} catch {
  // Stub for development before the worklet is bundled
  WORKLET_BUNDLE = `
    const { IPC } = BareKit
    const send = (o) => IPC.write(Buffer.from(JSON.stringify(o) + '\\n'))
    send({ type: 'event', name: 'worklet:ready', data: { version: 'stub' } })
    let buf = ''
    IPC.on('data', (chunk) => {
      buf += chunk.toString()
      const lines = buf.split('\\n')
      buf = lines.pop()
      for (const line of lines) {
        if (!line.trim()) continue
        try {
          const msg = JSON.parse(line)
          if (msg.type === 'request') {
            send({ type: 'response', id: msg.id, result: { ok: true, stub: true } })
          }
        } catch {}
      }
    })
  `
}

type EventHandler = (data: unknown) => void
type PendingRequest = { resolve: (v: unknown) => void; reject: (e: Error) => void }

interface RPCHook {
  request: <T = unknown>(method: string, params?: object) => Promise<T>
  isReady: boolean
  peerCount: number
}

// Singleton worklet — shared across all hook instances
let workletInstance: InstanceType<typeof Worklet> | null = null
let workletReady = false
const pendingRequests = new Map<number, PendingRequest>()
const eventListeners = new Map<string, Set<EventHandler>>()
let requestIdCounter = 1
let lineBuffer = ''

function getOrCreateWorklet (storageDir: string): InstanceType<typeof Worklet> {
  if (workletInstance) return workletInstance

  workletInstance = new Worklet()
  const { IPC } = workletInstance

  IPC.on('data', (chunk: Uint8Array) => {
    lineBuffer += b4a.toString(chunk)
    const lines = lineBuffer.split('\n')
    lineBuffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.trim()) continue
      try {
        dispatch(JSON.parse(line))
      } catch {}
    }
  })

  // Pass storage directory as argv[0] to the worklet
  workletInstance.start('/fidel-backend.js', WORKLET_BUNDLE, [storageDir])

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
    const listeners = eventListeners.get(msg.name)
    if (listeners) listeners.forEach((fn) => fn(msg.data))
  }
}

function ipcRequest<T> (method: string, params: object = {}): Promise<T> {
  if (!workletInstance) return Promise.reject(new Error('Worklet not started'))
  return new Promise<T>((resolve, reject) => {
    const id = requestIdCounter++
    pendingRequests.set(id, {
      resolve: resolve as (v: unknown) => void,
      reject,
    })
    const msg = JSON.stringify({ type: 'request', id, method, params }) + '\n'
    workletInstance!.IPC.write(b4a.from(msg))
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

  // Listen for worklet:ready event
  useRPCEvent('worklet:ready', () => {
    workletReady = true
    setIsReady(true)
  })

  useRPCEvent('sync:peers', (data) => {
    setPeerCount((data as { count: number }).count)
  })

  useEffect(() => {
    const storageDir =
      (FileSystem.documentDirectory ?? '') + 'fidel-vault'
    getOrCreateWorklet(storageDir)
    // If already ready (e.g. hot reload), reflect that
    if (workletReady) setIsReady(true)
  }, [])

  const request = useCallback(<T = unknown>(method: string, params?: object) => {
    return ipcRequest<T>(method, params)
  }, [])

  return { request, isReady, peerCount }
}
