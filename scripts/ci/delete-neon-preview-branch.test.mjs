import assert from 'node:assert/strict'
import test from 'node:test'
// biome-ignore lint/style/noRestrictedImports: Node runs this test without TypeScript aliases.
import { deletePreviewBranch } from './delete-neon-preview-branch.mjs'

const main = { id: 'br-main', name: 'main', default: true, protected: false }
const preview = { id: 'br-feat', name: 'preview/feat/x', default: false, protected: false }
const similar = { id: 'br-feat-2', name: 'preview/feat/x-2', default: false, protected: false }

/** In-memory stand-in for the Neon API, including its partial-match branch search. */
const fakeNeon = (initial, { deleteStatuses = [] } = {}) => {
  const statuses = [...deleteStatuses]
  let branches = [...initial]
  const request = async (url, { method = 'GET', headers }) => {
    assert.equal(headers.Authorization, 'Bearer key')
    const { pathname, searchParams } = new URL(url)
    if (method === 'GET') {
      const found = branches.filter((b) => b.name.includes(searchParams.get('search')))
      return Response.json({ branches: found })
    }
    const status = statuses.shift() ?? 200
    if (status === 200) branches = branches.filter((b) => !pathname.endsWith(`/${b.id}`))
    return Response.json(status === 200 ? {} : { message: 'neon says why' }, { status })
  }
  return { request, names: () => branches.map((b) => b.name) }
}

const run = (neon, gitBranch) =>
  deletePreviewBranch({
    apiKey: 'key',
    projectId: 'project',
    gitBranch,
    request: neon.request,
    retryDelayMs: 0,
  })

test('deletes only the preview branch that matches the merged git branch', async () => {
  const neon = fakeNeon([main, similar, preview])
  assert.equal(await run(neon, 'feat/x'), 'deleted')
  assert.deepEqual(neon.names(), ['main', 'preview/feat/x-2'])
})

test('succeeds without deleting anything when there is no preview branch', async () => {
  const neon = fakeNeon([main, similar])
  assert.equal(await run(neon, 'feat/x'), 'not-found')
  assert.deepEqual(neon.names(), ['main', 'preview/feat/x-2'])
})

test('never touches the database branch named after the git branch itself', async () => {
  const neon = fakeNeon([main])
  assert.equal(await run(neon, 'main'), 'not-found')
  assert.deepEqual(neon.names(), ['main'])
})

test('refuses to delete a default or protected branch', async () => {
  for (const flag of ['default', 'protected']) {
    const neon = fakeNeon([{ ...preview, [flag]: true }])
    await assert.rejects(run(neon, 'feat/x'), /default or protected/)
    assert.deepEqual(neon.names(), ['preview/feat/x'])
  }
})

test('retries while Neon has the project locked by another operation', async () => {
  const neon = fakeNeon([preview], { deleteStatuses: [423, 423] })
  assert.equal(await run(neon, 'feat/x'), 'deleted')
  assert.deepEqual(neon.names(), [])
})

test('treats a branch that disappears mid-run as already deleted', async () => {
  const neon = fakeNeon([preview], { deleteStatuses: [404] })
  assert.equal(await run(neon, 'feat/x'), 'not-found')
})

test('fails with the reason when Neon rejects the request', async () => {
  const neon = fakeNeon([preview], { deleteStatuses: [403] })
  await assert.rejects(run(neon, 'feat/x'), /HTTP 403.*neon says why/)
})

test('fails when a setting is missing', async () => {
  await assert.rejects(
    deletePreviewBranch({ apiKey: '', projectId: 'project', gitBranch: 'feat/x' }),
    /NEON_API_KEY/
  )
})
