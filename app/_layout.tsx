// app/_layout.tsx
// Root layout for expo-router. Wraps the whole app in a biometric lock gate.
// The vault is only accessible after successful authentication.

import React, { useState, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, SafeAreaView, StatusBar,
} from 'react-native'
import { Stack } from 'expo-router'
import { useBiometrics } from '../src/hooks/useBiometrics'
import { Colors, Typography, Spacing, Radius, Shadows } from '../src/theme'

function LockScreen ({ onUnlock }: { onUnlock: () => void }) {
  const { isAvailable, biometricType, authenticate } = useBiometrics()
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-trigger biometric prompt on mount
  useEffect(() => {
    if (isAvailable) triggerAuth()
    else if (isAvailable === false) {
      // No biometrics enrolled — skip lock
      onUnlock()
    }
  }, [isAvailable])

  async function triggerAuth () {
    setChecking(true)
    setError(null)
    const ok = await authenticate()
    setChecking(false)
    if (ok) onUnlock()
    else setError('Authentication failed. Tap to try again.')
  }

  const label = biometricType === 'face'
    ? 'Unlock with Face ID'
    : biometricType === 'fingerprint'
    ? 'Unlock with Fingerprint'
    : 'Open Fidel'

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <View style={styles.content}>
        <View style={styles.logoMark}>
          <Text style={styles.logoLetter}>F</Text>
        </View>

        <Text style={styles.appName}>Fidel</Text>
        <Text style={styles.tagline}>Your private authenticator</Text>

        {checking ? (
          <ActivityIndicator color={Colors.primary} size="large" style={styles.loader} />
        ) : (
          <TouchableOpacity style={styles.unlockBtn} onPress={triggerAuth} activeOpacity={0.85}>
            <Text style={styles.unlockBtnText}>{label}</Text>
          </TouchableOpacity>
        )}

        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </SafeAreaView>
  )
}

export default function RootLayout () {
  const [unlocked, setUnlocked] = useState(false)

  if (!unlocked) {
    return <LockScreen onUnlock={() => setUnlocked(true)} />
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
        animation: 'ios_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="settings" />
    </Stack>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  logoMark: {
    width: 84,
    height: 84,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    ...Shadows.button,
  },
  logoLetter: {
    fontSize: 46,
    fontWeight: '800',
    color: Colors.textInverse,
    letterSpacing: -1,
  },
  appName: {
    fontSize: 34,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -1,
    marginBottom: Spacing.xs,
  },
  tagline: {
    fontSize: Typography.bodySize,
    color: Colors.textSecondary,
    marginBottom: Spacing.xxl,
  },
  loader: {
    marginTop: Spacing.lg,
  },
  unlockBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.full,
    ...Shadows.button,
  },
  unlockBtnText: {
    color: Colors.textInverse,
    fontSize: Typography.subtitleSize,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  error: {
    color: Colors.danger,
    fontSize: Typography.captionSize + 1,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
})
