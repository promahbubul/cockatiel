import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Mail, Lock } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { AuthLayout } from '../../src/components/auth/AuthLayout';
import { AuthInput, AuthError, AuthButton, AuthLink, AuthFooterText } from '../../src/components/auth/AuthFields';

const isValidEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleLogin = async () => {
    if (!isValidEmail(email)) {
      setErrorMessage('Please enter a valid email address');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password');
      return;
    }

    setErrorMessage('');
    setLoading(true);
    const normalizedEmail = email.trim().toLowerCase();
    const result = await login(normalizedEmail, password);
    setLoading(false);

    if (result.success) {
      router.replace('/(tabs)');
    } else if (result.needsVerification) {
      router.push({ pathname: '/auth/verify-email', params: { email: normalizedEmail } });
    } else {
      setErrorMessage(result.error || 'Invalid email or password');
    }
  };

  const clearError = () => errorMessage && setErrorMessage('');

  return (
    <AuthLayout
      title="Sign In"
      footer={
        <>
          <AuthFooterText>Don't have an account? </AuthFooterText>
          <AuthLink label="Sign Up" bold onPress={() => router.push('/auth/register')} />
        </>
      }
    >
      <AuthInput
        label="Email Address"
        icon={Mail}
        placeholder="name@example.com"
        keyboardType="email-address"
        value={email}
        onChangeText={(val) => {
          setEmail(val);
          clearError();
        }}
        hasError={Boolean(errorMessage)}
      />

      <AuthInput
        label="Password"
        icon={Lock}
        placeholder="Enter your password"
        isPassword
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          clearError();
        }}
        hasError={Boolean(errorMessage)}
        labelAction={
          <AuthLink
            label="Forgot password?"
            onPress={() => router.push({ pathname: '/auth/forgot-password', params: { email } })}
          />
        }
      />

      <AuthError message={errorMessage} />

      <AuthButton
        label="Sign In"
        onPress={handleLogin}
        loading={loading}
        disabled={!isValidEmail(email) || password.length === 0}
      />
    </AuthLayout>
  );
}
