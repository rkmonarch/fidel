import React from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme'

const STATS = [
  { icon: '🚫', number: '0',   label: 'Servers' },
  { icon: '🔐', number: 'E2E', label: 'Encrypted' },
  { icon: '📡', number: 'P2P', label: 'Sync' },
]

export function EmptyState () {
  const router = useRouter()

  return (
    <View style={styles.container}>

      {/* Hero */}
      <View style={styles.hero}>
        <Image
          source={require('../../assets/images/icon.png')}
          style={styles.icon}
        />

        <Text style={styles.headline}>
          2FA without{'\n'}the{' '}
          <Text style={styles.headlineAccent}>cloud.</Text>
        </Text>

        <Text style={styles.sub}>
          Your secrets live on your device only.{'\n'}No account. No server. Ever.
        </Text>
      </View>

      {/* Stats */}
      <View style={styles.statsCard}>
        {STATS.map((s, i) => (
          <React.Fragment key={s.label}>
            {i > 0 && <View style={styles.statDivider} />}
            <View style={styles.stat}>
              <Text style={styles.statIcon}>{s.icon}</Text>
              <Text style={styles.statNumber}>{s.number}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>

      {/* CTA */}
      <View style={styles.ctaWrap}>
        <TouchableOpacity
          style={styles.cta}
          onPress={() => router.push('/add')}
          activeOpacity={0.85}
        >
          <Text style={styles.ctaText}>Add Your First Account</Text>
        </TouchableOpacity>
        <Text style={styles.hint}>Scan a QR code or enter a secret key</Text>
      </View>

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
    gap: 28,
  },

  // Hero
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 18,
    ...Shadows.button,
  },
  headline: {
    fontSize: 34,
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
    letterSpacing: -1.2,
    lineHeight: 40,
  },
  headlineAccent: {
    color: Colors.primary,
  },
  sub: {
    fontSize: Typography.bodySize - 1,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 2,
  },

  // Stats card
  statsCard: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.xl,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: `${Colors.primary}22`,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: Typography.captionSize,
    fontWeight: '500',
    color: Colors.primary,
    opacity: 0.7,
    letterSpacing: 0.2,
  },
  statDivider: {
    width: 1,
    height: 44,
    backgroundColor: `${Colors.primary}30`,
  },

  // CTA
  ctaWrap: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cta: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md + 2,
    alignSelf: 'stretch',
    alignItems: 'center',
    ...Shadows.button,
  },
  ctaText: {
    color: Colors.textInverse,
    fontSize: Typography.subtitleSize,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  hint: {
    fontSize: Typography.captionSize + 1,
    color: Colors.textTertiary,
  },
})
