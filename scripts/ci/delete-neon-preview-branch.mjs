/**
 * Deletes the Neon database branch that Vercel created for a merged git branch.
 *
 * The Neon integration names these `preview/<git-branch>` and only removes them when Vercel deletes
 * the deployment, which can take months. Only an exact name match is deleted.
 *
 * This replaces neondatabase/delete-branch-action, which pastes the branch name into a shell
 * command (git branch names may contain `$(...)`) and fails when the branch does not exist.
 *
 * Usage: NEON_API_KEY=... NEON_PROJECT_ID=... GIT_BRANCH=... node scripts/ci/delete-neon-preview-branch.mjs
 */
import { argv, env, stdout } from 'node:process'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const API = 'https://console.neon.tech/api/v2'
const LOCKED = 423
const MAX_ATTEMPTS = 6

export const previewBranchName = (gitBranch) => `preview/${gitBranch}`

export const deletePreviewBranch = async ({
  apiKey,
  projectId,
  gitBranch,
  request = fetch,
  retryDelayMs = 10_000,
}) => {
  if (!apiKey || !projectId || !gitBranch) {
    throw new Error('NEON_API_KEY, NEON_PROJECT_ID and GIT_BRANCH are all required.')
  }

  const name = previewBranchName(gitBranch)
  const branchesUrl = `${API}/projects/${encodeURIComponent(projectId)}/branches`
  const headers = { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' }

  const query = new URLSearchParams({ search: name, limit: '1000' })
  const listed = await request(`${branchesUrl}?${query}`, { headers })
  if (!listed.ok) throw new Error(`Neon could not list branches (HTTP ${listed.status}).`)

  // Neon's search also returns partial matches.
  const { branches } = await listed.json()
  const branch = branches.find((b) => b.name === name)
  if (!branch) return 'not-found'
  if (branch.default || branch.protected) {
    throw new Error(`Refusing to delete ${name}: it is a default or protected branch.`)
  }

  for (let attempt = 1; ; attempt += 1) {
    const deleted = await request(`${branchesUrl}/${branch.id}`, { method: 'DELETE', headers })
    if (deleted.ok) return 'deleted'
    if (deleted.status === 404) return 'not-found'
    // Neon locks the project while another operation, such as a preview deploy, is running.
    if (deleted.status !== LOCKED || attempt === MAX_ATTEMPTS) {
      throw new Error(`Neon could not delete ${name} (HTTP ${deleted.status}).`)
    }
    await sleep(retryDelayMs)
  }
}

const main = async () => {
  const gitBranch = env.GIT_BRANCH
  const result = await deletePreviewBranch({
    apiKey: env.NEON_API_KEY,
    projectId: env.NEON_PROJECT_ID,
    gitBranch,
  })
  const name = previewBranchName(gitBranch)
  stdout.write(
    result === 'deleted'
      ? `Deleted Neon branch ${name}.\n`
      : `No Neon branch named ${name}. Nothing to delete.\n`
  )
}

if (argv[1] === fileURLToPath(import.meta.url)) await main()
