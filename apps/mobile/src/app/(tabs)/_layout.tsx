import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import type { ComponentProps } from 'react'

import { ShareReceiver } from '@/components/share-receiver'
import { useColors } from '@/lib/theme'

type IconName = ComponentProps<typeof Ionicons>['name']

const TABS: ReadonlyArray<{ name: string; title: string; icon: IconName }> = [
  { name: 'index', title: 'Etta', icon: 'chatbubble-ellipses-outline' },
  { name: 'guests', title: 'Guests', icon: 'people-outline' },
  { name: 'wedding', title: 'Wedding', icon: 'calendar-outline' },
]

export default function TabsLayout() {
  const colors = useColors()
  return (
    <>
      <ShareReceiver />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarHideOnKeyboard: true,
          tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        }}
      >
        {TABS.map(({ name, title, icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ focused, size }) => (
                <Ionicons name={icon} color={focused ? colors.primary : colors.muted} size={size} />
              ),
            }}
          />
        ))}
      </Tabs>
    </>
  )
}
