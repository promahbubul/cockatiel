import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Eye, EyeOff, ArrowRight, LucideIcon } from 'lucide-react-native';
import { COLORS } from '../../constants/theme';

interface AuthInputProps extends Omit<TextInputProps, 'style'> {
  label: string;
  icon: LucideIcon;
  hasError?: boolean;
  /** Renders a show/hide toggle and hides the text by default */
  isPassword?: boolean;
  /** Optional element on the right of the label (e.g. "Forgot password?") */
  labelAction?: React.ReactNode;
}

export function AuthInput({ label, icon: Icon, hasError, isPassword, labelAction, ...inputProps }: AuthInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.inputGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.inputLabel}>{label}</Text>
        {labelAction}
      </View>
      <View style={[styles.inputWrapper, hasError && styles.inputWrapperError]}>
        <Icon size={18} color={COLORS.textSecondary} style={styles.inputIcon} />
        <TextInput
          style={styles.textInput}
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={isPassword && !visible}
          {...inputProps}
        />
        {isPassword && (
          <TouchableOpacity onPress={() => setVisible((v) => !v)} style={styles.eyeButton} activeOpacity={0.7}>
            {visible ? (
              <EyeOff size={18} color={COLORS.textSecondary} />
            ) : (
              <Eye size={18} color={COLORS.textSecondary} />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

export function AuthError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <View style={styles.errorContainer}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

interface AuthButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export function AuthButton({ label, onPress, disabled, loading }: AuthButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity
      style={[styles.submitButton, !isDisabled && styles.submitButtonActive]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color={COLORS.white} size="small" />
      ) : (
        <>
          <Text style={styles.submitButtonText}>{label}</Text>
          <ArrowRight size={18} color={COLORS.white} />
        </>
      )}
    </TouchableOpacity>
  );
}

/** Small orange text link, e.g. "Forgot password?" or "Sign Up" */
export function AuthLink({ label, onPress, bold }: { label: string; onPress: () => void; bold?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.link, bold && styles.linkBold]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function AuthFooterText({ children }: { children: React.ReactNode }) {
  return <Text style={styles.footerText}>{children}</Text>;
}

const styles = StyleSheet.create({
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 50,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inputWrapperError: {
    borderColor: COLORS.missedCall,
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    // Web: drop the browser's default black focus ring; the field border already frames the input
    outlineStyle: 'none',
  } as any,
  eyeButton: {
    padding: 6,
  },
  errorContainer: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.missedCall,
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    fontSize: 13,
    color: COLORS.missedCall,
    fontWeight: '500',
  },
  submitButton: {
    backgroundColor: COLORS.offline,
    height: 50,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  submitButtonActive: {
    backgroundColor: COLORS.primary,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
  link: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  linkBold: {
    fontSize: 14,
  },
  footerText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
});
