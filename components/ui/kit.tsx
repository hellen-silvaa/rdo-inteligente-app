import { Ionicons } from '@expo/vector-icons';
import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  type RefreshControlProps,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getAppPalette } from '@/constants/app-palette';
import { useThemeMode } from '@/contexts/theme-context';

export const DISPLAY = 'BarlowCondensed_800ExtraBold';

type IconName = keyof typeof Ionicons.glyphMap;

export function usePalette() {
  return getAppPalette(useThemeMode().resolvedScheme);
}

export function Screen({ children, center, wide, refreshControl }: { children: ReactNode; center?: boolean; wide?: boolean; refreshControl?: React.ReactElement<RefreshControlProps> }) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.screen,
          center && styles.screenCenter,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 },
        ]}>
        <View style={[styles.column, wide && styles.wide, center && styles.narrow]}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Botão lua/sol para alternar o tema. */
export function ThemeToggle() {
  const palette = usePalette();
  const { resolvedScheme, setMode } = useThemeMode();
  const dark = resolvedScheme === 'dark';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dark ? 'Usar tema claro' : 'Usar tema escuro'}
      onPress={() => setMode(dark ? 'light' : 'dark')}
      style={({ pressed }) => [styles.round, { borderColor: palette.border, backgroundColor: palette.surface, transform: [{ scale: pressed ? 0.92 : 1 }] }]}>
      <Ionicons name={dark ? 'sunny' : 'moon'} size={20} color={palette.text} />
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 0, max = 999, label }: { value: number; onChange: (value: number) => void; min?: number; max?: number; label: string }) {
  const palette = usePalette();
  const button = (icon: IconName, next: number, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} ${label}`}
      onPress={() => onChange(Math.min(max, Math.max(min, next)))}
      style={({ pressed }) => [styles.step, { borderColor: palette.border, backgroundColor: pressed ? palette.surfaceSoft : palette.background }]}>
      <Ionicons name={icon} size={18} color={palette.text} />
    </Pressable>
  );

  return (
    <View style={styles.stepper}>
      {button('remove', value - 1, 'Diminuir')}
      <Text style={[styles.stepValue, { color: palette.text }]}>{value}</Text>
      {button('add', value + 1, 'Aumentar')}
    </View>
  );
}

export function Stat({ value, label, accent }: { value: string | number; label: string; accent?: boolean }) {
  const palette = usePalette();
  return (
    <View style={[styles.stat, { backgroundColor: palette.surface }]}>
      <Text style={[styles.statValue, { color: accent ? palette.accent : palette.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: palette.textMuted }]}>{label}</Text>
    </View>
  );
}

export function Loading() {
  const palette = usePalette();
  return (
    <View style={[styles.loading, { backgroundColor: palette.background }]}>
      <ActivityIndicator size="large" color={palette.primary} />
    </View>
  );
}

export function Heading({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const palette = usePalette();
  return (
    <View style={styles.heading}>
      <View style={styles.flex}>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: palette.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const palette = usePalette();
  return <View style={[styles.card, { backgroundColor: palette.surface }, style]}>{children}</View>;
}

export function Label({ children }: { children: ReactNode }) {
  const palette = usePalette();
  return <Text style={[styles.label, { color: palette.text }]}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  const palette = usePalette();
  return <Text style={[styles.muted, { color: palette.textMuted }]}>{children}</Text>;
}

export function Input({ label, style, multiline, onFocus, onBlur, ...props }: TextInputProps & { label?: string }) {
  const palette = usePalette();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      {label ? <Label>{label}</Label> : null}
      <TextInput
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor={palette.textMuted}
        multiline={multiline}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        {...props}
        style={[
          styles.input,
          multiline && styles.textArea,
          { color: palette.text, backgroundColor: palette.surface, borderColor: focused ? palette.text : palette.border },
          style,
        ]}
      />
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const palette = usePalette();
  const colors = {
    primary: { background: palette.primary, border: palette.primary, text: palette.primaryText },
    secondary: { background: 'transparent', border: palette.text, text: palette.text },
    ghost: { background: 'transparent', border: 'transparent', text: palette.text },
    danger: { background: palette.danger, border: palette.danger, text: palette.dangerText },
  }[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(inactive), busy: Boolean(loading) }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.background, borderColor: colors.border, opacity: inactive ? 0.4 : pressed ? 0.82 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}>
      {loading ? <ActivityIndicator size="small" color={colors.text} /> : icon ? <Ionicons name={icon} size={18} color={colors.text} /> : null}
      <Text style={[styles.buttonText, { color: colors.text }]}>{title}</Text>
    </Pressable>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: readonly { key: T; label: string }[]; value: string; onChange: (key: T) => void }) {
  const palette = usePalette();
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.key)}
            style={[
              styles.chip,
              { borderColor: selected ? palette.primary : palette.border, backgroundColor: selected ? palette.primary : 'transparent' },
            ]}>
            <Text style={[styles.chipText, { color: selected ? palette.primaryText : palette.text }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Banner({ tone, children }: { tone: 'danger' | 'success' | 'warning'; children: ReactNode }) {
  const palette = usePalette();
  const icon: IconName = tone === 'success' ? 'checkmark-circle' : tone === 'warning' ? 'information-circle' : 'alert-circle';

  return (
    <View accessibilityRole="alert" style={[styles.banner, { backgroundColor: palette[`${tone}Soft`] }]}>
      <Ionicons name={icon} size={18} color={palette[tone]} />
      <Text style={[styles.bannerText, { color: palette[tone] }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flexGrow: 1, paddingHorizontal: 20, alignItems: 'center' },
  screenCenter: { justifyContent: 'center' },
  column: { width: '100%', maxWidth: 760, gap: 16 },
  wide: { maxWidth: 1180 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 28, textAlign: 'center', fontSize: 18, fontFamily: DISPLAY },
  stat: { flexGrow: 1, flexBasis: 130, borderRadius: 8, padding: 14 },
  statValue: { fontSize: 36, lineHeight: 40, fontFamily: DISPLAY },
  statLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  narrow: { maxWidth: 420 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 38, lineHeight: 40, fontFamily: DISPLAY, textTransform: 'uppercase' },
  subtitle: { marginTop: 4, fontSize: 15, lineHeight: 21 },
  card: { borderRadius: 8, padding: 18, gap: 12 },
  field: { gap: 6 },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  muted: { fontSize: 13, lineHeight: 19 },
  input: { borderWidth: 1.5, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  textArea: { minHeight: 120, textAlignVertical: 'top', lineHeight: 21 },
  button: {
    minHeight: 46,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 20,
  },
  buttonText: { fontSize: 15, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipText: { fontSize: 14, fontWeight: '600' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 6, padding: 12 },
  bannerText: { flex: 1, fontSize: 14, fontWeight: '600', lineHeight: 20 },
});
