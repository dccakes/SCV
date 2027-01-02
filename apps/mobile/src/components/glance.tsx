import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Txt } from '@/components/ui'
import type { Dashboard } from '@/lib/api'
import { countGuests, toGuestRows } from '@/lib/guests'
import { useColors } from '@/lib/theme'
import { countdown } from '@/lib/wedding'

/** The numbers a couple checks most, always visible above the conversation. */
export function Glance({ dashboard }: Readonly<{ dashboard: Dashboard }>) {
  const colors = useColors()
  const router = useRouter()
  const counts = countGuests(toGuestRows(dashboard.households, dashboard.events))
  const daysLeft = countdown(dashboard.weddingData.daysRemaining)
  const nextTask = dashboard.taskPriorityQueue.tasks[0]

  const stats = [
    ...(daysLeft ? [{ ...daysLeft, href: '/wedding' as const }] : []),
    { value: `${counts.Attending} of ${counts.All}`, label: 'attending', href: '/guests' as const },
    { value: String(counts.Invited), label: 'yet to reply', href: '/guests' as const },
  ]

  return (
    <View style={[styles.container, { borderBottomColor: colors.border }]}>
      <View style={styles.row}>
        {stats.map(({ value, label, href }) => (
          <Pressable
            key={label}
            accessibilityRole='link'
            accessibilityLabel={`${value} ${label}`}
            onPress={() => router.navigate(href)}
            style={[styles.stat, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Txt tone='title'>{value}</Txt>
            <Txt tone='small'>{label}</Txt>
          </Pressable>
        ))}
      </View>
      {nextTask && (
        <Pressable
          accessibilityRole='link'
          onPress={() => router.navigate('/wedding')}
          style={styles.task}
        >
          <Txt tone='muted' numberOfLines={1}>
            Next up:{' '}
            <Txt tone='muted' style={{ color: colors.foreground }}>
              {nextTask.title}
            </Txt>
          </Txt>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    minHeight: 60,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  task: { minHeight: 44, justifyContent: 'center' },
})
