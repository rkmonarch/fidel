// app/components/EmptyState.tsx
// Shown on the home screen when no accounts have been added yet.

import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Colors, Typography, Spacing, Radius } from '../theme'

export function EmptyState () {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Text style={styles.icon}>🔐</Text>
      </View>
      <Text style={styles.title}>No accounts yet</Text>
      <Text style={styles.body}>
        Tap the <Text style={styles.bold}>+</Text> button to add your first TOTP account by scanning a QR code or entering the secret manually.
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: Radius.xl,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  icon: {
    fontSize: 36,
  },
  title: {
    fontSize: Typography.subtitleSize,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  body: {
    fontSize: Typography.bodySize,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  bold: {
    fontWeight: '700',
    color: Colors.primary,
  },
})
