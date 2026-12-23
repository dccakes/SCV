import { OSWP_REPOSITORY_URL, SOURCE_CODE_URL } from '~/lib/constants'

type LegalNoticeProps = {
  className?: string
}

const linkClassName = 'underline underline-offset-2 transition-colors hover:text-foreground'

/**
 * The app's Appropriate Legal Notices. Modified versions must keep this
 * attribution: see the additional terms in NOTICE.md (AGPL-3.0, section 7).
 */
export default function LegalNotice({ className = '' }: Readonly<LegalNoticeProps>) {
  return (
    <p className={`text-muted-foreground text-xs leading-relaxed ${className}`}>
      Based on{' '}
      <a
        href={OSWP_REPOSITORY_URL}
        target='_blank'
        rel='noopener noreferrer'
        className={linkClassName}
      >
        OSWP
      </a>{' '}
      by Diego Carvallo. Copyright © 2025-present Diego Carvallo and contributors. Free software
      with no warranty. You may share it under the{' '}
      <a
        href={`${SOURCE_CODE_URL}/blob/main/LICENSE`}
        target='_blank'
        rel='noopener noreferrer'
        className={linkClassName}
      >
        AGPL-3.0
      </a>
      .{' '}
      <a href={SOURCE_CODE_URL} target='_blank' rel='noopener noreferrer' className={linkClassName}>
        Source code
      </a>
    </p>
  )
}
