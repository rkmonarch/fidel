// app/add.tsx
// Add Account screen — QR scanner tab + manual entry tab.

import React, { useState, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, StatusBar, ScrollView, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from 'react-native'
import { useRouter } from 'expo-router'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useVault } from '../src/hooks/useVault'
import { Colors, Typography, Spacing, Radius, Shadows } from '../src/theme'

type Tab = 'scan' | 'manual'

// Parse otpauth:// URI (Google Authenticator standard)
function parseOtpauth (uri: string) {
  try {
    const url = new URL(uri)
    if (url.protocol !== 'otpauth:') return null
    const type = url.hostname // 'totp'
    if (type !== 'totp') return null

    // label = "Issuer:Account" or just "Account"
    const label = decodeURIComponent(url.pathname.slice(1))
    const colonIdx = label.indexOf(':')
    const issuer = colonIdx >= 0 ? label.slice(0, colonIdx).trim() : ''
    const account = colonIdx >= 0 ? label.slice(colonIdx + 1).trim() : label.trim()

    const params = url.searchParams
    const secret = params.get('secret') ?? ''
    const issuerParam = params.get('issuer') ?? issuer
    const algorithm = params.get('algorithm') ?? 'SHA1'
    const digits = parseInt(params.get('digits') ?? '6', 10)
    const period = parseInt(params.get('period') ?? '30', 10)

    return { issuer: issuerParam || issuer, account, secret, algorithm, digits, period }
  } catch {
    return null
  }
}

function QRScanner ({ onScanned }: { onScanned: (data: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions()
  const [scanned, setScanned] = useState(false)

  if (!permission) return <ActivityIndicator color={Colors.primary} style={{ flex: 1 }} />

  if (!permission.granted) {
    return (
      <View style={styles.permissionWrap}>
        <Text style={styles.permissionTitle}>Camera Access Needed</Text>
        <Text style={styles.permissionBody}>
          Fidel needs camera access to scan QR codes from your accounts.
        </Text>
        <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
          <Text style={styles.permissionBtnText}>Grant Access</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.scannerWrap}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : ({ data }) => {
          setScanned(true)
          onScanned(data)
        }}
      />
      {/* Viewfinder overlay */}
      <View style={styles.overlay}>
        <View style={styles.viewfinder}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>
        <Text style={styles.scanHint}>Point at a QR code from your service</Text>
      </View>
    </View>
  )
}

function ManualEntry ({ onSubmit, loading }: { onSubmit: (data: any) => void; loading: boolean }) {
  const [issuer, setIssuer] = useState('')
  const [account, setAccount] = useState('')
  const [secret, setSecret] = useState('')

  const canSubmit = issuer.trim() && account.trim() && secret.trim()

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.manualScroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.fieldLabel}>Service Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. GitHub"
          placeholderTextColor={Colors.textTertiary}
          value={issuer}
          onChangeText={setIssuer}
          autoCapitalize="words"
          autoCorrect={false}
        />

        <Text style={styles.fieldLabel}>Account / Email</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. you@example.com"
          placeholderTextColor={Colors.textTertiary}
          value={account}
          onChangeText={setAccount}
          autoCapitalize="none"
          keyboardType="email-address"
          autoCorrect={false}
        />

        <Text style={styles.fieldLabel}>Secret Key</Text>
        <TextInput
          style={[styles.input, styles.secretInput]}
          placeholder="Base32 secret from your service"
          placeholderTextColor={Colors.textTertiary}
          value={secret}
          onChangeText={setSecret}
          autoCapitalize="characters"
          autoCorrect={false}
          spellCheck={false}
        />
        <Text style={styles.secretHint}>
          Found in the 2FA setup page, usually shown as a text alternative to the QR code.
        </Text>

        <TouchableOpacity
          style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
          onPress={() => canSubmit && onSubmit({ issuer, account, secret })}
          disabled={!canSubmit || loading}
          activeOpacity={0.85}
        >
          {loading
            ? <ActivityIndicator color={Colors.textInverse} />
            : <Text style={styles.submitBtnText}>Add Account</Text>
          }
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

export default function AddAccountScreen () {
  const router = useRouter()
  const vault = useVault()
  const [tab, setTab] = useState<Tab>('scan')
  const [loading, setLoading] = useState(false)

  const addAccount = useCallback(async (params: {
    issuer: string; account: string; secret: string; digits?: number; period?: number
  }) => {
    setLoading(true)
    const res = await vault.addAccount(params)
    setLoading(false)

    if (!res.ok) {
      Alert.alert('Could Not Add Account', res.error ?? 'Unknown error')
      return
    }
    router.back()
  }, [vault, router])

  const handleQRScanned = useCallback((data: string) => {
    const parsed = parseOtpauth(data)
    if (!parsed || !parsed.secret) {
      Alert.alert('Invalid QR Code', 'This QR code does not contain a valid TOTP account.', [
        { text: 'Try Again', onPress: () => {} },
      ])
      return
    }
    addAccount({
      issuer: parsed.issuer,
      account: parsed.account,
      secret: parsed.secret,
      digits: parsed.digits,
      period: parsed.period,
    })
  }, [addAccount])

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Account</Text>
        <View style={{ width: 56 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'scan' && styles.tabActive]}
          onPress={() => setTab('scan')}
        >
          <Text style={[styles.tabText, tab === 'scan' && styles.tabTextActive]}>Scan QR</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'manual' && styles.tabActive]}
          onPress={() => setTab('manual')}
        >
          <Text style={[styles.tabText, tab === 'manual' && styles.tabTextActive]}>Manual</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {tab === 'scan'
          ? <QRScanner onScanned={handleQRScanned} />
          : <ManualEntry onSubmit={addAccount} loading={loading} />
        }
      </View>
    </SafeAreaView>
  )
}

const CORNER = 24

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  headerTitle: {
    fontSize: Typography.subtitleSize,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  cancelText: {
    fontSize: Typography.bodySize,
    color: Colors.primary,
    fontWeight: '500',
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    backgroundColor: Colors.gray100,
    borderRadius: Radius.md,
    padding: 3,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: Radius.sm + 2,
  },
  tabActive: {
    backgroundColor: Colors.surface,
    ...Shadows.card,
  },
  tabText: {
    fontSize: Typography.bodySize - 1,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.primary,
  },
  content: { flex: 1, marginTop: Spacing.md },

  // QR Scanner
  scannerWrap: { flex: 1, overflow: 'hidden', borderRadius: Radius.lg, margin: Spacing.md },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  viewfinder: {
    width: 220,
    height: 220,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: '#FFFFFF',
    borderWidth: 3,
  },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 4 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 4 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 4 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 4 },
  scanHint: {
    marginTop: Spacing.lg,
    color: '#FFFFFF',
    fontSize: Typography.bodySize - 1,
    fontWeight: '500',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  // Permission
  permissionWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  permissionTitle: { fontSize: Typography.subtitleSize, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm },
  permissionBody: { fontSize: Typography.bodySize, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xl },
  permissionBtn: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.full, ...Shadows.button },
  permissionBtnText: { color: Colors.textInverse, fontWeight: '600', fontSize: Typography.bodySize },

  // Manual entry
  manualScroll: { padding: Spacing.md },
  fieldLabel: { fontSize: Typography.captionSize + 1, fontWeight: '600', color: Colors.textSecondary, marginBottom: Spacing.xs, marginTop: Spacing.md },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 13,
    fontSize: Typography.bodySize,
    color: Colors.textPrimary,
  },
  secretInput: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', letterSpacing: 1 },
  secretHint: { fontSize: Typography.captionSize, color: Colors.textTertiary, marginTop: Spacing.xs, lineHeight: 17 },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
    marginTop: Spacing.xl,
    ...Shadows.button,
  },
  submitBtnDisabled: { backgroundColor: Colors.gray400, shadowOpacity: 0 },
  submitBtnText: { color: Colors.textInverse, fontSize: Typography.subtitleSize, fontWeight: '600' },
})
