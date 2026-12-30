import { useState } from 'react'
import { KeyboardAvoidingView, Linking, StyleSheet, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Button, Txt } from '@/components/ui'
import { API_URL } from '@/lib/api-url'
import { authClient } from '@/lib/auth-client'
import { useColors } from '@/lib/theme'

const signInErrorMessage = (status: number): string => {
  if (status === 401) return "That email and password don't match. Try again."
  if (status === 403) return 'Verify your email on the website first, then sign in here.'
  if (status === 429) return 'Too many attempts. Wait a minute, then try again.'
  return "We couldn't sign you in. Check your connection and try again."
}

export default function SignInScreen() {
  const colors = useColors()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const signIn = async () => {
    setBusy(true)
    setError(null)
    try {
      const result = await authClient.signIn.email({ email: email.trim(), password })
      if (result.error) setError(signInErrorMessage(result.error.status))
    } catch {
      setError(signInErrorMessage(0))
    } finally {
      setBusy(false)
    }
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground },
  ]

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior='padding' style={styles.content}>
        <View style={styles.intro}>
          <Txt tone='display'>Your wedding, with Etta</Txt>
          <Txt tone='muted'>Sign in with the account you use on the website.</Txt>
        </View>
        <TextInput
          accessibilityLabel='Email'
          autoCapitalize='none'
          autoComplete='email'
          inputMode='email'
          onChangeText={setEmail}
          placeholder='Email'
          placeholderTextColor={colors.muted}
          style={inputStyle}
          value={email}
        />
        <TextInput
          accessibilityLabel='Password'
          autoCapitalize='none'
          autoComplete='current-password'
          onChangeText={setPassword}
          onSubmitEditing={signIn}
          placeholder='Password'
          placeholderTextColor={colors.muted}
          secureTextEntry
          style={inputStyle}
          value={password}
        />
        {error && (
          <Txt accessibilityLiveRegion='polite' tone='muted' style={{ color: colors.destructive }}>
            {error}
          </Txt>
        )}
        <Button label='Sign in' busy={busy} disabled={!email || !password} onPress={signIn} />
        <Button
          label='Forgot password or need an account?'
          variant='secondary'
          onPress={() => Linking.openURL(`${API_URL}/auth/sign-in`)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
  intro: { gap: 8, marginBottom: 8 },
  input: { minHeight: 52, borderRadius: 10, borderWidth: 1, paddingHorizontal: 16, fontSize: 16 },
})
