import type { ReactNode } from 'react'
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { DashboardGate } from '@/components/dashboard-gate'
import { Button, Card, Txt } from '@/components/ui'
import type { Dashboard } from '@/lib/api'
import { API_URL } from '@/lib/api-url'
import { authClient } from '@/lib/auth-client'
import { useDashboard, useVendors } from '@/lib/use-dashboard'
import { formatEventDate } from '@/lib/wedding'

export default function WeddingScreen() {
  return <DashboardGate>{(dashboard) => <Details dashboard={dashboard} />}</DashboardGate>
}

const openMap = (venue: string) =>
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`)

const confirmSignOut = () =>
  Alert.alert('Sign out?', 'You will need your password to sign back in.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Sign out', style: 'destructive', onPress: () => authClient.signOut() },
  ])

function Details({ dashboard }: Readonly<{ dashboard: Dashboard }>) {
  const { isRefetching, refetch } = useDashboard()
  const vendors = useVendors()
  const booked = (vendors.data ?? []).filter(({ status }) => status === 'SELECTED')
  const { tasks } = dashboard.taskPriorityQueue

  const refresh = () => {
    refetch()
    vendors.refetch()
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refresh} />}
    >
      <Txt tone='display'>Wedding</Txt>

      <Section title='Events' empty='No events yet.'>
        {dashboard.events.map((event) => {
          const { venue, guestResponses } = event
          return (
            <Card key={event.id}>
              <Txt tone='label'>{event.name}</Txt>
              <Txt tone='muted'>
                {[
                  formatEventDate(event.date),
                  [event.startTime, event.endTime].filter(Boolean).join(' to '),
                ]
                  .filter(Boolean)
                  .join(', ')}
              </Txt>
              {venue && <Txt tone='muted'>{venue}</Txt>}
              {event.attire && <Txt tone='muted'>Attire: {event.attire}</Txt>}
              <Txt tone='muted'>
                {guestResponses.attending} attending, {guestResponses.invited} yet to reply,{' '}
                {guestResponses.declined} declined
              </Txt>
              {venue && (
                <Button label='Open map' variant='secondary' onPress={() => openMap(venue)} />
              )}
            </Card>
          )
        })}
      </Section>

      <Section title='Next up' empty="You're all caught up.">
        {tasks.map((task) => (
          <Card key={task.id}>
            <Txt tone='label'>{task.title}</Txt>
            {task.dueDate && <Txt tone='muted'>Due {formatEventDate(task.dueDate)}</Txt>}
          </Card>
        ))}
      </Section>

      <Section
        title='Booked vendors'
        empty={
          vendors.isError
            ? "We couldn't load your vendors. Pull down to try again."
            : vendors.isPending
              ? 'Loading…'
              : 'Vendors you select on the website show up here.'
        }
      >
        {booked.map(({ id, name, contactName, contactPhone, contactEmail }) => (
          <Card key={id}>
            <Txt tone='label'>{name}</Txt>
            {contactName && <Txt tone='muted'>{contactName}</Txt>}
            {(contactPhone || contactEmail) && (
              <View style={styles.actions}>
                {contactPhone && (
                  <Button label='Call' onPress={() => Linking.openURL(`tel:${contactPhone}`)} />
                )}
                {contactEmail && (
                  <Button
                    label='Email'
                    variant='secondary'
                    onPress={() => Linking.openURL(`mailto:${contactEmail}`)}
                  />
                )}
              </View>
            )}
          </Card>
        ))}
      </Section>

      <Button
        label='Open the website'
        variant='secondary'
        onPress={() => Linking.openURL(API_URL)}
      />
      <Button label='Sign out' variant='secondary' onPress={confirmSignOut} />
    </ScrollView>
  )
}

type SectionProps = { title: string; empty: string; children: ReactNode[] }

function Section({ title, empty, children }: Readonly<SectionProps>) {
  return (
    <View style={styles.section}>
      <Txt tone='title'>{title}</Txt>
      {children.length > 0 ? children : <Txt tone='muted'>{empty}</Txt>}
    </View>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 24 },
  section: { gap: 8 },
  actions: { flexDirection: 'row', gap: 8 },
})
