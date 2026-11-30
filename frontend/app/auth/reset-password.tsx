import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Lock, CheckCircle2 } from 'lucide-react-native';
import { COLORS } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { AuthLayout } from '../../src/components/auth/AuthLayout';
import { AuthInput, AuthError, AuthButton, AuthLink, AuthFooterText } from '../../src/components/auth/AuthFields';

const CODE_LENGTH = 6;

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams();
  const userEmail = String(email || '').trim();
  const { resetPassword, forgotPassword } = useAuth();

  const [code, setCode] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [isSuccess, setIsSuccess] = useState(false);
  const inputRefs = useRef<any[]>([]);

  const clearError = () => errorMessage && setErrorMessage('');

  const handleDigitChange = (text: string, index: number) => {
    clearError();
    const digit = text.replace(/\D/g, '').slice(-1);
    const next = [...code];
    next[index] = digit;
    setCode(next);
    if (digit && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const isCodeComplete = code.every((digit) => digit.length > 0);

  const handleReset = async () => {
    if (!isCodeComplete) {
      setErrorMessage('Please enter the 6-digit code');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    setErrorMessage('');
    setLoading(true);
    const result = await resetPassword(userEmail, code.join(''), newPassword);
    setLoading(false);

    if (result.success) {
      setIsSuccess(true);
      setTimeout(() => router.replace('/auth/login'), 2000);
    } else {
      setErrorMessage(result.error || 'Failed to reset password');
    }
  };

  const handleResend = async () => {
    setResendStatus('sending');
    const result = await forgotPassword(userEmail);
    if (result.success) {
      setResendStatus('sent');
      setCode(Array(CODE_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } else {
      setResendStatus('idle');
      setErrorMessage(result.error || 'Could not resend the code');
    }
  };

  if (isSuccess) {
    return (
      <SafeAreaView style={styles.successSafeArea}>
        <View style={styles.successContainer}>
          <CheckCircle2 size={64} color={COLORS.online} />
          <Text style={styles.successTitle}>Password updated</Text>
          <Text style={styles.successSubtitle}>Taking you to sign in…</Text>
        </View>
      </SafeAreaView>
    );
  }

  const canSubmit = isCodeComplete && newPassword.length >= 8 && confirmPassword.length >= 8;

  return (
    <AuthLayout
      title="Set New Password"
      caption={
        <>
          Code sent to <Text style={styles.emailText}>{userEmail}</Text>
        </>
      }
      footer={
        resendStatus === 'sent' ? (
          <AuthFooterText>A new code has been sent.</AuthFooterText>
        ) : (
          <>
            <AuthFooterText>Didn't get a code? </AuthFooterText>
            <AuthLink
              label={resendStatus === 'sending' ? 'Sending…' : 'Resend'}
              bold
              onPress={() => resendStatus === 'idle' && handleResend()}
            />
          </>
        )
      }
    >
      <View style={styles.otpRow}>
        {code.map((digit, index) => (
          <TextInput
            key={index}
            ref={(ref) => {
              inputRefs.current[index] = ref;
            }}
            style={[styles.otpBox, digit ? styles.otpBoxFilled : null, errorMessage ? styles.otpBoxError : null]}
            keyboardType="number-pad"
            maxLength={1}
            value={digit}
            onChangeText={(text) => handleDigitChange(text, index)}
            onKeyPress={(e) => handleKeyPress(e, index)}
            autoFocus={index === 0}
          />
        ))}
      </View>

      <AuthInput
        label="New Password"
        icon={Lock}
        placeholder="At least 8 characters"
        isPassword
        value={newPassword}
        onChangeText={(val) => {
          setNewPassword(val);
          clearError();
        }}
      />

      <AuthInput
        label="Confirm New Password"
        icon={Lock}
        placeholder="Re-enter new password"
        isPassword
        value={confirmPassword}
        onChangeText={(val) => {
          setConfirmPassword(val);
          clearError();
        }}
      />

      <AuthError message={errorMessage} />

      <AuthButton label="Update Password" onPress={handleReset} loading={loading} disabled={!canSubmit} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  emailText: {
    fontWeight: '600',
    color: COLORS.text,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  otpBox: {
    flex: 1,
    maxWidth: 52,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    // Web: drop the browser's default black focus ring
    outlineStyle: 'none',
  } as any,
  otpBoxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  otpBoxError: {
    borderColor: COLORS.missedCall,
  },
  successSafeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  successSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
});
