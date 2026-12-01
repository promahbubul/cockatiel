import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { COLORS } from '../../constants/theme';

const LOGO = require('../../../assets/images/logo.png');

interface AuthLayoutProps {
  title: string;
  /** Optional single short line under the title (e.g. where a code was sent) */
  caption?: React.ReactNode;
  children: React.ReactNode;
  /** Pinned to the bottom of the screen (e.g. "Don't have an account? Sign Up") */
  footer?: React.ReactNode;
  showBack?: boolean;
}

/** Shared frame for the auth screens: back button, centered logo + title, form, optional footer. */
export function AuthLayout({ title, caption, children, footer, showBack = true }: AuthLayoutProps) {
  const router = useRouter();
  const keyboardOpen = useKeyboardOpen();

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/auth/welcome');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            {showBack && (
              <TouchableOpacity
                style={styles.backButton}
                onPress={goBack}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <ChevronLeft size={24} color={COLORS.text} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.centerContent}>
            <View style={styles.titleSection}>
              <Image source={LOGO} style={styles.logo} resizeMode="contain" accessibilityLabel="Cockatiel" />
              <Text style={styles.title}>{title}</Text>
              {caption ? <Text style={styles.caption}>{caption}</Text> : null}
            </View>

            <View style={styles.form}>{children}</View>
          </View>
        </ScrollView>

        {/* Hidden while typing so the form and its button have room above the keyboard */}
        {footer && !keyboardOpen ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 24,
  },
  header: {
    height: 36,
    marginBottom: 16,
  },
  backButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  // Vertically centers the logo, title and form in the space below the back button
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 40,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logo: {
    width: 96,
    height: 96,
    marginBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  caption: {
    marginTop: 8,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  form: {
    gap: 16,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
