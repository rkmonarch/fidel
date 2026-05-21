// app/index.tsx
// Home screen — live list of TOTP accounts with 1-second polling.

import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  View, Text, FlatList, StyleSheet, SafeAreaView,
  TouchableOpacity, Alert, StatusBar, RefreshControl, Image,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useRPC, useRPCEvent } from '../src/hooks/useRPC'
import { AccountCard, Account, CodeInfo } from '../src/components/AccountCard'
import { SyncStatusBadge } from '../src/components/SyncStatusBadge'
import { EmptyState } from '../src/components/EmptyState'
import { Colors, Typography, Spacing, Radius, Shadows } from '../src/theme'

type CodeMap = Record<string, CodeInfo>

export default function HomeScreen () {
  const router = useRouter()
  const { request, isReady, peerCount } = useRPC()

  const [accounts, setAccounts] = useState<Account[]>([])
  const [codes, setCodes] = useState<CodeMap>({})
  const [vaultReady, setVaultReady] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Init vault once the worklet is ready
  useEffect(() => {
    if (!isReady) return
    ;(async () => {
      const res = await request<{ ok: boolean }>('vault:init')
      if (res.ok) {
        setVaultReady(true)
        await loadAccounts()
      }
    })()
  }, [isReady])

  // 1-second polling loop for live codes
  useEffect(() => {
    if (!vaultReady) return
    pollRef.current = setInterval(async () => {
      const res = await request<{ ok: boolean; codes: CodeMap }>('account:getCodes')
      if (res.ok) setCodes(res.codes)
    }, 1000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [vaultReady, request])

  const loadAccounts = useCallback(async () => {
    const res = await request<{ ok: boolean; accounts: Account[] }>('account:list')
    if (res.ok) setAccounts(res.accounts)
  }, [request])

  // Reload after adding a new account (coming back from /add modal)
  useRPCEvent('account:added', () => { loadAccounts() })

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    await loadAccounts()
    setRefreshing(false)
  }, [loadAccounts])

  const handleDelete = useCallback((id: string) => {
    const acct = accounts.find((a) => a.id === id)
    Alert.alert(
      'Remove Account',
      `Remove ${acct?.issuer} (${acct?.account}) from Fidel?\n\nThis action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await request('account:delete', { id })
            setAccounts((prev) => prev.filter((a) => a.id !== id))
            setCodes((prev) => { const c = { ...prev }; delete c[id]; return c })
          },
        },
      ]
    )
  }, [accounts, request])

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <Image
            source={require('../assets/images/icon.png')}
            style={styles.headerIcon}
          />
          <View>
            <Text style={styles.title}>Fidel</Text>
            <Text style={styles.subtitle}>
              {accounts.length === 0
                ? 'No accounts'
                : `${accounts.length} account${accounts.length !== 1 ? 's' : ''}`}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <SyncStatusBadge peerCount={peerCount} />
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={() => router.push('/settings')}
            hitSlop={8}
          >
            <Text style={styles.settingsIcon}>⚙</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => router.push('/add')}
            activeOpacity={0.85}
          >
            <Text style={styles.addBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* List */}
      <FlatList
        data={accounts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <AccountCard
            account={item}
            codeInfo={codes[item.id]}
            onLongPress={handleDelete}
          />
        )}
        ListEmptyComponent={vaultReady ? <EmptyState /> : null}
        contentContainerStyle={accounts.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
  },
  title: {
    fontSize: Typography.titleSize,
    fontWeight: Typography.titleWeight,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: Typography.captionSize + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  settingsBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.button,
  },
  addBtnText: {
    fontSize: 24,
    color: Colors.textInverse,
    lineHeight: 28,
    fontWeight: '300',
  },
  list: {
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
  },
  emptyContainer: {
    flex: 1,
  },
})
