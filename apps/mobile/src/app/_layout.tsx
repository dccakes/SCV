import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SplashScreen, Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { authClient } from '@/lib/auth-client'
import { DraftProvider } from '@/lib/draft-context'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const { data: session, isPending } = authClient.useSession()

  useEffect(() => {
    if (!isPending) SplashScreen.hideAsync()
  }, [isPending])

  // Later checks keep the current screen, so a refresh never throws away a conversation.
  if (isPending && !session) return null

  const userId = session?.user.id
  return (
    <SafeAreaProvider>
      <StatusBar style='auto' />
      {/* Keyed by person: signing out drops cached wedding data and the unsent message. */}
      <SessionProviders key={userId ?? 'signed-out'}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={Boolean(userId)}>
            <Stack.Screen name='(tabs)' />
          </Stack.Protected>
          <Stack.Protected guard={!userId}>
            <Stack.Screen name='sign-in' />
          </Stack.Protected>
        </Stack>
      </SessionProviders>
    </SafeAreaProvider>
  )
}

function SessionProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })
  )
  return (
    <QueryClientProvider client={queryClient}>
      <DraftProvider>{children}</DraftProvider>
    </QueryClientProvider>
  )
}
