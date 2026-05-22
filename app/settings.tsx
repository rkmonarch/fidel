// app/settings.tsx
// Settings screen — P2P sync (invite/accept), biometrics info, vault stats.

import React, { useState, useCallback } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView,
  StatusBar, ScrollView, Alert, ActivityIndicator,
  TextInput,
} from 'react-native'
import { useRouter } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { useRPC } from '../src/hooks/useRPC'
import { useVault } from '../src/hooks/useVault'
import { useBiometrics } from '../src/hooks/useBiometrics'
import { Colors, Typography, Spacing, Radius, Shadows } from '../src/theme'

function Section ({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  )
}

function Row ({
  label, value, onPress, destructive, chevron = true,
}: {
  label: string
  value?: string
  onPress?: () => void
  destructive?: boolean
  chevron?: boolean
}) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <Text style={[styles.rowLabel, destructive && styles.rowLabelDestructive]}>{label}</Text>
      <View style={styles.rowRight}>
        {value ? <Text style={styles.rowValue}>{value}</Text> : null}
        {chevron && onPress ? <Text style={styles.chevron}>›</Text> : null}
      </View>
    </TouchableOpacity>
  )
}

function Divider () {
  return <View style={styles.divider} />
}

export default function SettingsScreen () {
  const router = useRouter()
  const { request, peerCount } = useRPC()
  const { accounts, deleteAccount } = useVault()
  const { isAvailable, biometricType } = useBiometrics()

  const [invite, setInvite] = useState<string | null>(null)
  const [generatingInvite, setGeneratingInvite] = useState(false)
  const [acceptInput, setAcceptInput] = useState('')
  const [accepting, setAccepting] = useState(false)

  const createInvite = useCallback(async () => {
    setGeneratingInvite(true)
    const res = await request<{ ok: boolean; invite?: string; error?: string }>('sync:createInvite')
    setGeneratingInvite(false)
    if (!res.ok || !res.invite) {
      Alert.alert('Error', res.error ?? 'Could not create invite')
      return
    }
    setInvite(res.invite)
  }, [request])

  const copyInvite = useCallback(async () => {
    if (!invite) return
    await Clipboard.setStringAsync(invite)
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    Alert.alert('Copied', 'Invite code copied to clipboard. Paste it on your other device.')
  }, [invite])

  const acceptInvite = useCallback(async () => {
    const code = acceptInput.trim()
    if (!code) return
    setAccepting(true)
    const res = await request<{ ok: boolean; error?: string }>('sync:acceptInvite', { invite: code })
    setAccepting(false)
    if (!res.ok) {
      Alert.alert('Invalid Code', res.error ?? 'Could not connect to the other device')
      return
    }
    setAcceptInput('')
    Alert.alert('Syncing', 'Connected! Your vault will sync automatically when both devices are online.')
  }, [acceptInput, request])

  const clearVault = useCallback(() => {
    Alert.alert(
      'Delete All Accounts',
      `This will permanently delete all ${accounts.length} account${accounts.length !== 1 ? 's' : ''} from your vault. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            for (const a of accounts) await deleteAccount(a.id)
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
            router.back()
          },
        },
      ]
    )
  }, [accounts, deleteAccount, router])

  const biometricLabel = biometricType === 'face'
    ? 'Face ID'
    : biometricType === 'fingerprint'
    ? 'Fingerprint'
    : 'Not available'

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 56 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* P2P Sync */}
        <Section title="P2P Sync">
          <Row label="Connected Peers" value={`${peerCount}`} chevron={false} />
          <Divider />
          <Row
            label="Create Invite"
            value="Pair a new device"
            onPress={generatingInvite ? undefined : createInvite}
          />
          {invite && (
            <View style={styles.inviteBox}>
              <Text style={styles.inviteLabel}>Your invite code</Text>
              <Text style={styles.inviteCode} numberOfLines={2} selectable>{invite}</Text>
              <TouchableOpacity style={styles.copyBtn} onPress={copyInvite}>
                <Text style={styles.copyBtnText}>Copy Invite Code</Text>
              </TouchableOpacity>
            </View>
          )}
          {generatingInvite && (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={Colors.primary} size="small" />
              <Text style={styles.loadingText}>Generating invite…</Text>
            </View>
          )}
          <Divider />
          <View style={styles.acceptWrap}>
            <Text style={styles.fieldLabel}>Accept Invite from Another Device</Text>
            <View style={styles.acceptRow}>
              <TextInput
                style={styles.acceptInput}
                placeholder="Paste invite code here"
                placeholderTextColor={Colors.textTertiary}
                value={acceptInput}
                onChangeText={setAcceptInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={[styles.acceptBtn, !acceptInput.trim() && styles.acceptBtnDisabled]}
                onPress={acceptInvite}
                disabled={!acceptInput.trim() || accepting}
              >
                {accepting
                  ? <ActivityIndicator color={Colors.textInverse} size="small" />
                  : <Text style={styles.acceptBtnText}>Join</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </Section>

        {/* Security */}
        <Section title="Security">
          <Row label="Biometric Unlock" value={biometricLabel} chevron={false} />
          <Divider />
          <Row label="Vault Storage" value="Local (on-device)" chevron={false} />
          <Divider />
          <Row label="Encryption" value="End-to-end (Autopass)" chevron={false} />
        </Section>

        {/* About */}
        <Section title="About">
          <Row label="Version" value="1.0.0" chevron={false} />
          <Divider />
          <Row label="Built with" value="Pear Runtime + Bare" chevron={false} />
          <Divider />
          <Row label="Storage" value="100% local, zero cloud" chevron={false} />
        </Section>

        {/* Danger Zone */}
        <Section title="Danger Zone">
          <Row
            label="Delete All Accounts"
            value={accounts.length > 0 ? `${accounts.length} account${accounts.length !== 1 ? 's' : ''}` : 'Empty'}
            onPress={accounts.length > 0 ? clearVault : undefined}
            destructive
            chevron={false}
          />
        </Section>

        <Text style={styles.footer}>
          Fidel stores your secrets locally and syncs peer-to-peer.{'\n'}No servers. No cloud. Your data, your devices.
        </Text>

      </ScrollView>
    </SafeAreaView>
  )
}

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
  backText: {
    fontSize: Typography.bodySize,
    color: Colors.primary,
    fontWeight: '500',
  },
  scroll: {
    paddingBottom: Spacing.xxl,
  },
  section: {
    marginTop: Spacing.lg,
    marginHorizontal: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.captionSize,
    fontWeight: '700',
    color: Colors.textTertiary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  rowLabel: {
    fontSize: Typography.bodySize,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  rowLabelDestructive: {
    color: Colors.danger,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  rowValue: {
    fontSize: Typography.bodySize - 1,
    color: Colors.textSecondary,
  },
  chevron: {
    fontSize: 20,
    color: Colors.gray400,
    lineHeight: 22,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginLeft: Spacing.md,
  },

  // Invite
  inviteBox: {
    margin: Spacing.md,
    marginTop: 0,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  inviteLabel: {
    fontSize: Typography.captionSize,
    fontWeight: '600',
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  inviteCode: {
    fontFamily: 'Menlo',
    fontSize: 11,
    color: Colors.primaryDark,
    marginBottom: Spacing.md,
    lineHeight: 16,
  },
  copyBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    ...Shadows.button,
  },
  copyBtnText: {
    color: Colors.textInverse,
    fontWeight: '600',
    fontSize: Typography.bodySize - 1,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  loadingText: {
    fontSize: Typography.bodySize - 1,
    color: Colors.textSecondary,
  },

  // Accept
  acceptWrap: { padding: Spacing.md },
  fieldLabel: {
    fontSize: Typography.captionSize + 1,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  acceptRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  acceptInput: {
    flex: 1,
    backgroundColor: Colors.gray50,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: Typography.bodySize - 1,
    color: Colors.textPrimary,
  },
  acceptBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    ...Shadows.button,
  },
  acceptBtnDisabled: {
    backgroundColor: Colors.gray400,
    shadowOpacity: 0,
  },
  acceptBtnText: {
    color: Colors.textInverse,
    fontWeight: '700',
    fontSize: Typography.bodySize - 1,
  },

  footer: {
    textAlign: 'center',
    fontSize: Typography.captionSize,
    color: Colors.textTertiary,
    lineHeight: 18,
    marginTop: Spacing.xl,
    marginHorizontal: Spacing.xl,
  },
})
