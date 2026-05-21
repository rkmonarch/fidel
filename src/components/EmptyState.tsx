// src/components/EmptyState.tsx
// Full-screen onboarding shown when no accounts exist.
// Explains what Fidel is, key features, and drives the user to add their first account.

import React from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
} from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme'

interface FeatureRowProps {
  icon: string
  title: string
  description: string
}

function FeatureRow ({ icon, title, description }: FeatureRowProps) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureIcon}>
        <Text style={styles.featureIconText}>{icon}</Text>
      </View>
      <View style={styles.featureText}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDescription}>{description}</Text>
      </View>
    </View>
  )
}

export function EmptyState () {
  const router = useRouter()

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.logoMark}>
          <Text style={styles.logoLetter}>F</Text>
        </View>
        <Text style={styles.heroTitle}>Welcome to Fidel</Text>
        <Text style={styles.heroSubtitle}>
          Your 2FA codes, fully private.{'\n'}No servers. No cloud. Just yours.
        </Text>
      </View>

      {/* Feature list */}
      <View style={styles.features}>
        <FeatureRow
          icon="🔐"
          title="Scan & generate codes"
          description="Add any service that supports 2FA by scanning its QR code or entering the secret manually."
        />
        <View style={styles.featureDivider} />
        <FeatureRow
          icon="⚡"
          title="Live 30-second codes"
          description="Codes refresh automatically. Tap any account to instantly copy the code to your clipboard."
        />
        <View style={styles.featureDivider} />
        <FeatureRow
          icon="🌐"
          title="Peer-to-peer sync"
          description="Pair with your other devices and your vault syncs directly — no middleman, no account needed."
        />
        <View style={styles.featureDivider} />
        <FeatureRow
          icon="🔒"
          title="Biometric protection"
          description="Face ID or fingerprint locks your vault. Secrets never leave your device unencrypted."
        />
      </View>

      {/* Compatible services */}
      <View style={styles.compatSection}>
        <Text style={styles.compatLabel}>Works with any TOTP service</Text>
        <View style={styles.compatTags}>
          {['GitHub', 'Google', 'Twitter', 'Dropbox', 'AWS', 'Cloudflare', '+ more'].map((s) => (
            <View key={s} style={styles.tag}>
              <Text style={styles.tagText}>{s}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* CTA */}
      <TouchableOpacity
        style={styles.ctaButton}
        onPress={() => router.push('/add')}
        activeOpacity={0.88}
      >
        <Text style={styles.ctaButtonText}>Add Your First Account</Text>
      </TouchableOpacity>

      <Text style={styles.ctaHint}>Scan a QR code or enter a secret key</Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xxl,
  },

  // Hero
  hero: {
    alignItems: 'center',
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  logoMark: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    ...Shadows.button,
  },
  logoLetter: {
    fontSize: 38,
    fontWeight: '800',
    color: Colors.textInverse,
    letterSpacing: -1,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: Spacing.sm,
  },
  heroSubtitle: {
    fontSize: Typography.bodySize,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Feature list
  features: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.xs,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureIconText: {
    fontSize: 20,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: Typography.bodySize,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 3,
  },
  featureDescription: {
    fontSize: Typography.captionSize + 1,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  featureDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginLeft: Spacing.md + 40 + Spacing.md,
  },

  // Compatible services
  compatSection: {
    marginBottom: Spacing.xl,
  },
  compatLabel: {
    fontSize: Typography.captionSize,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },
  compatTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  tag: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
  },
  tagText: {
    fontSize: Typography.captionSize,
    fontWeight: '500',
    color: Colors.textSecondary,
  },

  // CTA
  ctaButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
    marginBottom: Spacing.sm,
    ...Shadows.button,
  },
  ctaButtonText: {
    color: Colors.textInverse,
    fontSize: Typography.subtitleSize,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  ctaHint: {
    textAlign: 'center',
    fontSize: Typography.captionSize + 1,
    color: Colors.textTertiary,
  },
})
