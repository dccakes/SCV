import { randomUUID } from 'node:crypto'
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { redirect } from 'next/navigation'
import Dashboard from '@/components/old_dashboard'
import { env } from '~/env'
import { api, createWorkspaceCaller } from '~/trpc/server'

// Check if S3 is configured
const isS3Enabled = !!(
  env.AWS_S3_BUCKET_NAME &&
  env.AWS_S3_REGION &&
  env.AWS_S3_ACCESS_KEY_ID &&
  env.AWS_S3_SECRET_ACCESS_KEY
)

const Bucket = env.AWS_S3_BUCKET_NAME
const region = env.AWS_S3_REGION

// Only initialize S3 client if configured
const s3 = isS3Enabled
  ? new S3Client({
      region,
      credentials: {
        accessKeyId: env.AWS_S3_ACCESS_KEY_ID ?? '',
        secretAccessKey: env.AWS_S3_SECRET_ACCESS_KEY ?? '',
      },
    })
  : null

const uploadImage = async (weddingId: string, formData: FormData): Promise<{ ok: boolean }> => {
  'use server'
  if (!s3) return { ok: false }
  const caller = await createWorkspaceCaller(weddingId)
  const file = formData.get('file')
  if (!caller || !(file instanceof File)) return { ok: false }
  const key = `${weddingId}-${randomUUID()}`
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket,
        Key: key,
        Body: Buffer.from(await file.arrayBuffer()),
        ContentType: file.type,
      })
    )
    await caller.website.updateCoverPhoto({
      coverPhotoUrl: `https://${Bucket}.s3.${region}.amazonaws.com/${key}`,
    })
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

const deleteImage = async (weddingId: string, imageKey: string): Promise<{ ok: boolean }> => {
  'use server'
  if (!s3) return { ok: false }
  const caller = await createWorkspaceCaller(weddingId)
  if (!caller) return { ok: false }
  try {
    const website = await caller.website.getByUserId()
    if (website?.coverPhotoUrl !== `https://${Bucket}.s3.${region}.amazonaws.com/${imageKey}`)
      return { ok: false }
    // Old cover names were user supplied. Unlink them without deleting an unscoped object.
    if (imageKey.startsWith(`${weddingId}-`)) {
      await s3.send(new DeleteObjectCommand({ Bucket, Key: imageKey }))
    }
    await caller.website.updateCoverPhoto({ coverPhotoUrl: null })
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

export default async function DashboardPage() {
  const { weddingId, capabilities } = await api.wedding.getWorkspace()
  if (!weddingId) redirect('/')
  // Legacy page with many inline write controls. View-only users use the current dashboard.
  if (!capabilities.canEditPlanning) redirect('/dashboard')
  const dashboardData = await api.dashboard.getForActiveWorkspace()
  if (dashboardData === null) redirect('/')
  return (
    <Dashboard
      dashboardData={dashboardData}
      uploadImage={uploadImage.bind(null, weddingId)}
      deleteImage={deleteImage.bind(null, weddingId)}
    />
  )
}
