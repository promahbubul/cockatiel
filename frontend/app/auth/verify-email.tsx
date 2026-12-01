import React, { useEffect, useRef, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/services/api';
import { AuthLayout } from '../../src/components/auth/AuthLayout';
import { AuthError, AuthButton, AuthLink, AuthFooterText } from '../../src/components/auth/AuthFields';
import { OtpInput, OtpInputHandle, OTP_LENGTH } from '../../src/components/auth/OtpInput';
import { useResendCountdown } from '../../src/components/auth/useResendCountdown';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams();
  const userEmail = String(email || '').trim();
  const { verifyEmail } = useAuth();

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const otpRef = useRef<OtpInputHandle>(null);
  const resend = useResendCountdown();
  const verifyingRef = useRef(false);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const handleVerify = async (pin: string = code) => {
    if (pin.length !== OTP_LENGTH || verifyingRef.current) return;
    verifyingRef.current = true;
    setLoading(true);
    setErrorMessage('');

    const result = await verifyEmail(userEmail, pin);
    verifyingRef.current = false;
    setLoading(false);

    if (result.success) {
      router.replace('/(tabs)');
    } else {
      setErrorMessage(result.error || 'That code is not correct. Please try again.');
      otpRef.current?.reject();
    }
  };

  const handleResend = async () => {
    if (!resend.canResend) return;
    setErrorMessage('');
    resend.start();
    try {
      await api.auth.resendVerification(userEmail);
      setNotice('A new code is on its way.');
      setCode('');
      otpRef.current?.focus();
    } catch (err: any) {
      resend.reset();
      setErrorMessage(err.message || 'Could not resend the code. Please try again.');
    }
  };

  return (
    <AuthLayout
      title="Verify your email"
      caption={
        <>
          Enter the 6-digit code sent to <Text style={styles.emailText}>{userEmail}</Text>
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
          if (errorMessage) setErrorMessage('');
        }}
        onComplete={handleVerify}
        hasError={!!errorMessage}
        disabled={loading}
      />

      <AuthError message={errorMessage} />
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <AuthButton
        label="Verify"
        onPress={() => handleVerify()}
        loading={loading}
        disabled={code.length !== OTP_LENGTH}
      />

      <Text style={styles.hint}>Can't find it? Check your spam or promotions folder.</Text>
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
  hint: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
});
