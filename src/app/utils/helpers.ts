// format: January 1, 2024
function formatDateStandard(date: Date | null | undefined) {
  if (!date) return
  return date.toLocaleDateString('en-us', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

// format: 1:30 PM
function formatTime12Hour(time: string): string {
  const match = time.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return time

  const hour = Number(match[1])
  const minute = match[2]
  const period = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12

  return `${displayHour}:${minute} ${period}`
}

export type WeddingNameOrder = 'BRIDE_FIRST' | 'GROOM_FIRST'
export type WeddingTimeFormat = 'TWELVE_HOUR' | 'TWENTY_FOUR_HOUR'

type CoupleNameInput = {
  brideFirstName?: string | null
  brideLastName?: string | null
  groomFirstName?: string | null
  groomLastName?: string | null
  nameOrder?: WeddingNameOrder | null
}

export function getCoupleNameOrder(wedding: CoupleNameInput) {
  const bride = {
    firstName: wedding.brideFirstName ?? '',
    lastName: wedding.brideLastName ?? '',
  }
  const groom = {
    firstName: wedding.groomFirstName ?? '',
    lastName: wedding.groomLastName ?? '',
  }
  return wedding.nameOrder === 'GROOM_FIRST' ? [groom, bride] : [bride, groom]
}

export function formatCoupleNames(wedding: CoupleNameInput): string {
  return getCoupleNameOrder(wedding)
    .map(({ firstName }) => firstName.trim())
    .filter(Boolean)
    .join(' & ')
}

export function formatCoupleFullNames(wedding: CoupleNameInput): string[] {
  return getCoupleNameOrder(wedding)
    .map(({ firstName, lastName }) => [firstName, lastName].filter(Boolean).join(' '))
    .filter(Boolean)
}

export function formatCoupleInitials(wedding: CoupleNameInput): string {
  return getCoupleNameOrder(wedding)
    .map(({ firstName }) => firstName[0] ?? '')
    .filter(Boolean)
    .join(' & ')
}

function formatTime24Hour(time: string): string {
  const match = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!match) return time

  const hour = Number(match[1])
  const minute = Number(match[2])
  const period = match[3]?.toUpperCase()
  if (hour < 1 || hour > 12 || minute > 59) return time

  const hour24 = (hour % 12) + (period === 'PM' ? 12 : 0)
  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export function formatWeddingTime(time: string, format?: WeddingTimeFormat | null): string {
  if (format === 'TWELVE_HOUR') return formatTime12Hour(time)
  if (format === 'TWENTY_FOUR_HOUR') return formatTime24Hour(time)
  return time
}

// format: 01.24.2024
function formatDateNumber(date: Date | null | undefined) {
  if (!date) return
  const d = new Date(date)
  let month = `${d.getMonth() + 1}`
  let day = `${d.getDate()}`
  const year = d.getFullYear()

  if (month.length < 2) month = `0${month}`
  if (day.length < 2) day = `0${day}`

  return [month, day, year].join('.')
}

// format: 2024-01-24 - this is the accepted format for HTML5 input pattern
function formatDateHTML5(date: Date | null | undefined) {
  if (!date) return undefined
  const d = new Date(date)
  let month = `${d.getMonth() + 1}`
  let day = `${d.getDate()}`
  const year = d.getFullYear()

  if (month.length < 2) month = `0${month}`
  if (day.length < 2) day = `0${day}`

  return [year, month, day].join('-')
}

// format: Sunday, Jan. 1
function convertDate(date: Date | null) {
  if (!date) return date
  const day = date.getDay()
  const month = date.getMonth()
  const datee = date.getDate()

  const abbreviatedMonths = [
    'Jan.',
    'Feb.',
    'Mar.',
    'Apr.',
    'May',
    'Jun.',
    'Jul.',
    'Aug.',
    'Sep.',
    'Oct.',
    'Nov.',
    'Dec.',
  ]
  const daysOfTheWeek = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]

  return `${daysOfTheWeek[day]}, ${abbreviatedMonths[month]} ${datee + 1}`
}

function calculateDaysRemaining(weddingDate: Date | null | undefined) {
  if (!weddingDate) return undefined

  const treatAsUTC = (date: Date): number => {
    const result = new Date(date)
    result.setMinutes(result.getMinutes() - result.getTimezoneOffset())
    return result.getTime()
  }

  const millisecondsPerDay = 24 * 60 * 60 * 1000
  return Math.ceil((treatAsUTC(weddingDate) - treatAsUTC(new Date())) / millisecondsPerDay)
}

// returns an array of times from 12pm to 11:45am (24hrs) in 15min increments
function generateTimes() {
  const times = []
  for (let i = 720; i <= 2145; i += 15) {
    let hours = Math.floor(i / 60)
    let minutes: number | string = i % 60
    if (minutes < 10) minutes = `0${minutes.toString()}`
    const ampm = hours % 24 < 12 ? 'AM' : 'PM'
    hours = hours % 12
    if (hours === 0) hours = 12
    times.push(`${hours}:${minutes} ${ampm}`)
  }
  return times
}

const generateRandomColor = () => {
  return '#000000'.replace(/0/g, () => (~~(Math.random() * 16)).toString(16))
}

function debounce<T = unknown, R = void>(
  callback: (...args: unknown[]) => R,
  wait: number,
  context?: T,
  immediate?: boolean
) {
  let timeout: ReturnType<typeof setTimeout> | null

  return (...args: unknown[]) => {
    const later = () => {
      timeout = null

      if (!immediate) {
        callback.apply(context, args)
      }
    }
    const callNow = immediate && !timeout

    if (typeof timeout === 'number') {
      clearTimeout(timeout)
    }

    timeout = setTimeout(later, wait)

    if (callNow) {
      callback.apply(context, args)
    }
  }
}

const dataUrlToFile = (url: string, fileName: string) => {
  const [mediaType, data] = url.split(',')
  const mime = mediaType?.match(/:(.*?);/)?.[1]
  let n = data?.length ?? 0
  const arr = new Uint8Array(n)

  while (n--) {
    arr[n] = data?.charCodeAt(n) ?? 0
  }

  return new File([arr], fileName, { type: mime })
}

export {
  calculateDaysRemaining,
  convertDate,
  dataUrlToFile,
  debounce,
  formatCoupleFullNames,
  formatCoupleInitials,
  formatCoupleNames,
  formatDateHTML5,
  formatDateNumber,
  formatDateStandard,
  formatTime12Hour,
  formatWeddingTime,
  generateRandomColor,
  generateTimes,
  getCoupleNameOrder,
}
