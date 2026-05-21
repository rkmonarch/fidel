// app/components/SyncStatusBadge.tsx
// Small pill showing the current P2P peer count.

import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Colors, Radius, Typography } from '../theme'

interface SyncStatusBadgeProps {
  peerCount: number
}

export function SyncStatusBadge ({ peerCount }: SyncStatusBadgeProps) {
  const connected = peerCount > 0

  return (
    <View style={[styles.badge, connected ? styles.connected : styles.offline]}>
      <View style={[styles.dot, connected ? styles.dotConnected : styles.dotOffline]} />
      <Text style={[styles.label, connected ? styles.labelConnected : styles.labelOffline]}>
        {connected ? `${peerCount} peer${peerCount !== 1 ? 's' : ''}` : 'Local'}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    gap: 5,
  },
  connected: {
    backgroundColor: '#D1FAE5',
  },
  offline: {
    backgroundColor: Colors.gray100,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotConnected: {
    backgroundColor: Colors.success,
  },
  dotOffline: {
    backgroundColor: Colors.gray400,
  },
  label: {
    fontSize: Typography.captionSize,
    fontWeight: '600',
  },
  labelConnected: {
    color: '#065F46',
  },
  labelOffline: {
    color: Colors.textSecondary,
  },
})
