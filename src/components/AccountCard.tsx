// app/components/AccountCard.tsx
// TOTP account card — shows issuer avatar, account name, live code, countdown ring.
// Tap to copy code. Long-press to delete.

import React, { useCallback } from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { CountdownRing } from './CountdownRing'
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme'

export interface Account {
  id: string
  issuer: string
  account: string
}

export interface CodeInfo {
  code: string
  remaining: number
  period: number
}

interface AccountCardProps {
  account: Account
  codeInfo?: CodeInfo
  onLongPress?: (id: string) => void
}

// "123456" → "123 456"
function formatCode (code: string): string {
  if (code.length === 6) return `${code.slice(0, 3)} ${code.slice(3)}`
  return code
}

// Deterministic pastel background from issuer name
function avatarBg (name: string): string {
  const palette = ['#DBEAFE', '#D1FAE5', '#FEF3C7', '#FCE7F3', '#EDE9FE', '#E0F2FE', '#FFF7ED']
  let h = 0
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
  return palette[Math.abs(h) % palette.length]
}

function avatarFg (name: string): string {
  const palette = ['#1D4ED8', '#065F46', '#92400E', '#9D174D', '#5B21B6', '#0369A1', '#9A3412']
  let h = 0
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
  return palette[Math.abs(h) % palette.length]
}

export function AccountCard ({ account, codeInfo, onLongPress }: AccountCardProps) {
  const hasCode = codeInfo && codeInfo.code !== '------'
  const isExpiring = (codeInfo?.remaining ?? 30) <= 8

  const handlePress = useCallback(async () => {
    if (!hasCode) return
    await Clipboard.setStringAsync(codeInfo!.code.replace(/\s/g, ''))
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }, [hasCode, codeInfo])

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={() => onLongPress?.(account.id)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {/* Avatar */}
      <View style={[styles.avatar, { backgroundColor: avatarBg(account.issuer) }]}>
        <Text style={[styles.avatarText, { color: avatarFg(account.issuer) }]}>
          {account.issuer.slice(0, 2).toUpperCase()}
        </Text>
      </View>

      {/* Text */}
      <View style={styles.content}>
        <Text style={styles.issuer} numberOfLines={1}>{account.issuer}</Text>
        <Text style={styles.accountName} numberOfLines={1}>{account.account}</Text>
        <Text
          style={[
            styles.code,
            isExpiring && styles.codeExpiring,
            !hasCode && styles.codePlaceholder,
          ]}
        >
          {hasCode ? formatCode(codeInfo!.code) : '••• •••'}
        </Text>
      </View>

      {/* Ring + seconds */}
      <View style={styles.ring}>
        <CountdownRing remaining={codeInfo?.remaining ?? 30} period={codeInfo?.period ?? 30} />
        <Text style={styles.seconds}>{hasCode ? `${codeInfo!.remaining}s` : '--'}</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginHorizontal: Spacing.md,
    marginVertical: 5,
    ...Shadows.card,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  issuer: {
    fontSize: Typography.subtitleSize - 1,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 1,
  },
  accountName: {
    fontSize: Typography.captionSize,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  code: {
    fontSize: Typography.codeSize,
    fontWeight: Typography.codeWeight,
    color: Colors.codeText,
    letterSpacing: Typography.codeLetterSpacing,
    fontVariant: ['tabular-nums'],
  },
  codeExpiring: {
    color: Colors.warning,
  },
  codePlaceholder: {
    color: Colors.textTertiary,
    letterSpacing: 4,
  },
  ring: {
    alignItems: 'center',
    gap: 2,
  },
  seconds: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textTertiary,
  },
})
