import type { ReactNode } from 'react'
import { ActivityIndicator, Linking, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Notice } from '@/components/ui'
import type { Dashboard } from '@/lib/api'
import { API_URL } from '@/lib/api-url'
import { useColors } from '@/lib/theme'
import { useDashboard } from '@/lib/use-dashboard'

type DashboardGateProps = { children: (dashboard: Dashboard) => ReactNode }

/** Renders a screen once the wedding has loaded, and explains when it cannot. */
export function DashboardGate({ children }: Readonly<DashboardGateProps>) {
  const colors = useColors()
  const { data, isPending, refetch } = useDashboard()

  const content = () => {
    if (data) return children(data)
    if (isPending) return <ActivityIndicator style={styles.loading} color={colors.primary} />
    if (data === null) {
      return (
        <Notice
          title='Set up your wedding first'
          body='Add your names and date on the website, then come back here.'
          action={{ label: 'Open the website', onPress: () => Linking.openURL(API_URL) }}
        />
      )
    }
    return (
      <Notice
        title="We couldn't load your wedding"
        body='Check your connection and try again.'
        action={{ label: 'Try again', onPress: () => refetch() }}
      />
    )
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {content()}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({ screen: { flex: 1 }, loading: { flex: 1 } })
