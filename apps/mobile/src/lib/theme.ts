import { useColorScheme } from 'react-native'

/** The Evergreen & Ivory palette from DESIGN.md. */
const light = {
  background: '#FAF8F5',
  foreground: '#1D1C1A',
  card: '#FFFFFF',
  primary: '#2E5B4F',
  onPrimary: '#FFFFFF',
  secondary: '#F2EFEA',
  muted: '#6B665F',
  accent: '#E6EFEB',
  onAccent: '#24493F',
  blush: '#F4E4DC',
  onBlush: '#7A3E2A',
  gold: '#B08A3E',
  success: '#2F7A57',
  destructive: '#B3402B',
  border: '#E7E2DA',
}

export type Colors = typeof light

const dark: Colors = {
  background: '#141312',
  foreground: '#F2EFEA',
  card: '#22201E',
  primary: '#7DBBA5',
  onPrimary: '#0F1A16',
  secondary: '#2C2A27',
  muted: '#A8A29A',
  accent: '#1F3830',
  onAccent: '#A9D9C7',
  blush: '#3A2823',
  onBlush: '#F0B9A3',
  gold: '#C9A35A',
  success: '#6FC49A',
  destructive: '#E0705A',
  border: '#34312D',
}

export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light)

export const DISPLAY_FONT = 'InstrumentSerif-Regular'
