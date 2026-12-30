import { useMutation } from '@tanstack/react-query'
import { StyleSheet, View } from 'react-native'

import { Button, Txt } from '@/components/ui'
import { API_URL } from '@/lib/api-url'
import { authHeaders } from '@/lib/auth-client'
import type { Suggestion } from '@/lib/chat'
import { useColors } from '@/lib/theme'

type Action = 'approve' | 'dismiss'

const resolveSuggestion = async (id: string, action: Action): Promise<Action> => {
  const response = await fetch(`${API_URL}/api/etta/approve/${id}`, {
    method: 'PATCH',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ action }),
  })
  if (!response.ok) throw new Error(`Suggestion failed with ${response.status}`)
  return action
}

export function SuggestionCard({ suggestion }: Readonly<{ suggestion: Suggestion }>) {
  const colors = useColors()
  const { mutate, data, isPending, isError } = useMutation({
    mutationFn: (action: Action) => resolveSuggestion(suggestion.id, action),
  })
  const text = { color: colors.onBlush }

  return (
    <View style={[styles.card, { backgroundColor: colors.blush }]}>
      <Txt tone='small' style={text}>
        Suggested by Etta
      </Txt>
      <Txt style={text}>{suggestion.summary}</Txt>
      {data ? (
        <Txt tone='muted' style={text}>
          {data === 'approve' ? 'Approved' : 'Dismissed'}
        </Txt>
      ) : (
        <View style={styles.actions}>
          <Button label='Approve' disabled={isPending} onPress={() => mutate('approve')} />
          <Button
            label='Dismiss'
            variant='secondary'
            disabled={isPending}
            onPress={() => mutate('dismiss')}
          />
        </View>
      )}
      {isError && (
        <Txt tone='small' style={text}>
          That didn't save. Please try again.
        </Txt>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 14, gap: 8 },
  actions: { flexDirection: 'row', gap: 8 },
})
