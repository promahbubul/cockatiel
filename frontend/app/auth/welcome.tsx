import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { COLORS } from '../../src/constants/theme';

const LOGO = require('../../assets/images/logo.png');

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* Top Logo / Hero Icon */}
        <View style={styles.heroSection}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" accessibilityLabel="Cockatiel" />
          <Text style={styles.brandTitle}>Cockatiel</Text>
          <Text style={styles.brandSubtitle}>Chat and call your flock.</Text>
        </View>

        {/* CTA Buttons */}
        <View style={styles.footerSection}>
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => router.push('/auth/register')}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaText}>Get Started</Text>
            <ArrowRight size={20} color={COLORS.white} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginSecondaryButton}
            onPress={() => router.push('/auth/login')}
            activeOpacity={0.7}
          >
            <Text style={styles.loginSecondaryText}>I already have an account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  // Logo, name and tagline sit in the middle of the space above the buttons
  heroSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 128,
    height: 128,
    marginBottom: 16,
  },
  brandTitle: {
    fontSize: 36,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  brandSubtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  footerSection: {
    marginBottom: 10,
  },
  ctaButton: {
    flexDirection: 'row',
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.white,
    marginRight: 8,
  },
  loginSecondaryButton: {
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  loginSecondaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
  },
});
