import React, { useState } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Mail } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { AuthLayout } from '../../src/components/auth/AuthLayout';
import { AuthInput, AuthError, AuthButton, AuthLink, AuthFooterText } from '../../src/components/auth/AuthFields';

const isValidEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { forgotPassword } = useAuth();

  const [email, setEmail] = useState(String(params.email || '').trim());
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSendResetCode = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setErrorMessage('Please enter a valid email address');
      return;
    }

    setErrorMessage('');
    setLoading(true);
    const result = await forgotPassword(normalizedEmail);
    setLoading(false);

    if (result.success) {
      router.push({ pathname: '/auth/reset-password', params: { email: normalizedEmail } });
    } else {
      setErrorMessage(result.error || 'Failed to send reset code');
    }
  };

  return (
    <AuthLayout
      title="Reset Password"
      caption="We'll email you a 6-digit code."
      footer={
        <>
          <AuthFooterText>Remembered it? </AuthFooterText>
          <AuthLink label="Sign In" bold onPress={() => router.replace('/auth/login')} />
        </>
      }
    >
      <AuthInput
        label="Email Address"
        icon={Mail}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoFocus
        value={email}
        onChangeText={(val) => {
          setEmail(val);
          if (errorMessage) setErrorMessage('');
        }}
        hasError={Boolean(errorMessage)}
      />

      <AuthError message={errorMessage} />

      <AuthButton
        label="Send Code"
        onPress={handleSendResetCode}
        loading={loading}
        disabled={!isValidEmail(email)}
      />
    </AuthLayout>
  );
}
