import { useMemo, useState } from 'react'
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'

import { DashboardGate } from '@/components/dashboard-gate'
import { GuestCard } from '@/components/guest-card'
import { Txt } from '@/components/ui'
import type { Dashboard } from '@/lib/api'
import {
  countGuests,
  filterGuests,
  GUEST_FILTERS,
  type GuestFilter,
  toGuestRows,
} from '@/lib/guests'
import { useColors } from '@/lib/theme'
import { useDashboard } from '@/lib/use-dashboard'

const FILTER_LABELS: Record<GuestFilter, string> = {
  All: 'All',
  Attending: 'Attending',
  Invited: 'Yet to reply',
  Declined: 'Declined',
}

export default function GuestsScreen() {
  return <DashboardGate>{(dashboard) => <GuestList dashboard={dashboard} />}</DashboardGate>
}

function GuestList({ dashboard }: Readonly<{ dashboard: Dashboard }>) {
  const colors = useColors()
  const { isRefetching, refetch } = useDashboard()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<GuestFilter>('All')
  const [openGuestId, setOpenGuestId] = useState<number | null>(null)

  const rows = useMemo(
    () => toGuestRows(dashboard.households, dashboard.events),
    [dashboard.households, dashboard.events]
  )
  const counts = useMemo(() => countGuests(rows), [rows])
  const visible = useMemo(() => filterGuests(rows, query, filter), [rows, query, filter])

  return (
    <View style={styles.screen}>
      <Txt tone='display' style={styles.title}>
        Guests
      </Txt>
      <TextInput
        accessibilityLabel='Search guests'
        autoCapitalize='none'
        autoCorrect={false}
        onChangeText={setQuery}
        placeholder='Search by name'
        placeholderTextColor={colors.muted}
        style={[
          styles.search,
          { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground },
        ]}
        value={query}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filters}
      >
        {GUEST_FILTERS.map((option) => {
          const selected = option === filter
          return (
            <Pressable
              key={option}
              accessibilityRole='button'
              accessibilityState={{ selected }}
              onPress={() => setFilter(option)}
              style={[
                styles.filter,
                { backgroundColor: selected ? colors.primary : colors.secondary },
              ]}
            >
              <Txt tone='muted' style={{ color: selected ? colors.onPrimary : colors.foreground }}>
                {FILTER_LABELS[option]} {counts[option]}
              </Txt>
            </Pressable>
          )
        })}
      </ScrollView>
      <FlatList
        data={visible}
        extraData={openGuestId}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item }) => (
          <GuestCard
            guest={item}
            open={item.id === openGuestId}
            onToggle={() => setOpenGuestId((current) => (current === item.id ? null : item.id))}
          />
        )}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps='handled'
        onRefresh={refetch}
        refreshing={isRefetching}
        ListEmptyComponent={
          <Txt tone='muted' style={styles.empty}>
            {rows.length === 0
              ? 'No guests yet. Add them on the website and they will show up here.'
              : 'No guests match.'}
          </Txt>
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { paddingHorizontal: 16, paddingVertical: 12 },
  search: {
    minHeight: 48,
    marginHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  filterBar: { flexGrow: 0, flexShrink: 0 },
  filters: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  filter: { minHeight: 44, justifyContent: 'center', borderRadius: 22, paddingHorizontal: 16 },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  empty: { textAlign: 'center', paddingVertical: 32 },
})
