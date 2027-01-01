import type { UIMessage } from 'ai'
import { Image, StyleSheet, Text, View } from 'react-native'

import { SuggestionCard } from '@/components/suggestion-card'
import { Txt } from '@/components/ui'
import { getSuggestion, parseReply } from '@/lib/chat'
import { useColors } from '@/lib/theme'

export function ChatMessage({ message }: Readonly<{ message: UIMessage }>) {
  const colors = useColors()
  const mine = message.role === 'user'

  return (
    <View style={[styles.message, mine ? styles.mine : styles.theirs]}>
      {message.parts.map((part, index) => {
        const key = `${message.id}-${index}`
        if (part.type === 'file') {
          return (
            <Image
              key={key}
              accessibilityLabel='Photo you shared'
              source={{ uri: part.url }}
              style={styles.photo}
            />
          )
        }
        if (part.type === 'text' && part.text.trim()) {
          return (
            <View
              key={key}
              style={[
                styles.bubble,
                { backgroundColor: mine ? colors.primary : colors.card },
                !mine && { borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
              ]}
            >
              {mine ? (
                <Txt style={{ color: colors.onPrimary }}>{part.text}</Txt>
              ) : (
                <Reply text={part.text} />
              )}
            </View>
          )
        }
        const suggestion = getSuggestion(part)
        return suggestion ? <SuggestionCard key={key} suggestion={suggestion} /> : null
      })}
    </View>
  )
}

function Reply({ text }: Readonly<{ text: string }>) {
  return (
    <View style={styles.reply}>
      {parseReply(text).map(({ id, kind, marker, spans }) => (
        <View key={id} style={styles.line}>
          {kind === 'item' && <Txt>{marker}</Txt>}
          <Txt selectable tone={kind === 'heading' ? 'label' : 'body'} style={styles.lineText}>
            {spans.map((span) => (
              <Text key={span.id} style={span.bold && styles.bold}>
                {span.text}
              </Text>
            ))}
          </Txt>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  message: { maxWidth: '88%', gap: 8 },
  mine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  theirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  photo: { width: 200, height: 200, borderRadius: 14 },
  reply: { gap: 8 },
  line: { flexDirection: 'row', gap: 8 },
  lineText: { flexShrink: 1 },
  bold: { fontWeight: '600' },
})
