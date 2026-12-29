import { getCoupleNameOrder } from '~/app/utils/helpers'
import type { TemplateSurfaceProps } from '~/templates/types'

export function CoupleNames({
  weddingData,
  separatorClassName,
}: Readonly<Pick<TemplateSurfaceProps, 'weddingData'> & { separatorClassName: string }>) {
  const [first, second] = getCoupleNameOrder(weddingData)
  if (!first.firstName || !second.firstName) return first.firstName || second.firstName

  return (
    <>
      {first.firstName}
      <span className={separatorClassName}>&amp;</span>
      {second.firstName}
    </>
  )
}
