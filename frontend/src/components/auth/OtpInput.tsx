import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { View, Text, TextInput, StyleSheet, Animated, AppState, Platform, Pressable, type TextInputInstance } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { COLORS } from '../../constants/theme';

export const OTP_LENGTH = 6;

/** Pulls a code out of whatever was typed or pasted: "123456", "123 456", "Code: 123-456". */
export function extractCode(text: string, length = OTP_LENGTH): string {
  return text.replace(/\D/g, '').slice(0, length);
}

/** A clipboard value counts as a code only if it is (almost) nothing but the digits. */
function codeFromClipboard(text: string, length = OTP_LENGTH): string | null {
  const trimmed = text.trim();
  if (trimmed.length > length + 4) return null;
  const digits = trimmed.replace(/[\s-]/g, '');
  return new RegExp(`^\\d{${length}}$`).test(digits) ? digits : null;
}

export interface OtpInputHandle {
  focus: () => void;
  /** Clears the code and shakes the boxes, e.g. after a wrong code. */
  reject: () => void;
}

interface OtpInputProps {
  value: string;
  onChange: (code: string) => void;
  /** Called once when all digits are filled (typed, pasted, autofilled or taken from the clipboard). */
  onComplete?: (code: string) => void;
  hasError?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * One real text field drawn as six boxes. Using a single field is what makes paste,
 * keyboard suggestions and OS autofill put the whole code in at once.
 * On Android, a code copied from the email is filled in automatically when the user returns to the app.
 */
export const OtpInput = forwardRef<OtpInputHandle, OtpInputProps>(function OtpInput(
  { value, onChange, onComplete, hasError, disabled, autoFocus = true },
  ref
) {
  const inputRef = useRef<TextInputInstance>(null);
  const shake = useRef(new Animated.Value(0)).current;
  const [focused, setFocused] = useState(false);
  // Codes already taken from the clipboard, so a rejected code isn't filled in again
  const usedClipboardCodes = useRef(new Set<string>());
  const valueRef = useRef(value);
  valueRef.current = value;

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const update = (text: string) => {
    if (disabledRef.current) return;
    const code = extractCode(text);
    if (code === valueRef.current) return;
    onChange(code);
    if (code.length === OTP_LENGTH) onComplete?.(code);
  };

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    reject: () => {
      onChange('');
      Animated.sequence(
        [10, -10, 8, -8, 4, 0].map((toValue) =>
          Animated.timing(shake, { toValue, duration: 50, useNativeDriver: Platform.OS !== 'web' })
        )
      ).start();
      // The field is read-only while the code is checked; focus once it is editable again
      setTimeout(() => inputRef.current?.focus(), 100);
    },
  }));

  // Android: fill the code copied from the email when the app comes back to the foreground.
  // (iOS asks for permission on every clipboard read, and offers the code above the keyboard instead.)
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const check = async () => {
      if (disabled || valueRef.current.length > 0) return;
      try {
        if (!(await Clipboard.hasStringAsync())) return;
        const code = codeFromClipboard(await Clipboard.getStringAsync());
        if (code && !usedClipboardCodes.current.has(code)) {
          usedClipboardCodes.current.add(code);
          update(code);
        }
      } catch {}
    };
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  const activeIndex = Math.min(value.length, OTP_LENGTH - 1);

  return (
    <Animated.View style={[styles.container, { transform: [{ translateX: shake }] }]}>
      <Pressable style={styles.row} onPress={() => inputRef.current?.focus()} accessible={false}>
        {Array.from({ length: OTP_LENGTH }, (_, i) => {
          const digit = value[i] || '';
          const isActive = focused && i === activeIndex && !disabled;
          return (
            <View
              key={i}
              style={[
                styles.box,
                digit ? styles.boxFilled : null,
                isActive ? styles.boxActive : null,
                hasError ? styles.boxError : null,
              ]}
            >
              <Text style={styles.digit}>{digit}</Text>
              {isActive && !digit ? <View style={styles.caret} /> : null}
            </View>
          );
        })}
      </Pressable>

      {/* The real input sits on top of the boxes (invisible) so long-press shows the system Paste menu */}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={update}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // Stays editable while checking so the keyboard doesn't close; input is ignored instead
        editable
        showSoftInputOnFocus
        autoFocus={autoFocus}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        importantForAutofill="yes"
        caretHidden
        contextMenuHidden={false}
        selectionColor="transparent"
        accessibilityLabel="Verification code"
        style={styles.hiddenInput}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  box: {
    flex: 1,
    maxWidth: 52,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  boxActive: {
    borderColor: COLORS.primary,
    borderWidth: 2,
    backgroundColor: COLORS.white,
  },
  boxError: {
    borderColor: COLORS.missedCall,
  },
  digit: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  caret: {
    position: 'absolute',
    width: 2,
    height: 24,
    borderRadius: 1,
    backgroundColor: COLORS.primary,
  },
  hiddenInput: {
    ...StyleSheet.absoluteFill,
    opacity: 0.011,
    color: 'transparent',
    fontSize: 1,
    // Web: no focus ring or visible text on the invisible field
    outlineStyle: 'none',
  } as any,
});
