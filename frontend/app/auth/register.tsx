import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { User, Mail, Lock } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { AuthLayout } from '../../src/components/auth/AuthLayout';
import { AuthInput, AuthError, AuthButton, AuthLink, AuthFooterText } from '../../src/components/auth/AuthFields';

const isValidEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleRegister = async () => {
    if (displayName.trim().length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters)');
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMessage('Please enter a valid email address');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    setErrorMessage('');
    setLoading(true);
    const normalizedEmail = email.trim().toLowerCase();
    const result = await register(displayName.trim(), normalizedEmail, password);
    setLoading(false);

    if (result.success) {
      router.push({ pathname: '/auth/verify-email', params: { email: normalizedEmail } });
    } else {
      setErrorMessage(result.error || 'Registration failed');
    }
  };

  const clearError = () => errorMessage && setErrorMessage('');

  const canSubmit =
    displayName.trim().length >= 2 && isValidEmail(email) && password.length >= 8 && confirmPassword.length >= 8;

  return (
    <AuthLayout
      title="Create Account"
      footer={
        <>
          <AuthFooterText>Already have an account? </AuthFooterText>
          <AuthLink label="Sign In" bold onPress={() => router.push('/auth/login')} />
        </>
      }
    >
      <AuthInput
        label="Full Name"
        icon={User}
        placeholder="e.g. John Doe"
        autoCapitalize="words"
        value={displayName}
        onChangeText={(val) => {
          setDisplayName(val);
          clearError();
        }}
      />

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
      />

      <AuthInput
        label="Password"
        icon={Lock}
        placeholder="At least 8 characters"
        isPassword
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          clearError();
        }}
      />

      <AuthInput
        label="Confirm Password"
        icon={Lock}
        placeholder="Re-enter password"
        isPassword
        value={confirmPassword}
        onChangeText={(val) => {
          setConfirmPassword(val);
          clearError();
        }}
      />

      <AuthError message={errorMessage} />

      <AuthButton label="Create Account" onPress={handleRegister} loading={loading} disabled={!canSubmit} />
    </AuthLayout>
  );
}
