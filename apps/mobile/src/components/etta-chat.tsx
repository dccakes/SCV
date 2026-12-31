import { useChat } from '@ai-sdk/react'
import { useQueryClient } from '@tanstack/react-query'
import { DefaultChatTransport } from 'ai'
import { useMemo, useRef } from 'react'
import { FlatList, KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native'

import { ChatMessage } from '@/components/chat-message'
import { Composer } from '@/components/composer'
import { Glance } from '@/components/glance'
import { Txt } from '@/components/ui'
import type { Dashboard } from '@/lib/api'
import { API_URL } from '@/lib/api-url'
import { authHeaders } from '@/lib/auth-client'
import { keepRecentPhotos } from '@/lib/chat'
import type { EttaDraft } from '@/lib/draft-context'
import { useColors } from '@/lib/theme'
import { formatCoupleNames } from '~/lib/couple-names'
import { TOO_MANY_REQUESTS_MESSAGE } from '~/lib/rate-limit-message'

const STARTERS = [
  "Who hasn't replied yet?",
  'What should we do this week?',
  'Which vendors do we still need?',
]

const errorMessage = (error: Error): string =>
  error.message.includes(TOO_MANY_REQUESTS_MESSAGE)
    ? "You're sending messages quickly. Give Etta a moment, then try again."
    : "Etta couldn't respond just now. Please try again."

export function EttaChat({ dashboard }: Readonly<{ dashboard: Dashboard }>) {
  const colors = useColors()
  const queryClient = useQueryClient()
  const { weddingId, weddingData } = dashboard

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: `${API_URL}/api/etta`,
        credentials: 'omit',
        headers: authHeaders,
        prepareSendMessagesRequest: ({ id, messages }) => ({
          body: { id, weddingId, persona: 'planner', messages: keepRecentPhotos(messages) },
        }),
      }),
    [weddingId]
  )

  const { messages, sendMessage, regenerate, stop, status, error } = useChat({
    transport,
    // Etta can change guests, tasks and vendors, so the other screens may be out of date.
    onFinish: () => {
      queryClient.invalidateQueries()
    },
  })

  const busy = status === 'submitted' || status === 'streaming'
  const list = useRef<FlatList>(null)
  const showNewest = () => {
    if (messages.length > 0) list.current?.scrollToEnd({ animated: true })
  }
  const send = ({ text, photos }: EttaDraft) => {
    sendMessage({ text, files: photos })
  }

  return (
    <KeyboardAvoidingView behavior='padding' style={styles.screen}>
      <Txt tone='display' style={styles.title} numberOfLines={1}>
        {formatCoupleNames(weddingData) || 'Your wedding'}
      </Txt>
      <Glance dashboard={dashboard} />
      <FlatList
        ref={list}
        testID='conversation'
        data={messages}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => <ChatMessage message={item} />}
        contentContainerStyle={styles.messages}
        keyboardDismissMode='on-drag'
        keyboardShouldPersistTaps='handled'
        onContentSizeChange={showNewest}
        // The keyboard and attached photos shrink the list without changing its content.
        onLayout={showNewest}
        ListEmptyComponent={<Welcome onPick={(text) => send({ text, photos: [] })} />}
        ListFooterComponent={
          <>
            {status === 'submitted' && <Txt tone='muted'>Etta is thinking…</Txt>}
            {error && (
              <Pressable
                accessibilityRole='button'
                onPress={() => regenerate()}
                style={[styles.error, { backgroundColor: colors.blush }]}
              >
                <Txt tone='muted' style={{ color: colors.onBlush }}>
                  {errorMessage(error)} Tap to retry.
                </Txt>
              </Pressable>
            )}
          </>
        }
      />
      <Composer busy={busy} onSend={send} onStop={stop} />
    </KeyboardAvoidingView>
  )
}

function Welcome({ onPick }: Readonly<{ onPick: (text: string) => void }>) {
  const colors = useColors()
  return (
    <View style={styles.welcome}>
      <Txt tone='title'>Ask Etta anything about your wedding</Txt>
      <Txt tone='muted'>
        Tell her what you decided, send a photo, or share a link from another app. She'll keep track
        of it.
      </Txt>
      {STARTERS.map((text) => (
        <Pressable
          key={text}
          accessibilityRole='button'
          onPress={() => onPick(text)}
          style={({ pressed }) => [
            styles.starter,
            { backgroundColor: colors.accent },
            pressed && styles.pressed,
          ]}
        >
          <Txt tone='muted' style={{ color: colors.onAccent }}>
            {text}
          </Txt>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
  messages: { padding: 16, gap: 12, flexGrow: 1 },
  welcome: { flex: 1, justifyContent: 'flex-end', gap: 12 },
  starter: { minHeight: 48, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 16 },
  pressed: { opacity: 0.6 },
  error: { minHeight: 48, justifyContent: 'center', borderRadius: 12, padding: 12 },
})
