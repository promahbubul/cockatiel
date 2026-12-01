import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Lock, CheckCircle2 } from 'lucide-react-native';
import { COLORS } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { AuthLayout } from '../../src/components/auth/AuthLayout';
import { AuthInput, AuthError, AuthButton, AuthLink, AuthFooterText } from '../../src/components/auth/AuthFields';
import { OtpInput, OtpInputHandle, OTP_LENGTH } from '../../src/components/auth/OtpInput';
import { useResendCountdown } from '../../src/components/auth/useResendCountdown';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams();
  const userEmail = String(email || '').trim();
  const { resetPassword, forgotPassword } = useAuth();

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const otpRef = useRef<OtpInputHandle>(null);
  const resend = useResendCountdown();

  const clearError = () => errorMessage && setErrorMessage('');

  const isCodeComplete = code.length === OTP_LENGTH;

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
    const result = await resetPassword(userEmail, code, newPassword);
    setLoading(false);

    if (result.success) {
      setIsSuccess(true);
      setTimeout(() => router.replace('/auth/login'), 2000);
    } else {
      setErrorMessage(result.error || 'Failed to reset password');
      // A wrong or expired code: clear it so a fresh one can be entered
      if (/code/i.test(result.error || '')) otpRef.current?.reject();
    }
  };

  const handleResend = async () => {
    if (!resend.canResend) return;
    resend.start();
    const result = await forgotPassword(userEmail);
    if (result.success) {
      setNotice('A new code is on its way.');
      setCode('');
      otpRef.current?.focus();
    } else {
      resend.reset();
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
        <>
          <AuthFooterText>Didn't get the code? </AuthFooterText>
          {resend.canResend ? (
            <AuthLink label="Resend" bold onPress={handleResend} />
          ) : (
            <AuthFooterText>Resend in {resend.secondsLeft}s</AuthFooterText>
          )}
        </>
      }
    >
      <OtpInput
        ref={otpRef}
        value={code}
        onChange={(next) => {
          setCode(next);
          clearError();
        }}
        hasError={!!errorMessage && /code/i.test(errorMessage)}
        disabled={loading}
      />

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
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <AuthButton label="Update Password" onPress={handleReset} loading={loading} disabled={!canSubmit} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  emailText: {
    fontWeight: '600',
    color: COLORS.text,
  },
  notice: {
    fontSize: 13,
    color: COLORS.online,
    textAlign: 'center',
    fontWeight: '500',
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
