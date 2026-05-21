// app/hooks/useBiometrics.ts
// Biometric authentication hook wrapping expo-local-authentication.

import { useState, useEffect, useCallback } from 'react'
import * as LocalAuthentication from 'expo-local-authentication'

export type BiometricType = 'face' | 'fingerprint' | 'none'

interface BiometricsHook {
  isAvailable: boolean
  biometricType: BiometricType
  authenticate: () => Promise<boolean>
}

export function useBiometrics (): BiometricsHook {
  const [isAvailable, setIsAvailable] = useState(false)
  const [biometricType, setBiometricType] = useState<BiometricType>('none')

  useEffect(() => {
    ;(async () => {
      const hasHW = await LocalAuthentication.hasHardwareAsync()
      const enrolled = await LocalAuthentication.isEnrolledAsync()
      setIsAvailable(hasHW && enrolled)

      if (hasHW && enrolled) {
        const types = await LocalAuthentication.supportedAuthenticationTypesAsync()
        if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
          setBiometricType('face')
        } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
          setBiometricType('fingerprint')
        }
      }
    })()
  }, [])

  const authenticate = useCallback(async (): Promise<boolean> => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Fidel',
        fallbackLabel: 'Use Passcode',
        disableDeviceFallback: false,
      })
      return result.success
    } catch {
      return false
    }
  }, [])

  return { isAvailable, biometricType, authenticate }
}
