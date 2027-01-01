import { useRouter } from 'expo-router'
import { Linking, Pressable, StyleSheet, View } from 'react-native'

import { Button, Card, Txt } from '@/components/ui'
import { useDraft } from '@/lib/draft-context'
import type { GuestRow } from '@/lib/guests'
import { useColors } from '@/lib/theme'

const replyLabel = (rsvp: string): string => (rsvp === 'Invited' ? 'Yet to reply' : rsvp)

type GuestCardProps = { guest: GuestRow; open: boolean; onToggle: () => void }

export function GuestCard({ guest, open, onToggle }: Readonly<GuestCardProps>) {
  const colors = useColors()
  const router = useRouter()
  const { setDraft } = useDraft()
  const statusColor =
    { Attending: colors.success, Declined: colors.destructive }[guest.status] ?? colors.muted

  const tellEtta = () => {
    setDraft((current) => ({ ...current, text: `About ${guest.name}: ` }))
    router.navigate('/')
  }

  return (
    <Card>
      <Pressable
        accessibilityRole='button'
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={styles.summary}
      >
        <Txt tone='label' numberOfLines={open ? undefined : 1} style={styles.name}>
          {guest.name}
        </Txt>
        <Txt tone='muted' style={{ color: statusColor }}>
          {replyLabel(guest.status)}
        </Txt>
      </Pressable>
      {open && (
        <View style={styles.details}>
          {guest.replies.map(({ event, rsvp }) => (
            <View key={event} style={styles.reply}>
              <Txt tone='muted' style={styles.name}>
                {event}
              </Txt>
              <Txt tone='muted' style={{ color: colors.foreground }}>
                {replyLabel(rsvp)}
              </Txt>
            </View>
          ))}
          {guest.household.length > 0 && (
            <Txt tone='muted'>Same household: {guest.household.join(', ')}</Txt>
          )}
          {guest.notes && <Txt tone='muted'>{guest.notes}</Txt>}
          <View style={styles.actions}>
            {guest.phone && (
              <Button label='Call' onPress={() => Linking.openURL(`tel:${guest.phone}`)} />
            )}
            {guest.email && (
              <Button
                label='Email'
                variant='secondary'
                onPress={() => Linking.openURL(`mailto:${guest.email}`)}
              />
            )}
            <Button label='Tell Etta' variant='secondary' onPress={tellEtta} />
          </View>
        </View>
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  summary: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1 },
  details: { gap: 8 },
  reply: { flexDirection: 'row', gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
})
