import { useTranslations } from 'next-intl'
import { LoadingPage } from '~/components/loaders'

export default function Loading() {
  const t = useTranslations('common')
  return <LoadingPage label={t('loading')} />
}
