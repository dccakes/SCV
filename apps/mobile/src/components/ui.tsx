import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native'

import { DISPLAY_FONT, useColors } from '@/lib/theme'

type Tone = 'body' | 'muted' | 'small' | 'label' | 'title' | 'display'

const toneStyles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 24 },
  muted: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 12, lineHeight: 16 },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  title: { fontSize: 22, lineHeight: 28, fontFamily: DISPLAY_FONT },
  display: { fontSize: 34, lineHeight: 40, fontFamily: DISPLAY_FONT },
})

export function Txt({ tone = 'body', style, ...props }: Readonly<TextProps & { tone?: Tone }>) {
  const colors = useColors()
  const color = tone === 'muted' || tone === 'small' ? colors.muted : colors.foreground
  return <Text {...props} style={[toneStyles[tone], { color }, style]} />
}

export function Card({ children, style }: Readonly<{ children: ReactNode; style?: ViewStyle }>) {
  const colors = useColors()
  return (
    <View
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}
    >
      {children}
    </View>
  )
}

type ButtonProps = {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary'
  busy?: boolean
  disabled?: boolean
}

export function Button(props: Readonly<ButtonProps>) {
  const colors = useColors()
  const primary = props.variant !== 'secondary'
  const color = primary ? colors.onPrimary : colors.foreground
  const inactive = props.disabled || props.busy
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityState={{ disabled: inactive, busy: props.busy }}
      disabled={inactive}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? colors.primary : colors.secondary },
        (pressed || inactive) && styles.dimmed,
      ]}
    >
      {props.busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={[styles.buttonLabel, { color }]}>{props.label}</Text>
      )}
    </Pressable>
  )
}

type NoticeProps = { title: string; body: string; action?: { label: string; onPress: () => void } }

/** Fills a screen that has nothing else to show. */
export function Notice({ title, body, action }: Readonly<NoticeProps>) {
  return (
    <View style={styles.notice}>
      <Txt tone='title' style={styles.centered}>
        {title}
      </Txt>
      <Txt tone='muted' style={styles.centered}>
        {body}
      </Txt>
      {action && <Button {...action} />}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 8 },
  button: {
    minHeight: 48,
    borderRadius: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: { fontSize: 14, fontWeight: '600' },
  dimmed: { opacity: 0.6 },
  notice: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  centered: { textAlign: 'center' },
})
