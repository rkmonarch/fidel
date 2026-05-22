/**
 * src/hooks/useRPC.ts
 *
 * Stub RPC hook — worklet is reserved for future P2P sync (Autopass/Hypercore).
 * Core TOTP and storage now live in useVault.ts (Web Crypto + expo-secure-store).
 * This hook stays in place so settings.tsx can show sync UI with "coming soon" stubs.
 */

import { useCallback } from 'react'

interface RPCHook {
  request: <T = unknown>(method: string, params?: object) => Promise<T>
  isReady: boolean
  peerCount: number
}

export function useRPCEvent (_event: string, _handler: (data: unknown) => void) {
  // No-op until P2P worklet is wired up
}

export function useRPC (): RPCHook {
  const request = useCallback(async <T = unknown>(method: string, _params?: object): Promise<T> => {
    if (method === 'sync:status') return { ok: true, peerCount: 0, synced: false } as T
    return { ok: false, error: 'P2P sync coming soon' } as T
  }, [])

  return { request, isReady: false, peerCount: 0 }
}
