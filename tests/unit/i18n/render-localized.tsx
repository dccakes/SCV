import { render } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import en from '~/i18n/messages/en.json'
import es from '~/i18n/messages/es.json'
import type { Locale } from '~/lib/locale/locale-detection'

export const messages = { en, es }

export function renderLocalized(children: ReactNode, locale: Locale = 'en') {
  return render(
    <NextIntlClientProvider locale={locale} timeZone='UTC' messages={messages[locale]}>
      {children}
    </NextIntlClientProvider>
  )
}
